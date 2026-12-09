// Common browser/server permutation for decks with consecutive regional blocks.
(function () {
  'use strict';
  function shuffleSections(items, regions, previous = [], random = Math.random) {
    if (!Array.isArray(regions) || !regions.length
        || regions.some(r => !Number.isInteger(r.count) || r.count < 0)
        || regions.reduce((n, r) => n + r.count, 0) !== items.length) return items.slice();
    const result = [];
    let start = 0;
    for (const {count} of regions) {
      const batch = items.slice(start, start + count);
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [batch[i], batch[j]] = [batch[j], batch[i]];
      }
      // Even the 4-card Africa block should visibly change on a fresh play.
      if (count > 1 && batch.every((card,i) => card === previous[start+i])) batch.push(batch.shift());
      result.push(...batch);
      start += count;
    }
    return result;
  }
  const api = { shuffleSections };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FloorGeoDeck = api;
})();
