const test = require('node:test');
const assert = require('node:assert/strict');
const {planLine,planPath,parsePath} = require('../manuscript/assets/studio/interpolation.js');
const {createPathMotion,newServoPair,advanceServos} = require('../manuscript/assets/studio/path-motion.js');
const {readFileSync} = require('node:fs');
const wasm = new WebAssembly.Module(readFileSync(require.resolve('../manuscript/assets/studio/plc_lesson.wasm')));
const sourceST = readFileSync(require.resolve('../manuscript/assets/examples/PathMotion.st'),'utf8');
const practiceST = readFileSync(require.resolve('../manuscript/assets/examples/PathMotionPractice.st'),'utf8');
const {gradeMotion} = require('../manuscript/assets/studio/motion-grade.js');
const progress = require('../manuscript/assets/studio/motion-progress.js');
const {revise} = require('../manuscript/assets/studio/library.js');

test('named project revisions are bounded, flat and reversible',()=>{
  let list=[{name:'A',at:'old',data:{source:'0'}}];
  list=revise(list,'B',{source:'other'});
  for (let i=1;i<=12;i++) list=revise(list,'A',{source:String(i)});
  const history=list[0].history;
  assert.equal(history.length,10);
  assert.equal(history.at(-1).data.source,'2');
  assert.ok(history.every(v=>!v.history));
  const restored=revise(list,'A',history[3].data);
  assert.equal(restored[0].data.source,'8');
  assert.equal(restored[0].history[0].data.source,'12');
  assert.equal(restored[1].data.source,'other');
});

test('trend migrates only known scores and retains the latest 20 full attempts',()=>{
  const legacy={score:80,last:{at:'old'},attempts:4,best:90};
  assert.deepEqual(progress.trend(legacy),[{score:80,at:'old'}]);
  const report={draft:'练习稿',mode:'full',checks:Array.from({length:10},()=>({pass:true}))};
  let state=legacy;
  for(let i=1;i<=24;i++) state=progress.record(state,{...report,at:String(i)});
  assert.equal(state.trend.length,20);
  assert.deepEqual(state.trend[0],{at:'5',score:100});
  assert.equal(state.attempts,28);
  assert.equal(progress.record(state,{...report,mode:'retry'}),state);
  assert.equal(progress.record(state,{...report,draft:'示例稿'}),state);
});

test('only full practice scores update attempts and the personal best',()=>{
  const checks = Array.from({length:10},(_,i)=>({name:String(i),pass:true}));
  const report = {checks,mode:'full',draft:'练习稿',source:sourceST};
  assert.equal(progress.record(null,{...report,draft:'示例稿'}),null);
  const perfect = progress.record(null,report);
  assert.equal(perfect.best,100);
  assert.equal(progress.record(perfect,{...report,mode:'retry'}),perfect);
  assert.equal(progress.record(perfect,{...report,checks:checks.slice(1)}),perfect);
  const revised = progress.record(perfect,{...report,checks:checks.map((c,i)=>({...c,pass:i!==0}))});
  assert.equal(revised.score,90);
  assert.equal(revised.best,100);
  assert.equal(revised.attempts,2);
});

test('best report survives lower full scores without inventing legacy source',()=>{
  const full = (score,source)=>({mode:'full',draft:'练习稿',score,source,
    checks:Array.from({length:10},(_,i)=>({name:String(i),pass:i*10<score}))});
  const first = progress.record(null,full(90,'original'));
  const lower = progress.record(first,full(70,'revised'));
  const again = progress.record(JSON.parse(JSON.stringify(lower)),full(80,'another'));
  assert.equal(progress.bestReport(again).source,'original');
  assert.equal(again.last.source,'another');
  assert.equal(progress.bestReport({...again,bestReport:undefined}),null);
  assert.equal(progress.bestReport(progress.record(again,full(90,'tie'))).source,'tie');
  assert.equal(progress.bestReport(progress.record(again,full(100,'perfect'))).source,'perfect');
});

test('retry runs exactly the selected cases against the edited source',()=>{
  const selected = ['中止锁存','到位超时'];
  const retry = gradeMotion(wasm,sourceST,selected);
  assert.deepEqual(retry.map(c=>c.name),selected);
  assert.ok(retry.every(c=>c.pass && c.path));
  assert.equal(gradeMotion(wasm,practiceST,selected)[0].pass,false);
});

