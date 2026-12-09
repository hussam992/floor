const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {loadCatalog}=require('../server/catalog');
const {decideVoice}=require('../server/answers');
const cats=loadCatalog().categories;
const deck=cats.find(c=>c.n==='ألعاب وتسلية').items;

test('20 toys replace the archived clues and credited photos remain traceable',()=>{
 assert.equal(deck.length,20);
 assert.equal(deck.filter(c=>c.source?.startsWith('https://commons.wikimedia.org/wiki/File:')).length,12);
 assert.equal(deck.filter(c=>c.credit==='رسم أصلي للعبة الأرض').length,8);
 assert.ok(!cats.some(c=>c.n==='أبطال ومقاتلون'));
 for(const x of deck){
  assert.match(x.img,/^img\/toy-[a-z]+\.webp$/);
  assert.equal(fs.readFileSync(path.resolve(__dirname,'../public',x.img)).subarray(8,12).toString(),'WEBP');
  if(x.license?.startsWith('CC BY')) assert.match(x.licenseUrl,/^https:\/\/creativecommons\.org\//);
 }
});

test('the familiar toys accept their names without accepting another card name',()=>{
 for(const current of deck){
  for(const card of deck) for(const alias of card.a){
   const result=decideVoice([alias], current.a, {childPronunciation:true,final:true,cards:deck,current,getAliases:x=>x.a});
   assert.equal(result==='answer',current===card,`${current.img}: ${alias}`);
  }
 }
});
