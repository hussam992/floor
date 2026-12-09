const test = require('node:test');
const assert = require('node:assert/strict');
const {createNarrator}=require('../public/answer-narrator');
function harness(){
  const busy=[],spoken=[],timers=[];
  const local={lang:'ar-SA',localService:true};
  const synthesis={cancels:0,cancel(){this.cancels++},
    speak(u){assert.equal(busy.at(-1),true);spoken.push(u);},
    getVoices(){return [{lang:'en-US',localService:true},{lang:'ar-JO',localService:false},local];}};
  class Utterance{constructor(text){this.text=text;}}
  const narrator=createNarrator({synthesis,Utterance,onBusy:x=>busy.push(x),
    schedule(fn,ms){const t={fn,ms,live:true};timers.push(t);return t;},
    cancel(t){if(t)t.live=false;}});
  return {busy,spoken,timers,narrator,synthesis,local};
}
test('pauses the microphone before Arabic narration and resumes after trailing speaker sound',()=>{
  const {busy,spoken,timers,narrator,local}=harness();
  assert.equal(narrator.play('لبنان','ar-JO'),true);
  assert.equal(spoken[0].text,'لبنان');
  assert.equal(spoken[0].lang,'ar-JO');
  assert.equal(spoken[0].voice,local);
  spoken[0].onend();
  assert.equal(narrator.isBusy(),true);
  assert.equal(timers.at(-1).ms,140);
  timers.at(-1).fn();
  assert.deepEqual(busy,[true,false]);
});
test('missing synthesis events time out and old events cannot release the new narration',()=>{
  const {busy,spoken,timers,narrator,synthesis}=harness();
  narrator.play('تاج محل');
  const stale=spoken[0].onend;
  narrator.play('البتراء');
  stale();
  assert.equal(narrator.isBusy(),true);
  assert.equal(timers.at(-1).ms,2500);
  timers.at(-1).fn();
  assert.equal(synthesis.cancels,2);
  assert.deepEqual(busy,[true,false]);
});
test('unsupported speech synthesis leaves ordinary play available',()=>{
  const narrator=createNarrator();
  assert.equal(narrator.play('لبنان'),false);
  assert.equal(narrator.isBusy(),false);
});
test('can unlock voice silently from the first user gesture',()=>{
  const {prime}=require('../public/answer-narrator');
  const calls=[];
  const native={speak:u=>calls.push(u)};
  class Utterance{constructor(text){this.text=text;}}
  prime(native,Utterance);prime(native,Utterance);
  assert.equal(calls.length,1);
  assert.equal(calls[0].volume,0);
});
test('a queued utterance is not shown as speaking until the synthesis start event',()=>{
  const states=[], timers=[];
  class Utterance {constructor(text){this.text=text;}}
  let u;
  const narrator=createNarrator({synthesis:{speak:v=>u=v,cancel(){}},Utterance,onStatus:s=>states.push(s),
    schedule:fn=>{timers.push(fn);return fn;},cancel:()=>{}});
  narrator.play('البتراء');
  assert.equal(narrator.isSpeaking(),false);
  assert.equal(states.at(-1),'requesting');
  u.onstart();
  assert.equal(narrator.isSpeaking(),true);
  assert.equal(states.at(-1),'playing');
  u.onerror();
  assert.equal(narrator.isSpeaking(),false);
  assert.equal(states.at(-1),'error');
  timers.at(-1)();
  assert.equal(narrator.isBusy(),false);
});
