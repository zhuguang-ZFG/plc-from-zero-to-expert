'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const equipment=require('../manuscript/assets/studio/equipment.js');
async function session(){
 const {instance:{exports:e}}=await WebAssembly.instantiate(fs.readFileSync('manuscript/assets/studio/plc_lesson.wasm'),{});
 return(op,payload='')=>{e.plc_input_clear();for(const b of new TextEncoder().encode(payload))e.plc_input_byte(b);e.plc_dispatch(op);return JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.plc_result_ptr(),e.plc_result_len())));};
}
function configure(send,kind,settings={}){
 const p=equipment.normalized(settings);
 return send(8,[kind,1,20,30,1000,p.targetSpeed,p.acceleration,p.deceleration,p.sensorResponse,p.inputFilter,p.stroke,p.parcelLength,Number(p.metalTarget),p.stepsPerRev,p.microsteps].join(','));
}
test('equipment settings reject malformed projects and retain defaults for older files',()=>{
 assert.equal(equipment.normalized().stroke,100);
 for(const settings of [null,[],{targetSpeed:2001},{acceleration:0},{microsteps:0},{metalTarget:1},{stroke:NaN}])assert.throws(()=>equipment.normalized(settings));
});
for(const [id,lesson]of Object.entries(equipment.lessons))test('actual WASM compiles equipment lesson '+id,async()=>{
 const send=await session();assert.equal(send(0,lesson.source).ok,true);assert.equal(configure(send,lesson.plant,lesson.settings).ok,true);
 send(4,'xEnable=1');
 if(id==='servo'||id==='arm'){
  let result=send(9,'600');assert.equal(result.ok,true);assert.equal(result.state.plant.inPosition,true);
  if(id==='servo')assert.equal(result.state.plant.position,800);
  else {assert.equal(result.state.plant.axes[2].position,650);assert.equal(result.state.plant.joints.length,7);}
 }else if(id==='stepper'){
  send(9,'4');send(4,'xPulse=1');assert.equal(send(3).state.plant.actualSteps,1);
  assert.equal(send(9,'10').state.plant.actualSteps,1);
 }else{
  assert.equal(send(9,'400').history.some(s=>s.plant.sensor),true);
 }
});
test('servo model replay and scan batching preserve exact state',async()=>{
 const a=await session(),b=await session(),source=equipment.lessons.servo.source;
 for(const send of [a,b]){send(0,source);configure(send,'servo',{targetSpeed:50});send(4,'xEnable=1');}
 const batched=a(9,'200');let stepped;for(let i=0;i<200;i++)stepped=b(3);
 assert.deepEqual(batched.state,stepped.state);
 const snapshot=a(1),future=a(9,'10');
 const index=future.history.findIndex(s=>s.time===snapshot.state.time&&s.scan===snapshot.state.scan);
 assert.ok(index>=0);a(6,String(index));assert.deepEqual(a(1).state,snapshot.state);
});
test('session extended parameter rejection is atomic and legacy calls remain valid',async()=>{
 const send=await session();send(0,equipment.lessons.servo.source);assert.equal(send(8,'servo,1,20,30,1000,50').ok,true);
 const before=send(1).state;
 assert.equal(send(8,'arm,1,20,30,1000,50,0,500,2,3,100,60,1,200,16').ok,false);
 assert.deepEqual(send(1).state,before);
});
test('WASM servo obeys low acceleration independently of a large deceleration',async()=>{
 const send=await session();send(0,equipment.lessons.servo.source);
 assert.equal(configure(send,'servo',{targetSpeed:50,acceleration:1,deceleration:100000}).ok,true);
 send(4,'xEnable=1');const start=send(9,'12');
 assert.equal(start.state.plant.position,0);assert.equal(start.state.plant.speed,0);
});
