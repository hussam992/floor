const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { categories } = require('../server/catalog').loadCatalog();

const digest = value => createHash('sha256').update(value).digest('hex');
const publicDir = path.join(__dirname, '..', 'public');
const category = name => categories.find(c => c.n === name);

test('every active question has Arabic answers, credits and a unique valid local WebP header', () => {
  const hashes = new Map();
  const usedPaths = new Set();
  for (const c of categories) {
    assert.ok(c.items.length > 0, c.n);
    for (const item of c.items) {
      assert.match(item.img, /^img\/[\w.-]+\.webp$/u);
      assert.ok(Array.isArray(item.a) && item.a.some(answer => /\p{Script=Arabic}/u.test(answer)), item.img);
      assert.ok(item.a.every(answer => typeof answer === 'string' && answer.trim()), item.img);
      assert.ok(item.credit?.trim(), item.img);
      assert.ok(!usedPaths.has(item.img), item.img);
      usedPaths.add(item.img);
      const file = fs.readFileSync(path.join(publicDir, item.img));
      assert.equal(file.toString('ascii', 0, 4), 'RIFF', item.img);
      assert.equal(file.toString('ascii', 8, 12), 'WEBP', item.img);
      assert.equal(file.readUInt32LE(4) + 8, file.length, 'truncated WebP: ' + item.img);
      const hash = digest(file);
      assert.ok(!hashes.has(hash), `${item.img} duplicates ${hashes.get(hash)}`);
      hashes.set(hash, item.img);
    }
  }
});

test('Stage 3 replacements preserve the 50 inventions and cover 50 vehicles and 66 flags', () => {
  const inventions = category('اختراعات');
  assert.equal(inventions.items.length, 50);
  for (let i = 0; i < 50; i++) {
    assert.equal(inventions.items[i].img, 'img/inv-new-' + String(i + 1).padStart(2, '0') + '.webp');
  }
  assert.equal(category('مركبات').items.length, 50);
  const flags = category('أعلام').items;
  assert.equal(flags.length, 66);
  assert.ok(flags.every(item => /^img\/stage3-flag-[a-z]{2}\.webp$/.test(item.img) && item.license === 'MIT'));
  assert.equal(flags.find(item => item.a.includes('أوكرانيا')).img, 'img/stage3-flag-ua.webp');
  assert.equal(flags.find(item => item.a.includes('سوريا')).img, 'img/stage3-flag-sy.webp');
  assert.equal(category('حيوانات').items.find(item => item.a.includes('ثعبان')).img, 'img/stage3-animal-snake.webp');
});

test('easy food deck has 40 distinct answers and differentiates look-alike food names', () => {
  const foods = category('أكلات').items;
  const { matches } = require('../public/answers');
  assert.equal(foods.length, 40);
  assert.ok(foods.every(item => item.difficulty === 'easy'));
  assert.equal(foods.filter(item => item.img.startsWith('img/easy-food-')).length, 10);
  for (const item of foods) {
    assert.equal(matches([item.a[0]], item.a), true, item.a[0]);
    for (const other of foods) {
      if (item === other) continue;
      assert.equal(matches([other.a[0]], item.a), false, `${other.a[0]} accepted for ${item.a[0]}`);
    }
  }
  const select = name => foods.find(item => item.a[0] === name).a;
  assert.equal(matches(['بان كايك'], select('كيك')), false);
  assert.equal(matches(['كيكة شوكولاتة'], select('شوكولاتة')), false);
  assert.equal(matches(['كيك شوكولاتة'], select('كيك')), true);
  assert.equal(matches(['بوظة'], select('آيس كريم')), true);
  assert.equal(matches(['بوشار'], select('فشار')), true);
});

test('vegetables deck has 40 licensed photos and keeps look-alike answers separate', () => {
  const deck=category('خضار').items;
  const {decideVoice,matches}=require('../public/answers');
  assert.equal(deck.length,40);
  for(const item of deck){
    assert.match(item.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(item.licenseUrl,/^https:\/\/creativecommons\.org\//);
    for(const alias of item.a)assert.equal(decideVoice([alias],item.a),'answer',alias);
    for(const other of deck){
      if(other===item)continue;
      for(const alias of other.a) assert.equal(matches([alias],item.a),false,`${alias} accepted for ${item.a[0]}`);
    }
  }
});
