const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, step, solved } = require('../manuscript/assets/workbench.js');
const cycle = state => step(step(step(state)));
test('sampling freezes inputs; execution and physical output update separately', () => {
  const original = { ...initial(), start: true };
  let state = step(original);
  assert.equal(original.phase, 0);
  assert.equal(state.imageStart, true);
  assert.equal(state.run, false);
  state = step({ ...state, start: false });
  assert.equal(state.run, true);
  assert.equal(state.output, false);
  state = step(state);
  assert.equal(state.output, true);
  assert.equal(state.cycles, 1);
  assert.equal(state.phase, 0);
});
test('self holding survives release until sampled stop request', () => {
  let state = cycle({ ...initial(), start: true });
  const before = step(step({ ...state, start: false }));
  state = step(before);
  assert.equal(state.output, true);
  assert.equal(solved('hold', before, state, { started: true }), true);
  assert.equal(cycle({ ...state, stop: true }).output, false);
});
test('stop dominates start from idle and running states', () => {
  for (const run of [false, true]) {
    const before = step(step({ ...initial(), start: true, stop: true, run, output: run }));
    const after = step(before);
    assert.equal(after.run, false);
    assert.equal(after.output, false);
    assert.equal(solved('priority', before, after, {}), true);
  }
});
test('pulse wholly between samples is missed', () => {
  let state = step(initial());
  state = { ...state, start: true };
  state = { ...state, start: false };
  const before = step(state);
  state = step(before);
  assert.equal(state.imageStart, false);
  assert.equal(state.output, false);
  assert.equal(solved('miss', before, state, { missed: true }), true);
  assert.equal(solved('miss', before, state, { missed: false }), false);
});
test('a stop after sampling takes effect in the following scan', () => {
  let state = cycle({ ...initial(), start: true });
  state = step({ ...state, start: false });
  state = step({ ...state, stop: true });
  state = step(state);
  assert.equal(state.output, true);
  assert.equal(cycle(state).output, false);
});
test('challenges finish at refresh and holding needs a previous start', () => {
  const state = initial();
  assert.equal(solved('priority', state, state, {}), false);
  assert.equal(solved('hold', { phase: 2 }, { imageStart: false, imageStop: false, output: true }, { started: false }), false);
});