test('motion assessment grades the published ST in ten isolated scenarios',()=>{
  const checks = gradeMotion(wasm,sourceST);
  assert.equal(new Set(checks.map(c=>c.name)).size,10);
  assert.ok(checks.every(c=>c.pass && c.count>0 && c.detail));
  const failed = gradeMotion(wasm,practiceST);
  assert.equal(failed.length,10);
  assert.ok(failed.every(c=>!c.pass && c.count>0 && c.detail));
  assert.match(failed.find(c=>c.name==='卡轴跟随误差').detail,/X 轴跟随误差/);
  assert.throws(()=>gradeMotion(wasm,'PROGRAM Bad'));
});

test('partial credit is based on behavior, independent of formatting and comments',()=>{
  const broken = sourceST.replace('Aborted := TRUE;', 'Aborted := FALSE; // Aborted := TRUE;');
  const checks = gradeMotion(wasm,broken);
  assert.deepEqual(checks.filter(c=>!c.pass).map(c=>c.name),['中止锁存']);
  const repaired = practiceST.replace('IF AxisFault AND Reset THEN','IF AxisFault THEN');
  const improved = gradeMotion(wasm,repaired);
  assert.ok(improved.some(c=>c.pass) && improved.some(c=>!c.pass));
});

const run = (source,stop=false) => planPath(parsePath(source),50,100,10,stop);
const training = (path='L 60 80') => createPathMotion(wasm,sourceST,run(path),10,true);
function homePair(scan) {
  let s = scan({home:true});
  for (let i=0;s.homing && i<500;i++) s=scan();
  assert.equal(s.homed,true);
  assert.equal(s.busy,false);
}

test('homing stops axes independently and consumes a held start',()=>{
  const scan = training();
  assert.equal(scan({start:true}).busy,false);
  for (let i=1;i<=30;i++) {
    const s=scan({home:i===1,start:i>=30});
    assert.equal(s.feedback.x===0,i>=20);
    assert.equal(s.feedback.y===0,i===30);
    assert.equal(s.homed,i===30);
    assert.equal(s.busy,false);
  }
  assert.equal(scan({start:true}).busy,false);
  scan();
  assert.equal(scan({start:true}).busy,true);
});

test('training checks both signs, inclusive boundaries and interior arc extrema',()=>{
  for (const path of ['L 90 -90','L -90 90','CW 0 0 45 0']) {
    const scan=training(path);
    homePair(scan);
    assert.equal(scan({start:true}).busy,true);
  }
  for (const path of ['L 91 0','L 0 -91','CCW 0 0 50 0','CW 0 0 -50 0']) {
    const scan=training(path);
    homePair(scan);
    const trip=scan({start:true});
    assert.match(trip.feedback.fault,/软限位/);
    assert.equal(trip.tick,0);
    assert.equal(trip.error,true);
  }
});

test('emergency and hard inputs freeze position, reject reset, require rehoming',()=>{
  for (const input of [{estop:true},...['X+','X−','Y+','Y−'].map(limit=>({limit}))]) {
    const scan=training();
    homePair(scan);
    scan({start:true});
    for (let i=0;i<50;i++) scan();
    const before=scan();
    const trip=scan({...input,reset:true,start:true});
    assert.equal(trip.tick,before.tick);
    assert.equal(trip.error,true);
    assert.equal(trip.feedback.x,before.feedback.x);
    assert.equal(trip.feedback.y,before.feedback.y);
    assert.equal(scan().error,true);
    const reset=scan({reset:true,start:true});
    assert.equal(reset.feedback.x,before.feedback.x);
    assert.equal(reset.homed,false);
    assert.equal(scan({start:true}).busy,false);
    homePair(scan);
    assert.equal(scan({start:true}).busy,true);
  }
});

test('interrupted homing requires explicit recovery and counts stalls per axis',()=>{
  const scan=training();
  scan({home:true});
  const stop=scan({estop:true,limit:'X+'});
  assert.equal(stop.feedback.fault,'模拟急停');
  assert.equal(stop.homing,false);
  scan({reset:true});
  scan({home:true,jam:'X'});
  for (let i=1;i<20;i++) assert.equal(scan({jam:'Y'}).homing,true);
  assert.match(scan({jam:'Y'}).feedback.fault,/Y 轴回零停滞/);
  scan({reset:true});
  homePair(scan);
});
test('servo speed clamp, strict trip threshold and consecutive samples', () => {
  let f = advanceServos(newServoPair(),{x:10,y:-10},false);
  assert.equal(f.x,0.8);
  assert.equal(f.y,-0.8);
  f = newServoPair();
  for (const x of [3,3,2,3,3]) f = advanceServos(f,{x,y:0},false,'X');
  assert.equal(f.fault,'');
  assert.equal(f.overX,2);
  assert.match(advanceServos(f,{x:3,y:0},false,'X').fault,/X 轴/);
  assert.equal(advanceServos(newServoPair(),{x:0.02,y:0},true,'X').stable,1);
});

