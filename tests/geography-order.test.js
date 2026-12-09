const test=require('node:test');
const assert=require('node:assert/strict');
const {ARAB,rotateDeck}=require('../server/geography');
const {categories}=require('../server/catalog').loadCatalog();

test('both geography decks start with all 22 Arab countries, then Europe, then the rest',()=>{
  const original=require('../server/questions.json').categories.find(c=>c.n==='أعلام');
  const flags=categories.find(c=>c.n==='أعلام');
  const maps=categories.find(c=>c.n==='خرائط البلدان');
  const rank={arab:0,europe:1,world:2};
  const getCode=card=>card.iso2?.toLowerCase()??card.img.match(/-([a-z]{2})\.webp$/)?.[1];
  for(const deck of [flags,maps]){
    assert.equal(deck.ordered,true);
    assert.equal(deck.items.length,70);
    for(const r of Object.keys(rank)) assert.ok(deck.items.some(card=>card.region===r));
    assert.deepEqual(deck.items.map(c=>rank[c.region]),deck.items.map(c=>rank[c.region]).sort());
    assert.deepEqual(new Set(deck.items.slice(0,22).map(getCode)),new Set(ARAB));
    assert.equal(deck.items[22].region,'europe');
    assert.equal(deck.items.at(-1).region,'world');
    assert.equal(new Set(deck.items.map(getCode)).size,70);
  }
  for(const flag of original.items){
    const {region,...now}=flags.items.find(c=>c.img===flag.img);
    assert.deepEqual(now,flag,flag.img);
  }
  const group=new Map(maps.items.map(card=>[getCode(card),card.region]));
  for(const flag of flags.items) if(group.has(getCode(flag))) assert.equal(flag.region,group.get(getCode(flag)),flag.img);
});

test('continuation rotates only after the shown cards, and enters the next region without a repeat',()=>{
  for(const deck of categories.filter(c=>c.ordered)){
    const all=deck.items;
    assert.deepEqual(rotateDeck(all,0),all);
    assert.equal(rotateDeck(all,22)[0].region,'europe');
    assert.deepEqual(rotateDeck(all,22),[...all.slice(22),...all.slice(0,22)]);
    assert.deepEqual(rotateDeck(all,all.length),all);
    assert.equal(new Set(rotateDeck(all,23)).size,all.length);
  }
});
