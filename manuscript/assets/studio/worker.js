'use strict';
let core;
const encoder = new TextEncoder(), decoder = new TextDecoder();
const ready = (async () => {
  const response = await fetch(new URL('plc_lesson.wasm', self.location.href));
  if (!response.ok) throw new Error('WASM 内核加载失败，请先运行 python tools/build_studio.py');
  core = (await WebAssembly.instantiate(await response.arrayBuffer(), {})).instance.exports;
})();
self.onmessage = async ({data: {id, version, operation, payload = ''}}) => {
  try {
    await ready;
    core.plc_input_clear();
    for (const byte of encoder.encode(payload)) core.plc_input_byte(byte);
    core.plc_dispatch(operation);
    const result = JSON.parse(decoder.decode(new Uint8Array(core.memory.buffer, core.plc_result_ptr(), core.plc_result_len())));
    self.postMessage({id, version, result});
  } catch (error) {
    self.postMessage({id, version, result: {ok: false, error: {code:'E_WORKER', message:error.message, line:0, column:0}}});
  }
};
