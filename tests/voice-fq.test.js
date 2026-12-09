const test = require('node:test');
const assert = require('node:assert/strict');
const { decideVoice } = require('../public/answers');
const veggies = require('../server/vegetables.json').items;
const card = name => veggies.find(c => c.a[0] === name);
const say = (word,c,cards=veggies,final=true) =>
  decideVoice(Array.isArray(word) ? word : [word],c.a,{childPronunciation:true,final,cards,current:c,getAliases:x=>x.a});

test('repair the reported radish transcript and one f/q error only on a final clear guess',()=>{
  const radish=card('فجل');
  for(const word of ['جل','قجل','اجل','أجل','آجل']) {
    assert.equal(say(word,radish),'answer',word);
    assert.equal(say(word,radish,veggies,false),null,word);
  }
  assert.equal(say('فجل',radish,veggies,false),'answer');
  for(const text of ['نعم','أجل بالتأكيد','مش أجل','قل','لا قجل','سبانخ','قجق','تخمين قجل']) assert.equal(say(text,radish),null,text);
  assert.equal(say('أجل',card('لفت')),null);
  assert.equal(say(['الكلام بعيد','قجل'],radish),null);
  assert.equal(say('تخطي',radish),'pass');
});

test('f/q repairs cannot steal a rival name, ambiguous suffix, number or generic word',()=>{
  const make=(...words)=>words.map(x=>({a:[x]}));
  const [a,b]=make('فرد','قرد');
  assert.equal(say('قرد',a,[a,b]),null);
  assert.equal(say('فرد',b,[a,b]),null);
  assert.equal(say('قرد',b,[a,b]),'answer');
  const [tower,ship]=make('برج إيفل','سفينة');
  assert.equal(say('برج إيقـل',tower,[tower,ship]),'answer');
  assert.equal(say('إيقـل',tower,[tower,ship]),null);
  const [fixed,other]=make('موقف','نفق');
  assert.equal(say('وق',fixed,[fixed,other]),null);
  const [target,rival]=make('مكتف','مبرتق');
  assert.equal(say('تق',target,[target,rival]),null); // real ending belongs to the rival
  assert.equal(say('تق',rival,[target,rival]),'answer');
  const [single]=make('مكتف');
  assert.equal(say('تق',single,[single]),'answer');
  assert.equal(say('تف',single,[single],false),null);
  const [speed]=make('سرعة 40');
  assert.equal(say('سرعة 60',speed,[speed]),null);
  const [yesCollision,radish]=make('أجل','فجل');
  assert.equal(say('أجل',radish,[yesCollision,radish]),null);
});

test('watercress remains distinct from spinach as shown in the second screenshot',()=>{
  assert.equal(say('سبانخ',card('رشاد مائي')),null);
  assert.equal(say('جرجير مائي',card('رشاد مائي')),'answer');
  assert.equal(say('سبانخ',card('سبانخ')),'answer');
});
