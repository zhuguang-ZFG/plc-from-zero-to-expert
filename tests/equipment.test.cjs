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
 }else if(id==='pto'){
  assert.equal(lesson.source,fs.readFileSync('manuscript/assets/examples/PulsePosition.st','utf8').replace(/\r/g,'').trim());
  send(4,'xStart=1');
  const atPeak=send(9,'23').state.plant;
  assert.equal(atPeak.ptoHz,4000);assert.equal(atPeak.hsc,400);
  assert.equal(send(3).state.plant.hsc,440);
  const end=send(9,'39').state;
  assert.equal(end.plant.ptoDone,true);assert.equal(end.plant.hsc,1600);
  assert.equal(end.variables.find(v=>v.name==='xVerified').output,true);
  send(4,'xStart=0\nxForward=0');send(3);send(4,'xStart=1');
  assert.equal(send(9,'61').state.plant.hsc,0);
 }else if(id==='stepper'){
  send(9,'4');send(4,'xPulse=1');assert.equal(send(3).state.plant.actualSteps,1);
  assert.equal(send(9,'10').state.plant.actualSteps,1);
 }else{
  assert.equal(send(9,'400').history.some(s=>s.plant.sensor),true);
 }
});
test('servo reversal brakes before accelerating backward and replays in WASM',async()=>{
 const send=await session(),lesson=equipment.lessons.servo;
 assert.equal(send(0,lesson.source).ok,true);
 assert.equal(configure(send,'servo',{acceleration:10,deceleration:100000}).ok,true);
 assert.equal(send(4,'xEnable=1').ok,true);
 const moving=send(9,'100');assert.equal(moving.ok,true);
 assert.ok(moving.state.plant.speed>0);assert.ok(moving.state.plant.position>0);
 assert.equal(send(4,'iTarget=0').ok,true);
 const reversing=send(3);assert.equal(reversing.ok,true);
 const first=send(3);assert.equal(first.ok,true);
 assert.ok(first.state.plant.speed<=0&&first.state.plant.speed>=-1,JSON.stringify(first.state.plant.axes));
 const end=send(9,'10');assert.equal(end.ok,true);
 assert.ok(end.state.plant.speed>=-2);assert.equal(end.state.plant.axisAlarm,false);
 assert.equal(send(6,String(reversing.cursor)).ok,true);
 assert.deepEqual(send(9,'11').state,end.state);
 const arrived=send(9,'500');assert.equal(arrived.ok,true);
 assert.equal(arrived.state.plant.position,0);assert.equal(arrived.state.plant.inPosition,true);
});

