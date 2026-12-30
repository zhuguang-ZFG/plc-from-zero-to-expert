// Run after python tools/build_studio.py. Compare identical response hashes
// before comparing timings on the same machine and Node version.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {performance} = require('node:perf_hooks');
const bytes = fs.readFileSync(path.join(__dirname, '../manuscript/assets/studio/plc_lesson.wasm'));
const core = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;

function dispatch(operation, payload) {
  core.plc_input_clear();
  for (const byte of Buffer.from(payload)) core.plc_input_byte(byte);
  core.plc_dispatch(operation);
  return Buffer.from(core.memory.buffer, core.plc_result_ptr(), core.plc_result_len());
}

for (const instructions of [3, 64]) {
  const source = 'PROGRAM Bench VAR_OUTPUT q:BOOL; END_VAR ' + 'q:=NOT q; '.repeat(instructions) + 'END_PROGRAM';
  const compiled = JSON.parse(dispatch(0, source));
  if (!compiled.ok) throw Error(compiled.error.message);
  const samples = [];
  let response;
  for (let i = 0; i < 9; i++) {
    const start = performance.now();
    response = dispatch(9, '1000');
    samples.push(performance.now() - start);
  }
  const result = JSON.parse(response);
  if (!result.ok || result.state.scan !== 9000) throw Error('Incomplete scan benchmark');
  const medianMs = samples.sort((a, b) => a - b)[4].toFixed(1);
  const sha256 = createHash('sha256').update(response).digest('hex');
  console.log({instructions, scansPerBatch: 1000, medianMs, history: result.history.length, sha256});
}
