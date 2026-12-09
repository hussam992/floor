// Extract only changed speech results from the current recognition instance.
// Keep a bounded adjacent phrase to handle recognizers that split a compound answer.
(function () {
  const MAX_TEXT = 120, MAX_ALTERNATIVES = 14;
  function read(event) {
    if (!event?.results?.length) return null;
    const candidates = [];
    const add = value => {
      if (typeof value !== 'string') return;
      const text = value.trim().slice(-MAX_TEXT);
      if (text && !candidates.includes(text) && candidates.length < MAX_ALTERNATIVES) candidates.push(text);
    };
    const results = event.results;
    const index = Number.isInteger(event.resultIndex) ? Math.max(0, event.resultIndex) : 0;
    let latest = '';
    for (let i = results.length - 1; i >= index; i--) {
      const result = results[i];
      if (!result?.length) continue;
      const first = typeof result[0]?.transcript === 'string' ? result[0].transcript : '';
      latest ||= first;
      add(first);
      if (i > 0 && results[i-1]?.isFinal && results[i-1][0]?.transcript) {
        add(results[i-1][0].transcript + ' ' + first);
      }
      for (let n = 1; n < result.length; n++) add(result[n].transcript);
    }
    return candidates.length ? { latest: latest.trim().slice(-MAX_TEXT), candidates, final: Boolean(results[results.length-1]?.isFinal) } : null;
  }
  // Each attempt owns its recognizer and timers. A browser can accept start()
  // without ever emitting start, end, or error (notably on mobile).
  // Native audio can remain busy briefly after aborting the question's old
  // recognizer. Record external session stops so a new question can recover
  // from this short handover without treating it as a missing microphone.
  const recentSessionStops = new WeakMap();
  const handoverErrors = new Set(['audio-capture', 'aborted', 'network', 'handover-busy']);
  const handoverWindowMs = 1000, handoverDelays = [220, 440];
  function createSession({ Recognizer, lang, errors, onState, onText,
    timeoutMs = 2000, retryMs = 120, stableMs = 700, schedule = setTimeout, cancel = clearTimeout, now = Date.now }) {
    let stopped = false, current = null, retry = null, failures = 0, handover = false, handoverRetries = 0;
    const failLabel = 'تعذّر بدء الاستماع — اضغط المايك لإعادة المحاولة';
    function release(attempt, abort = true) {
      current = null;
      cancel(attempt.timer);
      cancel(attempt.stabilityTimer);
      const r = attempt.rec;
      if (!r) return;
      r.onstart = r.onaudiostart = r.onend = r.onerror = r.onresult = r.onspeechstart = r.onspeechend = null;
      if (abort) try { r.abort(); } catch {}
    }
    function finish(attempt, error, ended = false) {
      if (stopped || current !== attempt) return;
      release(attempt, !ended);
      if (handover && !attempt.stable && (!error || handoverErrors.has(error))
          && handoverRetries < handoverDelays.length) {
        const wait = handoverDelays[handoverRetries++];
        failures++;
        onState('starting');
        if (!stopped) retry = schedule(begin, wait);
        return;
      }
      // Explicit permissions and unsupported language are terminal even
      // during handover; never auto-repeat an access denial.
      if (error && Object.hasOwn(errors, error)) {
        onState('error', errors[error]);
        return;
      }
      if (!attempt.stable && ++failures > 1) {
        onState('error', failLabel);
        return;
      }
      onState('starting');
      if (!stopped) retry = schedule(begin, retryMs);
    }
    function begin() {
      if (stopped || current) return;
      retry = null;
      if (!pageActive()) return;
      onState('starting');
      if (stopped) return;
      const attempt = { signaled: false, listening: false, stable: false, timer: null, stabilityTimer: null, rec: null };
      current = attempt;
      const active = () => !stopped && current === attempt;
      const listening = () => {
        if (!active() || attempt.listening) return;
        attempt.listening = true;
        onState('listening');
      };
      const stable = () => {
        if (!active() || attempt.stable) return;
        attempt.stable = true;
        failures = 0;
        handover = false;
        cancel(attempt.timer);
        cancel(attempt.stabilityTimer);
        listening();
      };
      const signaled = () => {
        if (!active() || attempt.signaled || attempt.stable) return;
        attempt.signaled = true;
        // Some mobile engines emit start immediately followed by end. Do not
        // reset the startup budget until the session settles or carries speech.
        attempt.stabilityTimer = schedule(stable, stableMs);
      };
      try {
        const r = attempt.rec = new Recognizer();
        r.lang = lang; r.continuous = failures === 0; r.interimResults = true; r.maxAlternatives = 10;
        r.onstart = signaled;
        r.onaudiostart = () => { signaled(); if (active()) listening(); };
        r.onspeechstart = () => { if (active()) { stable(); if (active()) onState('speech'); } };
        r.onspeechend = () => { if (active() && attempt.listening) onState('processing'); };
        r.onresult = event => {
          if (!active()) return;
          const output = read(event);
          if (!output) return;
          stable();
          if (!active()) return;
          if (output.final) onState('listening');
          if (active()) onText(output);
        };
        r.onerror = event => finish(attempt, event.error);
        r.onend = () => finish(attempt, null, true);
        attempt.timer = schedule(() => finish(attempt), timeoutMs);
        r.start();
      } catch (error) { finish(attempt, error?.name === 'InvalidStateError' ? 'handover-busy' : null); }
    }
    return {
      start() {
        if (stopped || current || retry !== null) return;
        const lastStop = recentSessionStops.get(Recognizer);
        const age = now() - lastStop;
        handover = age >= 0 && age <= handoverWindowMs;
        // Keep the first start synchronous for browsers that require the
        // player's tap. Only the transient recovery attempts are delayed.
        begin();
      },
      kill() {
        stopped = true;
        cancel(retry);
        if (current) {
          if (current.rec) recentSessionStops.set(Recognizer, now());
          release(current);
        }
      }
    };
  }
  // Some recognizers prepend the answer they just emitted for the
  // preceding card, even on the new session. Filter it only when it is a
  // complete leading phrase and isn't a legitimate prefix of the new card.
  function cleanPracticeResult(output, prior, current, normalize) {
    if (!prior.length) return output;
    const currentKeys = current.map(normalize);
    const eligible = new Set(prior.map(normalize).filter(key =>
      key.replace(/ /g,'').length >= 4 && !currentKeys.some(value => value === key || value.startsWith(key+' '))));
    if (!eligible.size) return output;
    const width = Math.max(...[...eligible].map(key=>key.split(' ').length));
    const strip = value => {
      const tokens = value.trim().split(/\s+/);
      for (let n = Math.min(width,tokens.length); n > 0; n--) {
        if (eligible.has(normalize(tokens.slice(0,n).join(' ')))) return tokens.slice(n).join(' ');
      }
      return value;
    };
    const candidates = [...new Set(output.candidates.map(strip).filter(Boolean))];
    if (!candidates.length) return null;
    return {...output,latest:strip(output.latest)||candidates[0],candidates};
  }
  // iOS standalone web apps can keep recognition alive when sent behind
  // the Home screen. Treat both visibility and page cache navigation as exits.
  function createPageLifecycle(doc, win) {
    let pageHidden = false, active = doc.visibilityState !== 'hidden';
    const subscribers = new Set();
    const sync = () => {
      const next = !pageHidden && doc.visibilityState !== 'hidden';
      if (next === active) return;
      active = next;
      for (const notify of [...subscribers]) notify(active);
    };
    doc.addEventListener('visibilitychange', sync);
    win.addEventListener('pagehide', () => { pageHidden = true; sync(); });
    win.addEventListener('pageshow', () => { pageHidden = false; sync(); });
    return {
      isActive: () => active && doc.visibilityState !== 'hidden',
      subscribe(notify) { subscribers.add(notify); return () => subscribers.delete(notify); }
    };
  }
  const page = typeof document === 'undefined' ? null : createPageLifecycle(document, window);
  const pageActive = () => page?.isActive() ?? true;
  const api = { read, createSession, cleanPracticeResult, createPageLifecycle,
    pageActive,
    onPageActivity: notify => page?.subscribe(notify) ?? (() => {}) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FloorVoiceInput = api;
})();
