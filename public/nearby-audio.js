(function () {
  // Limit when native speech recognition listens; this does not identify speakers.
  function createGate({ onChange = () => {}, durationMs = 4500,
    schedule = setTimeout, cancel = clearTimeout } = {}) {
    let enabled = false, live = false, timer = null, epoch = 0;
    const emit = () => onChange({ enabled, open: live, canListen: !enabled || live });
    const clearWindow = () => {
      epoch++;
      if (timer !== null) cancel(timer);
      timer = null;
      live = false;
    };
    const close = () => {
      if (!live) return false;
      clearWindow();
      emit();
      return true;
    };
    return {
      setEnabled(value) {
        const wanted = Boolean(value);
        if (wanted === enabled) return false;
        clearWindow(); enabled = wanted; emit();
        return true;
      },
      open() {
        if (!enabled || live) return false;
        const ticket = ++epoch;
        live = true;
        timer = schedule(() => { if (ticket === epoch) close(); }, durationMs);
        emit(); // Keep start in the intentional tap where the browser requires it.
        return true;
      },
      close,
      isEnabled: () => enabled,
      isOpen: () => live,
      canListen: () => !enabled || live,
    };
  }
  const api = { createGate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FloorNearbyAudio = api;
})();
