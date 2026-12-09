const test=require('node:test');
const assert=require('node:assert/strict');
const {ARAB,REGIONS,rotateDeck}=require('../server/geography');
const {shuffleSections}=require('../public/geo-deck');
const {categories}=require('../server/catalog').loadCatalog();

test('both geography decks start with all 22 Arab countries, then Europe, Africa, and the rest',()=>{
  const original=require('../server/questions.json').categories.find(c=>c.n==='أعلام');
  const flags=categories.find(c=>c.n==='أعلام');
  const maps=categories.find(c=>c.n==='خرائط البلدان');
  const rank={arab:0,europe:1,africa:2,world:3};
  const getCode=card=>card.iso2?.toLowerCase()??card.img.match(/-([a-z]{2})\.webp$/)?.[1];
  for(const deck of [flags,maps]){
    assert.equal(deck.ordered,true);
    assert.equal(deck.items.length,70);
    for(const r of Object.keys(rank)) assert.ok(deck.items.some(card=>card.region===r));
    assert.deepEqual(deck.items.map(c=>rank[c.region]),deck.items.map(c=>rank[c.region]).sort());
    assert.deepEqual(new Set(deck.items.slice(0,22).map(getCode)),new Set(ARAB));
    assert.equal(deck.items[22].region,'europe');
    assert.deepEqual(deck.regions.map(r=>r.key),REGIONS);
    assert.deepEqual(new Set(deck.items.filter(c=>c.region==='africa').map(getCode)),new Set(['za','ke','et','ng']));
    assert.deepEqual(deck.regions.map(r=>r.count),deck.n==='أعلام'?[22,19,4,25]:[22,24,4,20]);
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

test('fresh geography play shuffles each region separately without repeating its last sequence',()=>{
  for(const deck of categories.filter(c=>c.ordered)){
    const before=deck.items.slice();
    const first=shuffleSections(deck.items,deck.regions,[],()=>0);
    const second=shuffleSections(deck.items,deck.regions,first,()=>0);
    assert.deepEqual(deck.items,before,'catalog immutable');
    assert.equal(new Set(first).size,70);
    assert.equal(new Set(second).size,70);
    let start=0;
    for(const {key,count} of deck.regions){
      const a=first.slice(start,start+count), b=second.slice(start,start+count);
      assert.ok(a.every(x=>x.region===key) && b.every(x=>x.region===key));
      assert.notDeepEqual(a,b,key);
      assert.deepEqual(new Set(a),new Set(b),key);
      start+=count;
    }
    const rotate=rotateDeck(first,22);
    assert.equal(rotate[0].region,'europe');
    assert.equal(rotate.at(-1).region,'arab');
    assert.deepEqual(shuffleSections(deck.items,[{key:'x',count:4}]),deck.items);
  }
});
