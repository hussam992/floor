const test = require('node:test');
const assert = require('node:assert/strict');
const { createSession } = require('../public/voice-input');

function setup() {
  let time = 100, nextJob = 0, behavior = null;
  const jobs = new Map(), attempts = [], events = [], recognized = [];
  const errors = { 'audio-capture': 'capture failed', 'not-allowed': 'permission denied',
    'network': 'connection failed', 'service-not-allowed': 'permission denied' };
  class Recognizer {
    start() { attempts.push(this); behavior?.(this); }
    abort() { this.aborted = true; }
  }
  function session() {
    return createSession({
      Recognizer, lang: 'ar-SA', errors,
      onState: (...args) => events.push(args), onText: out => recognized.push(out.latest),
      schedule: (fn, delay) => { const id = ++nextJob; jobs.set(id, {time:time + delay, fn}); return id; },
      cancel: id => jobs.delete(id), now: () => time
    });
  }
  function advance(ms) {
    const stop = time + ms;
    for (;;) {
      const job = [...jobs].filter(([, job]) => job.time <= stop).sort((a,b)=>a[1].time-b[1].time)[0];
      if (!job) break;
      jobs.delete(job[0]); time = job[1].time; job[1].fn();
    }
    time = stop;
  }
  return { session, attempts, events, recognized, advance, behave(fn) { behavior = fn; } };
}
function error(recognizer, name) { recognizer.onerror({error:name}); }

test('a new card recovers from busy capture and synchronous start exceptions; old text stays stale', () => {
  const sc = setup(), previous = sc.session();
  previous.start(); // skip callback changes the question and aborts this instance
  const beforeSkip = sc.attempts[0].onresult;
  previous.kill();
  sc.behave(rec => {
    if (sc.attempts.length === 2) throw Object.assign(new Error('already started'), { name:'InvalidStateError' });
    if (sc.attempts.length === 3) error(rec,'audio-capture');
    if (sc.attempts.length === 4) rec.onaudiostart();
  });
  sc.session().start();
  assert.equal(sc.attempts.length,2,'first start remains synchronous');
  sc.advance(660);
  assert.equal(sc.attempts.length,4);
  assert.deepEqual(sc.events.at(-1),['listening']);
  beforeSkip({resultIndex:0,results:[[{transcript:'old answer'}]]});
  assert.deepEqual(sc.recognized,[]);
});

test('handover retries are bounded and fresh audio-capture errors remain terminal', () => {
  const sc = setup(), previous = sc.session();
  previous.start(); previous.kill();
  sc.behave(rec => error(rec,'audio-capture'));
  sc.session().start();
  sc.advance(5000);
  assert.equal(sc.attempts.length,4,'original plus 3 attempts for the next card');
  assert.deepEqual(sc.events.at(-1),['error','capture failed']);
  sc.session().start(); sc.advance(5000);
  assert.equal(sc.attempts.length,5,'outside the handover window there is no retry');
  assert.deepEqual(sc.events.at(-1),['error','capture failed']);
});

test('manual off or leaving while a handover retry waits cancels it; permission denial does not retry', () => {
  const sc = setup(), previous = sc.session();
  previous.start(); previous.kill();
  sc.behave(rec => error(rec,'audio-capture'));
  const active = sc.session();
  active.start(); active.kill();
  sc.advance(700);
  assert.equal(sc.attempts.length,2);
  sc.behave(rec => error(rec,'not-allowed'));
  sc.session().start();
  sc.advance(5000);
  assert.equal(sc.attempts.length,3);
  assert.deepEqual(sc.events.at(-1),['error','permission denied']);
});
