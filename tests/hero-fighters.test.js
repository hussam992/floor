const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { loadCatalog } = require('../server/catalog');
const { decideVoice } = require('../server/answers');
const { items } = require('../server/hero-fighters.json');

test('the archived hero clues no longer appear in the active categories', () => {
  assert.ok(!loadCatalog().categories.some(category => category.n === 'أبطال ومقاتلون'));
});

test('the hero category has 16 distinct WebP images and an even four-series mix', () => {
  assert.equal(items.length, 16);
  const kinds = ['tekken', 'mortal', 'marvel', 'dc'];
  for (const kind of kinds) assert.equal(items.filter(card => card.img.startsWith('img/hero-'+kind+'-')).length,4);
  assert.equal(new Set(items.map(card => card.img)).size, 16);
  const hashes = items.map(card => {
    assert.ok(card.credit.includes(card.franchise));
    const image = fs.readFileSync(path.join(__dirname,'../public',card.img));
    assert.equal(image.subarray(0,4).toString(),'RIFF');
    assert.equal(image.subarray(8,12).toString(),'WEBP');
    return crypto.createHash('sha256').update(image).digest('hex');
  });
  assert.equal(new Set(hashes).size, 16);
});

test('voice accepts Arabic variants without confusing characters or generic clues', () => {
  const options = { allowPartial:true, isFinal:true, categoryAliases:items.map(card=>card.a) };
  for (const card of items) {
    for (const alias of card.a) assert.equal(decideVoice([alias],card.a,options),'answer',alias);
    for (const wrong of items.filter(item=>item!==card).flatMap(item=>item.a)) {
      assert.notEqual(decideVoice([wrong],card.a,options),'answer',wrong+'→'+card.a[0]);
    }
    for (const generic of ['مان','مش '+card.a[0],'ميشيما','بطل خارق','مقاتل']) {
      assert.notEqual(decideVoice([generic],card.a,options),'answer',generic+'→'+card.a[0]);
    }
  }
  assert.equal(decideVoice(['تخطي'],items[0].a,options),'pass');
});