test('switch interference preserves geometry, validates settings and yields to stuck-high',async()=>{
 const send=await session();send(0,equipment.lessons.sensors.source);
 const base='conveyor,1,20,30,1000,200,500,500,2,3,100,60,1,200,16';
 const legacy=send(8,base).state;
 assert.equal(legacy.plant.photoMm,500);assert.equal(legacy.plant.proximityMm,600);
 assert.throws(()=>equipment.normalized({noiseSeed:0}));
 for(const bad of ['420,580,0,0,0,0,0,1','420,580,0,0,1001,0,10,1','420,580,0','399,580,0,0,0,0,10,1']){
  assert.equal(send(8,base+'|sensors,'+bad).ok,false);assert.deepEqual(send(1).state,legacy);
 }
 assert.equal(send(8,base+',20,50,5,8,600,1000,1000|sensors,420,580,0,0,1000,1000,10,1').ok,true);
 const p=send(9,'3').state.plant;
 assert.equal(p.motorEnabled,true);assert.equal(p.rawSensor,true);assert.equal(p.photoCause,'miss');
 assert.equal(p.sensor,false);assert.equal(p.rawProximity,false);assert.equal(p.proximityCause,'false');
 assert.equal(p.proximityOutput,true);assert.equal(p.proximity,true);
 assert.equal(send(7,'0,0,1,0').ok,true);
 const stuck=send(9,'3').state.plant;
 assert.equal(stuck.photoCause,'stuck');assert.equal(stuck.sensor,true);
});
test('six-axis cell picks, transports and drops a workpiece, and latches a fixture collision',async()=>{
 const send=await session(),lesson=equipment.lessons.arm;
 assert.equal(send(0,lesson.source).ok,true);
 assert.equal(configure(send,'arm',lesson.settings).ok,true);
 const run=n=>{const r=send(9,String(n));assert.equal(r.ok,true);return r.state;};
 const set=payload=>assert.equal(send(4,payload).ok,true);
 const input=(s,name)=>s.variables.find(v=>v.name===name).value;
 set('xCloseGrip=1');
 let state=run(20);
 assert.equal(state.plant.gripperClosed,true);
 assert.equal(state.plant.armCell.holding,false);
 set('xCloseGrip=0');run(20);
 set('xEnable=1');
 state=run(300);
 assert.equal(state.plant.inPosition,true,JSON.stringify(state.plant.armCell));
 set('xCloseGrip=1');
 state=run(20);
 assert.equal(input(state,'xWorkpieceHeld'),true,JSON.stringify(state.plant.armCell));
 const pickup=state.plant.armCell.position;
 set('iJ1=-300');
 state=run(300);
 assert.equal(state.plant.inPosition,true,JSON.stringify(state.plant.armCell));
 assert.equal(state.plant.armCell.holding,true);
 const above=state.plant.armCell.position;
 assert.ok(above[1]<-2000);
 assert.equal(above[2],pickup[2]);
 set('xCloseGrip=0');
 state=run(25);
 assert.equal(state.plant.armCell.holding,false);
 assert.ok(state.plant.armCell.position[2]<above[2]);
 const release=send(1), next=run(3), tail=send(1);
 const index=tail.history.findIndex(s=>s.scan===release.state.scan);
 assert.ok(index>=0);
 assert.deepEqual(send(6,String(index)).state.plant.armCell,release.state.plant.armCell);
 assert.deepEqual(run(3).plant.armCell,next.plant.armCell);
 state=run(60);
 assert.deepEqual(state.plant.armCell.position,[above[0],above[1],700]);
 assert.deepEqual(state.plant.armCell.velocity,[0,0,0]);
 set('iJ1=900');
 state=run(600);
 assert.equal(state.plant.armCell.contact,'obstacle',JSON.stringify(state.plant.armCell));
 assert.equal(input(state,'xArmCollision'),true);
 assert.equal(input(state,'xAxisFault'),true);
 assert.equal(input(state,'xAxisReady'),false);
 assert.ok(state.plant.axes[0].position<900);
 assert.ok(state.plant.axes.every(a=>a.velocity===0));
 const stopped=state.plant.joints;
 set('iJ1=-300');
 state=run(30);
 assert.deepEqual(state.plant.joints,stopped);
 set('xReset=1');run(2);set('xReset=0');
 state=run(600);
 assert.equal(input(state,'xArmCollision'),false);
 assert.equal(state.plant.inPosition,true);
 assert.deepEqual(send(5).state.plant.armCell.position,pickup);
});
test('seeded switch traces replay for batched and individual WASM scans',async()=>{
 const a=await session(),b=await session(),c=await session();
 for(const send of [a,b,c]){
  send(0,equipment.lessons.sensors.source);
  assert.equal(send(8,'conveyor,1,20,30,1000,200|sensors,500,600,0,0,500,0,17,'+(send===c?12:11)).ok,true);
 }
 const capture=s=>[s.plant.sensor,s.plant.proximity];
 const trace=send=>send(9,'30').history.slice(-30).map(capture);
 const expected=trace(a);
 assert.deepEqual(Array.from({length:30},()=>capture(b(3).state)),expected);
 assert.notDeepEqual(trace(c),expected);
});
test('conveyor load is optional, validates geometry and trips without a jam fault',async()=>{
 const send=await session();
 send(0,'PROGRAM P VAR_INPUT xOverload:BOOL; END_VAR VAR_OUTPUT xMotor:BOOL; alarm:BOOL; END_VAR xMotor:=TRUE; alarm:=xOverload; END_PROGRAM');
 const base='conveyor,1,20,30,1000,200,500,500,2,3,100,60,1,200,16';
 const legacy=send(8,base).state;
 assert.equal(equipment.normalized().motorEnabled,false);
 assert.throws(()=>equipment.normalized({ratedMnm:1001}));
 assert.throws(()=>equipment.normalized({staticN:4}));
 for(const bad of ['20,0,5,8,600,1000,100','20,50,5,4,600,1000,100','20,50,5,8,1001,1000,100','20,50,5,8,600,1000,0']){
  assert.equal(send(8,base+','+bad).ok,false);assert.deepEqual(send(1).state,legacy);
 }
 assert.equal(send(8,base+',20,50,5,25,600,1000,100').ok,true);
 const result=send(9,'20');
 const at=time=>result.history.find(s=>s.time===time).plant;
 assert.equal(at(110).torqueMnm,1000);assert.equal(at(110).overloadMs,90);
 assert.equal(at(120).overload,true);assert.equal(at(120).torqueMnm,0);
 assert.equal(at(120).feedback,true);assert.equal(at(150).feedback,false);
 assert.equal(result.state.plant.beltTravel,0);assert.equal(result.state.plant.jam,false);
});
test('pneumatics preserve legacy timing and reject invalid settings atomically',async()=>{
 const send=await session();
 send(0,'PROGRAM P VAR_INPUT run:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=run; END_PROGRAM');
 const base='cylinder,1,0,0,1000,200,500,500,2,3,100,60,1,200,16';
 const legacy=send(8,base).state;
 assert.equal(legacy.plant.pressureKpa,600);
 assert.equal(legacy.plant.retractFlow,100);
 assert.throws(()=>equipment.normalized({boreMm:12,rodMm:12}));
 for(const suffix of ['600,32,32,0,100,100','1001,32,12,0,100,100','600,32,12,0,101,100']){
  assert.equal(send(8,base+','+suffix).ok,false);assert.deepEqual(send(1).state,legacy);
 }
 for(const settings of ['0,32,12,0,100,100','600,32,12,0,0,100']){
  assert.equal(send(8,base+','+settings).ok,true);
  send(4,'run=1');const p=send(9,'10').state.plant;
  assert.equal(p.stalled,true);assert.equal(p.position,0);assert.equal(p.flowLpm,0);
  send(0,'PROGRAM P VAR_INPUT run:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=run; END_PROGRAM');
 }
 assert.equal(send(8,base+',600,32,12,0,50,25').ok,true);
 send(4,'run=1');const out=send(9,'20').state.plant;
 assert.equal(out.speed,50);assert.ok(Math.abs(out.flowLpm-2.41274)<0.00001);
 send(4,'run=0');const back=send(3).state.plant;
 assert.equal(back.speed,-25);assert.ok(Math.abs(back.forceN-414.69)<0.01);
 assert.equal(back.stalled,false);
});
test('slow cylinder reports fractional speed even between display increments',async()=>{
 const send=await session();
 assert.equal(send(0,'PROGRAM P VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=TRUE; END_PROGRAM').ok,true);
 assert.equal(send(8,'cylinder,1,20,30,60000,200,500,500,2,3,15,60,1,200,16').ok,true);
 const p=send(9,'10').state.plant;
 assert.equal(p.position,0);assert.equal(p.speed,0.25);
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

const belt='conveyor,1,0,0,1000,200,500,500,0,0,100,60,1,200,16|timing,';
test('scan costs, overruns, invalid settings and watchdog hold',async()=>{
 const send=await session();send(0,equipment.lessons.sensors.source);
 const before=send(1).state;
 for(const bad of ['5,5,0,0,0,0','0,0,0,0,0,0','5,0,0,1001,0,0','1,2']){
  assert.equal(send(8,belt+bad).ok,false);assert.deepEqual(send(1).state,before);
 }
 assert.ok(send(8,belt+'5,0,2,500,2,0').ok);
 assert.equal(send(2).state.time,2);
 const first=send(3).state;
 assert.equal(first.task.elapsedUs,5500);assert.equal(first.time,6);
 assert.deepEqual(send(11,'5').state,first);
 assert.equal(send(11,'6').state.task.interval,6);
 send(5);send(8,belt+'5,0,2,500,2,5');send(4,'xEnable=1');
 const trip=send(11,'100');assert.equal(trip.error.code,'R_WATCHDOG');
 assert.equal(trip.state.time,5);assert.equal(trip.state.scan,1);
 const motor=trip.state.variables.find(v=>v.name==='xMotor');
 assert.equal(motor.value,true);assert.equal(motor.output,false);
 assert.equal(send(5).state.task.watchdogMs,5);
});
test('jitter and sensor latch replay identically across playback batches',async()=>{
 const send=await session();send(0,equipment.lessons.sensors.source);
 assert.ok(send(8,belt+'1000,5,0,0,0,0').ok);send(4,'xEnable=1');
 const start=send(3),second=send(3).state;
 assert.equal(second.task.interval,start.state.task.planned);
 const read=name=>second.variables.find(v=>v.name===name).value;
 assert.equal(read('xPhotoBlocked'),false);assert.equal(read('xPhotoPulse'),true);assert.equal(read('iPhotoCount'),1);
 const final=send(11,'10000').state;
 send(6,String(start.cursor));assert.deepEqual(send(3).state,second);
 for(let t=1000;t<=10000;t+=1000)send(11,String(t));
 assert.deepEqual(send(1).state,final);
});

test('completed scan statistics survive history eviction and restore the selected branch',async()=>{
 const send=await session();send(0,equipment.lessons.sensors.source);
 assert.ok(send(8,belt+'5,0,2,500,2,0').ok);
 const batch=send(9,'300');assert.ok(batch.history.length<300);
 const t=batch.state.task;
 assert.deepEqual([t.completed,t.overruns,t.peakUs,t.worstLateUs,t.lastOverrun],[300,300,5500,500,300]);
 const branch=send(6,'1').state;
 assert.equal(branch.task.overruns,branch.scan);
 assert.equal(send(2).state.task.completed,branch.scan);
 assert.deepEqual(send(3).state,batch.history[2]);
 assert.equal(send(5).state.task.peakUs,0);
 send(8,belt+'5,0,2,500,2,5');
 const trip=send(3).state.task;
 assert.deepEqual([trip.completed,trip.overruns,trip.lastOverrun],[0,0,0]);
});
test('scan statistics compare exact costs against each jittered deadline',async()=>{
 const send=await session();send(0,equipment.lessons.sensors.source);
 send(8,belt+'5,1,1,1000,1,0');
 const result=send(11,'200');
 const scans=result.history.filter(s=>s.phase==='refresh');
 const late=scans.filter(s=>s.task.planned===4);
 assert.ok(late.length>0&&scans.some(s=>s.task.planned===5));
 const t=result.state.task;
 assert.equal(t.overruns,late.length);assert.equal(t.lastOverrun,late.at(-1).scan);
 assert.equal(t.completed,scans.length);assert.equal(t.worstLateUs,1000);
});

test('last overrun is a frozen I/O image even beyond the trace window',async()=>{
 const send=await session();
 assert.ok(send(0,'PROGRAM P VAR_INPUT slow:BOOL; END_VAR VAR_OUTPUT q:BOOL; END_VAR q:=slow; IF slow THEN q:=TRUE; END_IF; END_PROGRAM').ok);
 assert.ok(send(8,'none,0,0,0,1000,200|timing,4,0,1,1000,1,0').ok);
 send(4,'slow=1');const first=send(3);
 // The taken branch executes assignment, branch, assignment and exit jump.
 assert.deepEqual(first.overrun,{scan:1,start:0,planned:4,elapsedUs:6000,inputUs:1000,executionUs:4000,outputUs:1000,
  io:[{name:'slow',scope:'input',value:true},{name:'q',scope:'output',value:true}]});
 send(4,'slow=0');const later=send(9,'300');
 assert.ok(later.history[0].scan>1);assert.deepEqual(later.overrun,first.overrun);
 send(4,'slow=1');assert.equal(send(3).overrun.scan,302);
 assert.deepEqual(send(6,'0').overrun,first.overrun);
 assert.equal(send(5).overrun,null);
});
