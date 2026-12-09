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

test('each card has a distinct lossless WebP and a credited source and license', () => {
  const digests = new Set();
  for (const card of deck.items) {
    const historical = card.iso2==='PS';
    if (historical) {
      assert.equal(card.img,'img/map-locator-ps-historical.webp');
      assert.match(card.scope,/فلسطين التاريخية.*غرب نهر الأردن/);
      assert.equal(card.a[0],'فلسطين');
      assert.ok(card.a.includes('فلسطين التاريخية'));
      assert.equal(card.license,'CC BY-SA 3.0');
      assert.equal(card.author,'NordNordWest, Nableezy');
      assert.equal(card.licenseUrl,'https://creativecommons.org/licenses/by-sa/3.0/');
      assert.match(card.source,/commons\.wikimedia\.org\/wiki\/File:Mandatory_Palestine_location_map\.svg$/);
      assert.match(card.credit,/وليست بيانًا لحدود حالية/);
      assert.equal(card.view,'historical');
    } else {
      assert.match(card.img,/^img\/map-locator-[a-z]{2}\.webp$/);
      assert.equal(card.license,'Public domain');
      assert.equal(card.author,'acidus99');
      assert.match(card.licenseUrl,/github\.com\/acidus99\/Locator-Maps\/blob\/[a-f0-9]{40}\/README\.md#licenses$/);
      assert.match(card.credit,/Locator Maps/);
      assert.match(card.source,new RegExp('/svgs/'+card.iso2.toLowerCase()+'\\.svg$'));
      assert.ok(['contextual','regional'].includes(card.view));
      if (['KW','BH','QA'].includes(card.iso2)) assert.equal(card.view,'regional');
    }
    assert.match(card.sourceSha256,/^[a-f0-9]{64}$/);
    const bytes = fs.readFileSync(path.join(__dirname, '../public',card.img));
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
    assert.equal(bytes.subarray(12,16).toString(),'VP8L');
    assert.equal(bytes[20],0x2f);
    const packed = bytes.readUInt32LE(21);
    assert.equal((packed & 0x3fff)+1,historical ? 362 : 560);
    assert.equal(((packed >>> 14) & 0x3fff)+1,historical ? 672 : 560);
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
