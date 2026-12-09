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

const { createSession } = require('../public/voice-input');
function fakeSession() {
  let now = 0, next = 0;
  const events = [], instances = [], jobs = new Map();
  class Recognizer {
    constructor() { instances.push(this); }
    start() {}
    abort() { this.aborted = true; }
  }
  const session = createSession({
    Recognizer, lang: 'ar-SA', errors: {'not-allowed': 'permission denied'},
    onState: (...event) => events.push(event), onText: out => events.push(['text', out.latest]),
    schedule: (fn, delay) => { const id = ++next; jobs.set(id, [now + delay, fn]); return id; },
    cancel: id => jobs.delete(id)
  });
  function advance(ms) {
    const end = now + ms;
    for (;;) {
      const job = [...jobs].filter(([, [when]]) => when <= end).sort((a, b) => a[1][0] - b[1][0])[0];
      if (!job) break;
      jobs.delete(job[0]); now = job[1][0]; job[1][1]();
    }
    now = end;
  }
  return { session, events, instances, advance };
}

test('missing microphone start retries once and rejects stale recognition callbacks', () => {
  const { session, events, instances, advance } = fakeSession();
  session.start();
  const staleStart = instances[0].onstart;
  advance(2120);
  assert.equal(instances.length, 2);
  assert.equal(instances[0].aborted, true);
  staleStart();
  assert.equal(events.at(-1)[0], 'starting');
  instances[1].onstart();
  advance(6000);
  assert.equal(events.at(-1)[0], 'listening');
  assert.equal(instances.length, 2);
});

test('two silent starts stop retrying and expose a manual retry', () => {
  const { session, events, instances, advance } = fakeSession();
  session.start();
  advance(12000);
  assert.equal(instances.length, 2);
  assert.equal(events.at(-1)[0], 'error');
  assert.match(events.at(-1)[1], /إعادة المحاولة/);
  assert.equal(instances[1].aborted, true);
});

test('canceling while a retry is queued stops it, and permission denial does not retry', () => {
  const first = fakeSession();
  first.session.start(); first.advance(2000); first.session.kill(); first.advance(5000);
  assert.equal(first.instances.length, 1);
  const second = fakeSession();
  second.session.start(); second.instances[0].onerror({error:'not-allowed'}); second.advance(5000);
  assert.equal(second.instances.length, 1);
  assert.deepEqual(second.events.at(-1), ['error', 'permission denied']);
});


test('immediate start/end flicker does not reset retry and uses a one-shot fallback', () => {
  const { session, events, instances, advance } = fakeSession();
  session.start();
  assert.equal(instances[0].continuous, true);
  instances[0].onstart();
  advance(20);
  instances[0].onend();
  advance(120);
  assert.equal(instances[1].continuous, false);
  instances[1].onstart();
  advance(20);
  instances[1].onend();
  advance(6000);
  assert.equal(instances.length, 2);
  assert.equal(events.at(-1)[0], 'error');
});

test('ordinary end after stable listening starts a fresh continuous session', () => {
  const { session, events, instances, advance } = fakeSession();
  session.start();
  instances[0].onstart();
  advance(700);
  assert.equal(events.at(-1)[0], 'listening');
  instances[0].onend();
  advance(120);
  assert.equal(instances.length, 2);
  assert.equal(instances[1].continuous, true);
  assert.equal(events.at(-1)[0], 'starting');
});