test('published ST samples settled feedback one scan after three stable readings', () => {
  const scan = createPathMotion(wasm,sourceST,run('L 60 80'),10);
  scan({start:true});
  for (let i=1;i<250;i++) scan();
  const last = scan();
  assert.equal(last.done,true);
  assert.equal(last.verified,false);
  assert.ok(Math.abs(last.feedback.dy-0.03502)<0.00001);
  for (const stable of [0,1,2,3]) {
    const s = scan();
    assert.equal(s.feedback.stable,stable);
    assert.equal(s.verified,false);
    assert.equal(s.tick,250);
  }
  assert.equal(scan().verified,true);
});

for (const [jam,tick] of [['X',28],['Y',25]]) test(jam+' jam latches until cleared and reset',()=>{
  const scan = createPathMotion(wasm,sourceST,run('L 60 80'),10);
  scan({start:true});
  for (let i=1;i<tick;i++) assert.equal(scan({jam}).feedback.fault,'');
  const trip = scan({jam});
  assert.equal(trip.feedback.fault,jam+' 轴跟随误差超限');
  assert.equal(trip.error,false);
  const halted = scan({jam,reset:true});
  assert.equal(halted.error,true);
  assert.equal(halted.tick,tick);
  assert.deepEqual(scan({start:true}),halted);
  const reset = scan({reset:true,start:true});
  assert.deepEqual(reset.feedback,newServoPair());
  assert.equal(reset.busy,false);
  assert.equal(scan({start:true}).busy,false);
  scan();
  assert.equal(scan({start:true}).busy,true);
});

test('small jam below following threshold times out on the 100th settling scan',()=>{
  const plan = run('L 1 0');
  const scan = createPathMotion(wasm,sourceST,plan,10);
  scan({start:true});
  for (let i=1;i<plan.ticks+99;i++) assert.equal(scan({jam:'X'}).feedback.fault,'');
  const trip = scan({jam:'X'});
  assert.equal(trip.feedback.waiting,100);
  assert.equal(trip.feedback.fault,'双轴到位超时');
  const next = scan();
  assert.equal(next.error,true);
  assert.equal(next.done,false);
  assert.equal(next.verified,false);
});
test('published ST drives the full line-arc-line path and latches Done', () => {
  const plan = run('L 40 0\nCCW 60 20 40 20\nL 60 60');
  const scan = createPathMotion(wasm,sourceST,plan,10);
  assert.equal(scan({reset:true}).tick,0);
  assert.equal(scan({start:true}).busy,true);
  assert.equal(plan.ticks,273);
  for (let i=1;i<=plan.ticks;i++) {
    const s = scan({start:i===40});
    assert.deepEqual(s.point,plan.sample(i));
    assert.equal(s.done,i===plan.ticks);
    assert.equal(s.busy,!s.done);
  }
  assert.equal(scan({start:true}).done,true);
});

test('abort freezes tick and reset consumes held start', () => {
  const scan = createPathMotion(wasm,sourceST,run('L 40 0'),10);
  scan({start:true});
  scan();
  const halted = scan({abort:true,start:true});
  assert.equal(halted.tick,1);
  assert.equal(halted.aborted,true);
  scan();
  assert.deepEqual(scan({start:true}),halted);
  assert.equal(scan({reset:true,abort:true,start:true}).tick,0);
  assert.equal(scan({start:true}).busy,false);
  scan();
  assert.equal(scan({start:true}).busy,true);
});

