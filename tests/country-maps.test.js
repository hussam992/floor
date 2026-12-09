const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const deck = require('../server/country-maps.json');
const { decideVoice } = require('../server/answers');

test('the map roster is 22 Arab League members, 24 European, then 24 other countries', () => {
  assert.equal(deck.n, 'خرائط البلدان');
  assert.equal(deck.items.length, 70);
  assert.deepEqual(deck.items.map(card => card.region), [
    ...Array(22).fill('arab'), ...Array(24).fill('europe'), ...Array(24).fill('world'),
  ]);
  const league = 'DZ BH KM DJ EG IQ JO KW LB LY MR MA OM PS QA SA SO SD SY TN AE YE'.split(' ');
  const roster = deck.items.slice(0,22).map(card => card.iso2);
  assert.deepEqual(roster.sort(), league.sort());
  assert.equal(new Set(deck.items.map(card => card.iso2)).size, deck.items.length);
  assert.ok(deck.items.every(card => /^[A-Z]{2}$/.test(card.iso2)));
  assert.equal(deck.items.find(card => card.iso2==='RU').region,'europe');
  assert.equal(deck.items.find(card => card.iso2==='TR').region,'world');
});

test('each map is a distinct local WebP with Natural Earth public-domain attribution', () => {
  const digests = new Set();
  for (const card of deck.items) {
    assert.match(card.img,/^img\/map-country-[a-z]{3}\.webp$/);
    assert.equal(card.license,'Public domain');
    assert.match(card.licenseUrl,/naturalearthdata\.com/);
    assert.match(card.credit,/Natural Earth/);
    const bytes = fs.readFileSync(path.join(__dirname, '../public',card.img));
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
    digests.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(digests.size, deck.items.length);
});

test('map answer aliases work in Arabic and English and do not match other countries', () => {
  for (const card of deck.items) {
    const options = {current: card, cards:deck.items, getAliases:c=>c.a, final:true, childPronunciation:true};
    for (const alias of card.a) assert.equal(decideVoice([alias],card.a,options),'answer',alias);
    for (const other of deck.items) {
      if (other === card) continue;
      for (const alias of other.a) {
        assert.notEqual(decideVoice([alias],card.a,options),'answer',alias+' → '+card.a[0]);
      }
    }
    for (const generic of ['خريطة','بلد','دولة','عربي','أوروبا','آسيا','صورة','خريطة بلد','مش '+card.a[0]]) {
      assert.notEqual(decideVoice([generic],card.a,options),'answer',generic+' → '+card.a[0]);
    }
  }
});
