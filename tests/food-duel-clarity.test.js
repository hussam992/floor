const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {categories}=require('../server/catalog').loadCatalog();
const {decideVoice}=require('../public/answers');
const deck=name=>categories.find(c=>c.n===name).items;
const say=(phrase,current,cards)=>decideVoice(Array.isArray(phrase)?phrase:[phrase],current.a,{childPronunciation:true,final:true,cards,current,getAliases:c=>c.a});

test('light whole zucchini is a separate, credited card from cucumber and turnip',()=>{
 const cards=deck('خضار'), get=key=>cards.find(c=>c.a[0]===key);
 const z=get('كوسا'), c=get('خيار'), t=get('لفت');
 assert.equal(z.img,'img/vegetable-zucchini-pale.webp');
 assert.match(z.credit,/Selimee/);
 assert.equal(fs.readFileSync(path.join(__dirname,'../public',z.img)).subarray(8,12).toString(),'WEBP');
 for(const [card,name] of [[z,'كوسا'],[c,'خيار'],[t,'لفت']]){
  for(const other of [z,c,t]) assert.equal(say(name,other,cards)==='answer',other===card);
 }
});

test('bare and repeated توت count for white mulberry but other berries require their distinguishing name',()=>{
 const cards=deck('فواكه');
 const white=cards.find(c=>c.a[0]==='توت أبيض');
 const berries=[['img/fruit-01.webp','توت أحمر'],['img/fruit-22.webp','توت أزرق'],['img/library-fd8dfe74002ab0cdd318cf7d.webp','توت أسود'],['img/library-83fd05dec42e8fe4b287b303.webp','توت بري']];
 for(const a of ['توت','التوت','توت أبيض','توت توت توت توت توت توت توت','توت الشجر']) assert.equal(say(a,white,cards),'answer',a);
 for(const [asset,specific] of berries){
  const c=cards.find(x=>x.img===asset);
  assert.equal(say(specific,c,cards),'answer',specific);
  assert.notEqual(say('توت',c,cards),'answer',asset);
  assert.notEqual(say('توت أبيض',c,cards),'answer',asset);
  assert.notEqual(say(specific,white,cards),'answer',specific);
  assert.notEqual(say([specific,'توت'],white,cards),'answer',specific);
  assert.notEqual(say(specific+' توت توت',white,cards),'answer',specific);
 }
});
