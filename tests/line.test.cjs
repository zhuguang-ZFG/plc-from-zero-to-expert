'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const bus=require('../manuscript/assets/studio/modbus.js');
const line=require('../manuscript/assets/studio/line.js');
const wasm=new WebAssembly.Module(readFileSync(require.resolve('../manuscript/assets/studio/plc_lesson.wasm')));

test('RTU CRC, TCP transaction and length, register access exceptions',()=>{
  const request=[1,3,0,0,0,2];
  assert.deepEqual(bus.pack('RTU',1,request),[...request,0xc4,0x0b]);
  assert.equal(bus.unpack('RTU',1,[...request,0x0b,0xc4]),null);
  const bytes=bus.pack('TCP',257,request);
  assert.deepEqual(bytes,[1,1,0,0,0,6,...request]);
  assert.equal(bus.unpack('TCP',258,bytes),null);
  assert.equal(bus.unpack('TCP',257,bytes.slice(1)),null);
  const stations={1:[7200,600]};
  const transact=body=>bus.unpack('TCP',1,bus.respond('TCP',1,bus.pack('TCP',1,body),stations));
  assert.deepEqual(transact(request),[1,3,4,28,32,2,88]);
  assert.deepEqual(transact([1,6,0,0,0,1]),[1,134,2]);
  assert.deepEqual(transact([1,6,0,1,4,0]),[1,134,3]);
  assert.deepEqual(stations[1],[7200,600]);
});
for(const mode of ['RTU','TCP']) test(mode+' polling, watchdog, stale data and recovery',()=>{
  const s=line.create(wasm);s.mode=mode;
  line.step(s);assert.equal(s.pv,20);assert.equal(s.heat,100);
  for(const fault of ['offline','late']){
    s.frames=[];s.fault=fault;line.step(s);
    assert.equal(s.valid,false);assert.equal(s.readback,null);assert.equal(s.pv,null);
    assert.equal(s.heat,0);assert.equal(s.stations[2][1],0);
    assert.equal(s.frames.filter(f=>f.includes('重试')).length,1);
    assert.equal(s.frames.some(f=>f.includes('丢弃')),fault==='late');
    s.fault='none';line.step(s);assert.equal(s.valid,true);assert.ok(s.pv>20);
  }
  s.fault='wire';line.step(s);assert.equal(s.pv,null);assert.equal(s.heat,0);
  s.fault='none';s.permit=false;line.step(s);assert.equal(s.alarm,'DI 无许可');
});
test('closed loop and two distinct ST programs pass, missing acknowledgement fails',()=>{
  assert.ok(Object.values(line.grade(wasm)).every(Boolean));
  assert.equal(line.grade(wasm,['xReady','FALSE'])['交接计件'],false);
  assert.throws(()=>line.create(wasm,['badInput','TRUE']));
});
