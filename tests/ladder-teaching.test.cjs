const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initial, step } = require('../manuscript/assets/workbench.js');

test('every published start-stop SVG snapshot agrees with the Rust scan core', async () => {
  const svg = fs.readFileSync(path.join(__dirname, '../manuscript/assets/lad/lad-start-stop.svg'), 'utf8');
  const frames = JSON.parse(svg.match(/<metadata id="scan-frames">(.*?)<\/metadata>/s)[1]);
  let state = await initial();
  assert.equal(frames.length, 13);
  for (const frame of frames) {
    state = { ...state, ...frame.changes };
    assert.deepEqual(state, frame.before, frame.label + ': before');
    if (frame.action === 'step') state = await step(state);
    assert.deepEqual(state, frame.state, frame.label + ': after');
  }
  assert.equal(state.output, false);
  assert.equal(state.cycles, 3);
});
