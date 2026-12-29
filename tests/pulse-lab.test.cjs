const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulate, inspect } = require('../manuscript/assets/pulse-lab.js');
const base = { period: 10, width: 5, offset: 12, phase: 0 };

test('pulse wholly between samples is missed', () => {
  const result = simulate(base);
  assert.equal(result.hits, 0);
  assert.equal(result.count, 0);
  assert.equal(inspect(base, 13).external, true);
  assert.equal(inspect(base, 13).image, false);
});
test('phase shift captures pulse without changing period or width', () => {
  const result = simulate({ ...base, phase: 3 });
  assert.deepEqual(result.samples.filter(s => s.high).map(s => s.time), [13]);
  assert.equal(result.count, 1);
});
test('multiple high samples count a single rising edge', () => {
  const result = simulate({ ...base, width: 24 });
  assert.deepEqual(result.samples.filter(s => s.high).map(s => s.time), [20, 30]);
  assert.equal(result.hits, 2);
  assert.equal(result.count, 1);
});
test('pulse end is exclusive and start is inclusive', () => {
  assert.equal(simulate({ ...base, offset: 10, width: 10 }).hits, 1);
  assert.equal(inspect({ ...base, offset: 10, width: 10 }, 20).external, false);
});
test('image holds last sampled value after external pulse falls', () => {
  const config = { ...base, phase: 3 };
  assert.deepEqual(inspect(config, 18), { external: false, image: true, count: 1, sampledAt: 13 });
  assert.equal(inspect(config, 23).image, false);
});
test('before first sample input memory is low', () => {
  assert.deepEqual(inspect({ ...base, phase: 3 }, 0), { external: false, image: false, count: 0, sampledAt: null });
});
test('all supported phases count at most one item for one ideal pulse', () => {
  for (const period of [5, 10, 20]) for (let phase = 0; phase < period; phase++) {
    for (let width = 1; width <= 30; width++) {
      const result = simulate({ ...base, period, phase, width });
      assert.ok(result.count <= 1);
      assert.equal(result.count, Number(result.hits > 0));
      if (width >= period) assert.equal(result.count, 1);
    }
  }
});
test('reject invalid parameter grids', () => {
  for (const change of [{ period: 0 }, { width: 0 }, { offset: 26 }, { phase: 10 }, { phase: -1 }, { width: 2.5 }, { period: NaN }]) {
    assert.throws(() => simulate({ ...base, ...change }), RangeError);
  }
});
