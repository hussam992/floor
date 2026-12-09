const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {loadCatalog}=require('../server/catalog');
const {decideVoice}=require('../server/answers');
const deck=loadCatalog().categories.find(c=>c.n==='لوحات مرورية').items;

test('traffic cards are replaced by 27 distinct tested images and short answers',()=>{
 assert.equal(deck.length,27);
 assert.ok(deck.filter(x=>!x.a[0].includes(' ')).length>=17);
 for(const item of deck){
  assert.match(item.img,/^img\/sign-simple-[a-z0-9-]+\.webp$/);
  assert.equal(fs.readFileSync(path.join(__dirname,'../public',item.img)).subarray(8,12).toString(),'WEBP');
  assert.equal(item.difficulty,'easy');
 }
 assert.equal(new Set(deck.map(c=>c.img)).size,deck.length);
 assert.equal(require('../server/questions.json').categories.find(c=>c.n==='لوحات مرورية').items.length,50);
});

test('each traffic alias counts in its own card and never on another sign',()=>{
 const say=(x,now)=>decideVoice([x],now.a,{childPronunciation:true,final:true,cards:deck,current:now,getAliases:c=>c.a});
 for(const now of deck){
  for(const a of now.a) assert.equal(say(a,now),'answer',`${now.img}: ${a}`);
  for(const other of deck.filter(x=>x!==now)){
   for(const a of other.a) assert.notEqual(say(a,now),'answer',`${now.img} rejected ${a}`);
  }
 }
 const mark=k=>deck.find(c=>c.img.includes('sign-simple-'+k+'.'));
 const [w,r,s]=['winding','falling-rocks','speed-40'].map(mark);
 assert.equal(say('متعرج',w),'answer');
 assert.notEqual(say('متعرج',r),'answer');
 assert.equal(say('سقوط صخور',r),'answer');
 assert.notEqual(say('صخور',w),'answer');
 assert.equal(say('٤٠',s),'answer');
 for(const no of ['سرعة','٦٠','٣٠','سرعة خمسين']) assert.notEqual(say(no,s),'answer',no);
});
