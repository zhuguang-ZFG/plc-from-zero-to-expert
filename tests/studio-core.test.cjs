'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const ladder = require('../manuscript/assets/studio/ladder.js');
const source = fs.readFileSync(path.join(root,'manuscript/assets/examples/ladder/FB_QualifiedBatch.st'),'utf8');
async function session() {
  const {instance:{exports:e}}=await WebAssembly.instantiate(fs.readFileSync(path.join(root,'manuscript/assets/studio/plc_lesson.wasm')),{});
  return (op,payload='')=>{
    e.plc_input_clear();for(const byte of new TextEncoder().encode(payload))e.plc_input_byte(byte);e.plc_dispatch(op);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.plc_result_ptr(),e.plc_result_len())));
  };
}
test('WASM matches native CLI for every textbook variable and scan',async()=>{
  const send=await session();assert.equal(send(0,source).ok,true);
  const levels=[0,0,0,1,0,1,1,1,0,1,1,1,0,0,0,1,1,1],states=[];
  for(const blocked of levels){assert.equal(send(4,'xEnable=1\nxPhotoBlocked='+blocked).ok,true);const result=send(3);assert.equal(result.ok,true);states.push(result.state);}
  const cargo = process.env.CARGO || (process.platform==='win32' ? path.join(os.homedir(),'.cargo/bin/cargo.exe') : 'cargo');
  const meta=JSON.parse(execFileSync(cargo,['metadata','--manifest-path',path.join(root,'plc/Cargo.toml'),'--no-deps','--format-version','1'],{encoding:'utf8'}));
  const binary=path.join(meta.target_directory,'debug',process.platform==='win32'?'plc-lesson.exe':'plc-lesson');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'plc-parity-'));
  try{
    const scenario=path.join(dir,'scenario.csv');fs.writeFileSync(scenario,'time_ms,xPhotoBlocked,xEnable,xResetEvent\n'+levels.map((v,i)=>[i*10,v,1,0].join(',')).join('\n'));
    const native=execFileSync(binary,['trace',path.join(root,'manuscript/assets/examples/ladder/FB_QualifiedBatch.st'),scenario],{encoding:'utf8'}).trim().split('\n').map(JSON.parse);
    assert.deepEqual(states,native);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('WASM snapshot branch, atomic input validation and compile invalidation',async()=>{
  const send=await session();assert.equal(send(0,source).ok,true);
  assert.equal(send(4,'xEnable=1\nunknown=1').ok,false);
  assert.equal(send(1).state.variables.find(v=>v.name==='xEnable').external,false);
  send(4,'xEnable=1');const saved=send(3);send(9,'50');
  const restored=send(6,String(saved.cursor));assert.deepEqual(restored.state,saved.state);
  const branch=send(3);assert.equal(branch.history.length,saved.cursor+2);
  assert.equal(send(0,'PROGRAM Broken q:=TRUE; END_PROGRAM').ok,false);
  assert.equal(send(3).state,null);
});
test('ladder series/parallel and NC contacts execute through the Rust compiler',async()=>{
  const send=await session(),document=ladder.initial();
  document.networks[0].branches[0][0]={name:'xStop',nc:true};
  document.networks[0].branches[1][0]={name:'xStop',nc:true};
  const generated=ladder.generate(document);
  assert.deepEqual(Object.values(generated.map),['N1']);
  for(const stop of [0,1])for(const start of [0,1]){
    assert.equal(send(0,generated.source).ok,true);
    send(4,'xStop='+stop+'\nxStart='+start);
    const first=send(3);assert.equal(first.ok,true);
    assert.equal(first.state.variables.find(v=>v.name==='xMotor').value,!stop&&!!start);
    send(4,'xStart=0');const held=send(3);
    assert.equal(held.state.variables.find(v=>v.name==='xMotor').value,!stop&&!!start);
    send(4,'xStop=1');assert.equal(send(3).state.variables.find(v=>v.name==='xMotor').value,false);
  }
});
test('ladder TON and R_TRIG retain instance memory and network sources',async()=>{
  const send=await session(),document={version:1,networks:[
    {id:'N10',kind:'TON',output:'xTimed',instance:'delay',pt:20,branches:[[{name:'xIn',nc:false}]]},
    {id:'N20',kind:'R_TRIG',output:'xPulse',instance:'edge',branches:[[{name:'xTimed',nc:false}]]}
  ]};
  const generated=ladder.generate(document);assert.deepEqual(Object.values(generated.map),['N10','N10','N20','N20']);
  assert.equal(send(0,generated.source).ok,true);send(4,'xIn=1');
  for(const expected of [false,false,true,false]){
    const result=send(3);assert.equal(result.ok,true);
    assert.equal(result.state.variables.find(v=>v.name==='xPulse').value,expected);
  }
  const duplicate=structuredClone(document);duplicate.networks[1].output='xTimed';assert.equal(ladder.generate(duplicate).warnings.length,1);
  const bad=structuredClone(document);bad.networks[0].branches=[[]];assert.throws(()=>ladder.generate(bad),/触点/);
  bad.networks[0].branches=[[{name:'TRUE',nc:false}]];assert.throws(()=>ladder.generate(bad),/无效/);
});
test('invalid UTF-8 and oversized compilation invalidate old WASM sessions',async()=>{
  const {instance:{exports:e}}=await WebAssembly.instantiate(fs.readFileSync(path.join(root,'manuscript/assets/studio/plc_lesson.wasm')),{});
  function send(operation,bytes){e.plc_input_clear();for(const byte of bytes)e.plc_input_byte(byte);e.plc_dispatch(operation);return JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.plc_result_ptr(),e.plc_result_len())));}
  assert.equal(send(0,new TextEncoder().encode(source)).ok,true);
  assert.equal(send(4,[255]).error.code,'E_UTF8');
  assert.notEqual(send(1,[]).state,null);
  const invalid=send(0,[255]);assert.equal(invalid.state,null);assert.deepEqual(invalid.history,[]);
  assert.equal(send(0,new TextEncoder().encode(source)).ok,true);
  const oversized=send(0,new Uint8Array(262145).fill(32));assert.equal(oversized.error.code,'E_LIMIT');assert.equal(oversized.state,null);
  assert.equal(send(3,[]).ok,false);
});
