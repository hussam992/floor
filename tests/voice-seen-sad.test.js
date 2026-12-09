const test=require('node:test'),assert=require('node:assert/strict');
const {norm,decideVoice}=require('../public/answers');
const {cleanPracticeResult}=require('../public/voice-input');
const deck=require('../server/catalog').loadCatalog().categories.find(c=>c.n==='معالم').items;
const wall=deck.find(c=>c.a[0]==='سور الصين العظيم');
const falls=deck.find(c=>c.a[0]==='شلالات نياغارا');
const say=(word,current=wall,cards=deck,final=true)=>
 decideVoice([word],current.a,{childPronunciation:true,final,cards,current,getAliases:c=>c.a});

test('a final unique ص/س swap can count the Great Wall, without accepting the other landmark',()=>{
 for(const utterance of ['سور السين العظيم','صور الصين العظيم','سور السين']){
  assert.equal(say(utterance),'answer',utterance);
  assert.equal(say(utterance,wall,deck,false),null,utterance);
  assert.equal(say(utterance,falls),null,utterance);
 }
 for(const utterance of ['نياجرا','سور اليابان العظيم','صور السين العظيم','مش سور السين العظيم'])assert.notEqual(say(utterance),'answer',utterance);
 const cards=[{a:['سوم']},{a:['صوم']}];
 assert.equal(say('صوم',cards[0],cards),null);
 assert.equal(say('صوم',cards[1],cards),'answer');
 assert.equal(say('باس',{a:['باص']},[{a:['باص']}]),'pass');
});

test('the old Niagara phrase is not displayed/scored as part of the Great Wall answer',()=>{
 const result=(latest,...other)=>({latest,candidates:[latest,...other],final:true});
 assert.equal(cleanPracticeResult(result('نياجرا'),falls.a,wall.a,norm),null);
 assert.deepEqual(cleanPracticeResult(result('نياجرا سور السين العظيم','سور السين العظيم'),falls.a,wall.a,norm),
  {latest:'سور السين العظيم',candidates:['سور السين العظيم'],final:true});
 const same=result('برج خليفة المضاء');
 assert.equal(cleanPracticeResult(same,['برج خليفة'],['برج خليفة المضاء'],norm),same);
 const fresh=result('سور الصين العظيم');
 assert.deepEqual(cleanPracticeResult(fresh,falls.a,wall.a,norm),fresh);
});
