const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { decideVoice } = require('../server/answers');
const deck = require('../server/instruments-easy.json');
const optionFor = current => ({ current, cards: deck.items, getAliases: card => card.a, childPronunciation: true, final: true });

test('all twenty instrument cards have distinct original local WebP illustrations', () => {
  assert.equal(deck.n, 'آلات موسيقية');
  assert.equal(deck.items.length, 20);
  const hashes = new Set();
  for (const card of deck.items) {
    assert.match(card.img, /^img\/instrument-easy-[a-z]+\.webp$/);
    assert.match(card.credit, /رسم توضيحي أصلي/);
    assert.equal(card.difficulty, 'easy');
    const bytes = fs.readFileSync(path.join(__dirname, '../public', card.img));
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(hashes.size, 20);
});

test('instrument aliases accept their own card and reject generic or competing answers', () => {
  for (const card of deck.items) {
    for (const alias of card.a) assert.equal(decideVoice([alias], card.a, optionFor(card)), 'answer', alias);
    for (const otherAlias of deck.items.filter(x => x !== card).flatMap(x => x.a)) {
      assert.notEqual(decideVoice([otherAlias], card.a, optionFor(card)), 'answer', otherAlias + ' → ' + card.a[0]);
    }
    for (const generic of ['آلة','آلات','موسيقى','موسيقي','آلة موسيقية','أداة','صورة','آلة نفخ','آلة وترية','آلة إيقاعية']) {
      assert.notEqual(decideVoice([generic], card.a, optionFor(card)), 'answer', generic + ' → ' + card.a[0]);
    }
  }
  assert.equal(decideVoice(['جيتار كهربائي'], deck.items[3].a, optionFor(deck.items[3])), null);
  assert.equal(decideVoice(['كيتار'], deck.items[3].a, optionFor(deck.items[3])), 'answer');
  assert.equal(decideVoice(['دربوكة'], deck.items[9].a, optionFor(deck.items[9])), 'answer');
});
