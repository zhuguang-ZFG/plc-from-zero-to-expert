const test = require('node:test');
const assert = require('node:assert/strict');
const { initial, advance, defaults } = require('../manuscript/assets/state-lab.js');
const call = (s, patch = {}) => advance(s, { ...s.previous, ...patch });
const running = () => call(call(initial()), { start: true });

test('power-up with held start is ignored until sampled release and new edge', () => {
  let s = call(initial(), { start: true });
  assert.equal(s.output, false);
  s = call(s);
  assert.equal(s.output, false);
  s = call(s, { start: false });
  assert.equal(call(s, { start: true }).output, true);
});
test('inputs and previous snapshots are not mutated', () => {
  const s = initial(), input = { ...defaults, start: true };
  const snapshot = JSON.stringify(s);
  const next = advance(s, input);
  input.start = false;
  assert.equal(JSON.stringify(s), snapshot);
  assert.equal(next.previous.start, true);
});
test('stop defeats a simultaneous start and held start does not restart', () => {
  let s = call(call(initial()), { start: true, stop: true });
  assert.equal(s.output, false);
  s = call(s, { stop: false });
  assert.equal(s.output, false);
  s = call(s, { start: false });
  assert.equal(call(s, { start: true }).output, true);
  assert.equal(call(running(), { stop: true }).output, false);
});
test('three consecutive running observations latch a jam and remove command', () => {
  let s = running();
  s = call(s, { blocked: true });
  assert.equal(s.blockedTicks, 1);
  assert.equal(s.output, true);
  s = call(s);
  assert.equal(s.output, true);
  s = call(s);
  assert.equal(s.fault, 'JAM');
  assert.equal(s.state, 'fault');
  assert.equal(s.output, false);
});
test('interrupted blockage restarts the consecutive count; idle does not accumulate', () => {
  let s = call(initial(), { blocked: true });
  for (let i = 0; i < 4; i++) s = call(s);
  assert.equal(s.blockedTicks, 0);
  s = call(s, { start: true });
  s = call(s);
  s = call(s);
  assert.equal(s.blockedTicks, 2);
  s = call(s, { blocked: false });
  assert.equal(s.blockedTicks, 0);
  assert.equal(call(s, { blocked: true }).blockedTicks, 1);
});
test('acknowledgement does not reset a fault and needs a fresh edge', () => {
  let s = call(running(), { permit: false });
  s = call(s, { ack: true });
  assert.equal(s.acknowledged, true);
  assert.equal(s.state, 'fault');
  s = call(s, { permit: true, reset: true });
  s = call(s, { permit: false, reset: false });
  assert.equal(s.acknowledged, false);
});
test('cause recovery and reset while cause active do not restart or auto-reset later', () => {
  let s = call(running(), { permit: false });
  s = call(s, { reset: true });
  assert.equal(s.state, 'fault');
  s = call(s, { permit: true });
  assert.equal(s.state, 'fault');
  s = call(s, { reset: false });
  s = call(s, { reset: true, start: true });
  assert.equal(s.state, 'idle');
  assert.equal(s.output, false);
  assert.equal(call(s, { reset: false }).output, false);
  s = call(s, { start: false, reset: false });
  assert.equal(call(s, { start: true }).output, true);
});
test('blockage must clear before reset; first fault is retained under another cause', () => {
  let s = running();
  for (let i = 0; i < 3; i++) s = call(s, { blocked: true });
  s = call(s, { reset: true });
  assert.equal(s.state, 'fault');
  s = call(s, { permit: false });
  assert.equal(s.fault, 'JAM');
  assert.equal(s.cause, 'PERMIT');
});
test('every binary input combination preserves state/output and fault invariants', () => {
  const seeds = [initial(), running(), call(running(), { permit: false })];
  for (const seed of seeds) for (let bits = 0; bits < 64; bits++) {
    const input = Object.fromEntries(Object.keys(defaults).map((key, i) => [key, Boolean(bits & (1 << i))]));
    const after = advance(seed, input);
    assert.equal(after.output, after.state === 'running');
    if (!input.permit) assert.equal(after.output, false);
    if (after.state === 'fault') assert.notEqual(after.fault, '');
    if (seed.state === 'fault') assert.equal(after.output, false);
  }
});