test('ST mode rejects incompatible timing, invalid source and false completion', () => {
  const plan = run('L 40 0');
  assert.throws(()=>createPathMotion(wasm,sourceST,plan,5),/10 ms/);
  assert.throws(()=>createPathMotion(wasm,sourceST,{ticks:32768},10),/32767/);
  assert.throws(()=>createPathMotion(wasm,'PROGRAM bad',plan,10));
  const scan = createPathMotion(wasm,sourceST.replace('xDone := Move.Done','xDone := TRUE'),plan,10);
  assert.throws(()=>scan(),/提前报告到位/);
});
test('directed arcs and full circles preserve radius and tangential velocity', () => {
  for (const [cmd,quarters,sign] of [['CCW 20 20',1,1],['CW 20 20',3,-1],
    ['CW 0 0',4,-1],['CCW 0 0',4,1]]) {
    const p = run(cmd+' 0 20');
    assert.ok(Math.abs(p.length-quarters*10*Math.PI)<1e-9);
    assert.equal(Math.sign(p.sample(1).vx),sign);
    for (let i=0;i<=p.ticks;i++) {
      const s = p.sample(i);
      assert.ok(Math.abs(Math.hypot(s.x,s.y-20)-20)<1e-9);
      assert.ok(Math.abs(s.x*s.vx+(s.y-20)*s.vy)<1e-9);
      assert.ok(Math.abs(Math.hypot(s.vx,s.vy)-s.speed)<1e-9);
    }
  }
});

test('tangent joins keep feed, exact stops add two ramps per join', () => {
  const source = 'L 40 0\nCCW 60 20 40 20\nL 60 60';
  const p = run(source), stopped = run(source,true);
  assert.equal(p.groups.length,1);
  assert.equal(stopped.groups.length,3);
  assert.ok(Math.abs(stopped.duration-p.duration-1)<1e-9);
  assert.equal(p.sample(105).vx,50);
  assert.equal(p.sample(105).index,1);
  assert.equal(p.sample(168).vy,50);
  assert.equal(stopped.sample(130).speed,0);
  assert.equal(stopped.sample(130).x,40);
  assert.equal(p.sample(p.ticks).y,60);
});

test('corners and reversals require a stop', () => {
  for (const end of ['40 40','0 0']) {
    const p = run('L 40 0\nL '+end);
    assert.equal(p.groups.length,2);
    assert.equal(p.sample(130).speed,0);
    assert.equal(p.sample(130).x,40);
    assert.ok(p.sample(131).speed>0);
  }
});

test('invalid segments are rejected before sampling', () => {
  for (const source of ['','G 1 0','CW 10 20 0 20','CCW 0 0 0 0','L 0 0',
    'L 1 NaN','L 10001 0','CW 0 0 1 0\n'.repeat(33)]) assert.throws(()=>run(source),RangeError);
});

test('trapezoid ramp boundaries and midpoint', () => {
  const p = planLine(60,80,50,100,10);
  assert.equal(p.ticks,250);
  assert.equal(p.sample(50).x,7.5);
  assert.deepEqual(p.sample(125),{ms:1250,x:30,y:40,vx:30,vy:40,speed:50,phase:'匀速'});
  assert.equal(p.sample(200).phase,'减速');
  assert.equal(p.sample(200).y,70);
});

test('short reverse move stops at first sample after arrival', () => {
  const p = planLine(-6,8,50,100,10);
  assert.equal(p.cruise,0);
  assert.equal(p.ticks,64);
  assert.ok(p.sample(63).vx < 0);
  assert.deepEqual(p.sample(64),{ms:640,x:-6,y:8,vx:0,vy:0,speed:0,phase:'到位'});
});

test('all quadrants, stationary axes and triangular boundary', () => {
  for (const [x,y] of [[0,-25],[25,0],[-60,-80],[60,-80],[-60,80]]) {
    const p = planLine(x,y,50,100,7);
    if (p.length === 25) assert.equal(p.cruise,0);
    let previous = 0;
    for (let i=0; i<=p.ticks; i++) {
      const s = p.sample(i);
      assert.ok(Math.abs(s.x*y-s.y*x)<1e-9);
      assert.ok(Math.abs(Math.hypot(s.vx,s.vy)-s.speed)<1e-9);
      assert.ok(s.speed<=50 && Math.abs(s.speed-previous)<=0.7+1e-9);
      previous = s.speed;
    }
  }
});

test('reject invalid inputs and out-of-range samples', () => {
  for (const args of [[0,0,1,1,1],[1,1,0,1,1],[1,1,1,NaN,1],[1,1,1,1,0]]) {
    assert.throws(()=>planLine(...args),RangeError);
  }
  const p = planLine(0,0.01,100,10000,1000);
  assert.equal(p.ticks,1);
  assert.throws(()=>p.sample(2),RangeError);
});
