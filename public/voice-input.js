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
  const api = { read };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FloorVoiceInput = api;
})();
