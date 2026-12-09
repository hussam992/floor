(function () {
  function createNarrator({ synthesis, Utterance, onBusy = () => {}, onStatus = () => {},
    deadline = 2500, tail = 140, schedule = setTimeout, cancel = clearTimeout } = {}) {
    let current = null;
    function release(entry, interrupt = false) {
      if (current !== entry) return;
      current = null;
      cancel(entry.timer);
      entry.utterance.onstart = entry.utterance.onend = entry.utterance.onerror = null;
      if (interrupt) try { synthesis.cancel(); } catch {}
      onBusy(false);
    }
    function play(text, lang = 'ar-SA') {
      if (!synthesis || !Utterance || typeof text !== 'string' || !text.trim()) return false;
      let utterance;
      try {
        utterance = new Utterance(text.trim().slice(0, 120));
        utterance.lang = lang;
        const voices = synthesis.getVoices?.() || [];
        const arabic = voices.filter(v => /^ar(?:[-_]|$)/i.test(v.lang));
        // Prefer a local Arabic voice, if installed, to avoid network delay.
        const voice = arabic.find(v => v.localService && v.lang === lang) ||
          arabic.find(v => v.localService) || arabic.find(v => v.lang === lang) || arabic[0];
        if (voice) utterance.voice = voice;
        utterance.rate = 1.06;
      } catch { return false; }
      const wasBusy = Boolean(current);
      if (current) {
        const previous = current;
        current = null;
        cancel(previous.timer);
        previous.utterance.onstart = previous.utterance.onend = previous.utterance.onerror = null;
        try { synthesis.cancel(); } catch {}
      }
      const entry = current = { utterance, timer: null, speaking: false };
      const settle = status => {
        if (current !== entry) return;
        entry.speaking = false;
        cancel(entry.timer);
        entry.timer = schedule(() => release(entry), tail);
        onStatus(status);
      };
      utterance.onstart = () => {
        if (current !== entry) return;
        entry.speaking = true;
        onStatus('playing');
      };
      utterance.onend = () => settle('complete');
      utterance.onerror = () => settle('error');
      entry.timer = schedule(() => {
        if (current !== entry) return;
        const failed = !entry.speaking;
        release(entry, true);
        if (failed) onStatus('error');
      }, deadline);
      if (!wasBusy) onBusy(true);
      onStatus('requesting');
      try { synthesis.speak(utterance); } catch { release(entry); onStatus('error'); return false; }
      return true;
    }
    return { play, isBusy: () => Boolean(current), isSpeaking: () => Boolean(current?.speaking), stop: () => { if (current) release(current, true); } };
  }
  // iOS WebKit may require the first speak() inside a trusted user gesture.
  // Prime only once, silently, from the user entering a game mode.
  const primed = new WeakSet();
  function prime(synthesis, Utterance) {
    if (!synthesis || !Utterance || primed.has(synthesis)) return;
    try {
      const u = new Utterance(' ');
      u.volume = 0;
      synthesis.speak(u);
      primed.add(synthesis);
    } catch {}
  }
  const api = { createNarrator, prime };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FloorAnswerNarrator = api;
})();
