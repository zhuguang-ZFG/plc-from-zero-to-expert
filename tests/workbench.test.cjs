const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, step, solved } = require('../manuscript/assets/workbench.js');

async function cycle(state) {
  for (let i = 0; i < 3; i++) state = await step(state);
  return state;
}

test('sampling freezes inputs; execution and physical output update separately', async () => {
  const original = { ...await initial(), start: true };
  let state = await step(original);
  assert.equal(original.phase, 0);
  assert.equal(state.imageStart, true);
  assert.equal(state.run, false);
  state = await step({ ...state, start: false });
  assert.equal(state.run, true);
  assert.equal(state.output, false);
  state = await step(state);
  assert.equal(state.output, true);
  assert.equal(state.cycles, 1);
  assert.equal(state.phase, 0);
});

test('self holding survives release until sampled stop request', async () => {
  let state = await cycle({ ...await initial(), start: true });
  const before = await step(await step({ ...state, start: false }));
  state = await step(before);
  assert.equal(state.output, true);
  assert.equal(await solved('hold', before, state, { started: true }), true);
  assert.equal((await cycle({ ...state, stop: true })).output, false);
});

test('stop dominates start from idle and running states', async () => {
  for (const run of [false, true]) {
    const before = await step(await step({ ...await initial(), start: true, stop: true, run, output: run }));
    const after = await step(before);
    assert.equal(after.run, false);
    assert.equal(after.output, false);
    assert.equal(await solved('priority', before, after, {}), true);
  }
});

test('pulse wholly between samples is missed', async () => {
  let state = await step(await initial());
  state = { ...state, start: true };
  state = { ...state, start: false };
  const before = await step(state);
  state = await step(before);
  assert.equal(state.imageStart, false);
  assert.equal(state.output, false);
  assert.equal(await solved('miss', before, state, { missed: true }), true);
  assert.equal(await solved('miss', before, state, { missed: false }), false);
});

test('a stop after sampling takes effect in the following scan', async () => {
  let state = await cycle({ ...await initial(), start: true });
  state = await step({ ...state, start: false });
  state = await step({ ...state, stop: true });
  state = await step(state);
  assert.equal(state.output, true);
  assert.equal((await cycle(state)).output, false);
});

test('challenge decisions require refresh phase and previous scan evidence', async () => {
  const state = await initial();
  assert.equal(await solved('priority', state, state, {}), false);
  assert.equal(await solved('hold', { phase: 2 }, { imageStart: false, imageStop: false, output: true }, { started: false }), false);
});
