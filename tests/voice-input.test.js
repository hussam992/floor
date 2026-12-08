const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('../public/voice-input');

const result = (texts,isFinal=false) => Object.assign(texts.map(transcript=>({transcript})),{isFinal});

test('ignores earlier finalized speech as a standalone answer but bridges a split answer', ()=>{
  const event={resultIndex:1,results:[result(['سيارة'],true),result(['إسعاف','اسعاف'])]};
  assert.deepEqual(read(event),{latest:'إسعاف',candidates:['إسعاف','سيارة إسعاف','اسعاف'],final:false});
});

test('does not carry results between recognition instances and reports finality', ()=>{
  read({resultIndex:0,results:[result(['سيارة'],true)]});
  assert.deepEqual(read({resultIndex:0,results:[result(['إسعاف'],true)]}),
    {latest:'إسعاف',candidates:['إسعاف'],final:true});
  assert.equal(read({resultIndex:2,results:[result(['باس'],true)]}),null);
});

test('retains a newly spoken skip after wrong guesses',()=>{
  const input=read({resultIndex:1,results:[result(['تفاح موز'],true),result(['باس'])]});
  assert.equal(input.candidates[0],'باس');
});

test('limits payload to unique short alternatives',()=>{
  const output=read({resultIndex:0,results:[result(['x'.repeat(150),'x'.repeat(150),...Array.from({length:18},(_,i)=>'كلمة '+i)])]});
  assert.equal(output.candidates.length,14);
  assert.equal(output.candidates[0].length,120);
});
