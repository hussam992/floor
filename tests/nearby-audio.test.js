const test = require('node:test');
const assert = require('node:assert/strict');
const { createGate } = require('../public/nearby-audio');
function harness() {
  const calls = [], timers = [];
  const gate = createGate({ onChange: state => calls.push(state),
    schedule(fn, delay) { const t={fn,delay,cancelled:false}; timers.push(t); return t; },
    cancel(t) { t.cancelled = true; } });
  return {gate,calls,timers};
}
test('nearby recognition is opt-in and opens synchronously only when tapped', () => {
  const {gate,calls,timers}=harness();
  assert.equal(gate.canListen(),true);
  assert.equal(gate.open(),false);
  assert.equal(gate.setEnabled(true),true);
  assert.equal(gate.canListen(),false);
  assert.equal(gate.open(),true);
  assert.deepEqual(calls.at(-1),{enabled:true,open:true,canListen:true});
  assert.equal(gate.open(),false);
  assert.equal(gate.setEnabled(true),false);
  assert.equal(calls.length,2);
  assert.equal(timers[0].delay,4500);
  timers[0].fn();
  assert.equal(gate.isOpen(),false);
  assert.equal(gate.canListen(),false);
});
test('closing on question change prevents a stale callback from closing a new window', () => {
  const {gate,calls,timers}=harness();
  gate.setEnabled(true); gate.open(); gate.close();
  assert.equal(timers[0].cancelled,true);
  assert.equal(gate.close(),false);
  gate.open(); timers[0].fn();
  assert.equal(gate.isOpen(),true);
  assert.equal(calls.length,4);
  gate.setEnabled(false);
  assert.equal(timers[1].cancelled,true);
  timers[1].fn();
  assert.equal(gate.canListen(),true);
  assert.equal(gate.isOpen(),false);
});
