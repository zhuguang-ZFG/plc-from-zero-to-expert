'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const exercises=require('../manuscript/assets/studio/exercises.js');
const curriculum=require('../manuscript/assets/studio/curriculum.js');
const grader=require('../manuscript/assets/studio/grader.js');
const equipment=require('../manuscript/assets/studio/equipment.js');
const ladder=require('../manuscript/assets/studio/ladder.js');
const ladderLessons=require('../manuscript/assets/studio/ladder-lessons.js').list;

async function session(){
  const {instance:{exports:e}}=await WebAssembly.instantiate(fs.readFileSync(path.join(root,'manuscript/assets/studio/plc_lesson.wasm')),{});
  return(operation,payload='')=>{
    e.plc_input_clear();
    for(const byte of new TextEncoder().encode(payload))e.plc_input_byte(byte);
    e.plc_dispatch(operation);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.plc_result_ptr(),e.plc_result_len())));
  };
}

test('curriculum maps every unit to an observation lesson or graded exercise across three levels',()=>{
  assert.deepEqual(curriculum.levels.map(level=>level.title),['入门','进阶','精通']);
  const lessonKeys=new Set(['start','count','interlock','cylinder',...Object.keys(equipment.lessons)]);
  assert.ok(curriculum.units.length>=15);
  for(const unit of curriculum.units){
    if(unit.kind==='lab') assert.equal(unit.lesson,'lab-motion');
    else assert.ok(lessonKeys.has(unit.lesson)||Object.hasOwn(exercises.lessons,unit.lesson),unit.id);
    assert.equal(curriculum.unitForLesson(unit.lesson).id,unit.id);
    assert.ok(curriculum.levels.some(level=>level.id===unit.level),unit.id);
  }
  assert.equal(curriculum.exerciseCount,exercises.list.length);
  for(const exercise of exercises.list){
    const unit=curriculum.unitForLesson(exercise.lessonId);
    assert.ok(unit&&unit.kind==='exercise',exercise.id);
    assert.equal(unit.level,exercise.level);
    assert.ok(exercise.tests.length>=3,exercise.id);
    assert.ok(Array.isArray(exercise.objectives)&&exercise.objectives.length,exercise.id);
    assert.notEqual(exercise.starter,exercise.solution);
    assert.ok(equipment.normalized(exercise.settings),exercise.id);
  }
});

test('progression helpers count levels, order units and wrap past the current unit',()=>{
  const done=new Set(['lesson-start','ex-basic-logic']);
  const summary=curriculum.summarize(done);
  assert.equal(summary.total,curriculum.units.length);
  assert.equal(summary.done,2);
  assert.equal(summary.levels.find(level=>level.id==='beginner').done,2);
  assert.equal(summary.levels.find(level=>level.id==='mastery').done,0);
  assert.equal(curriculum.nextUnit(done,'ex-basic-logic').id,'ex-start-hold');
  assert.equal(curriculum.nextUnit(done,'lesson-start').id,'ex-start-hold');
  assert.equal(curriculum.nextUnit(done,'ex-sorting').id,'lab-motion');
  assert.equal(curriculum.nextUnit(done,'lab-motion').id,'ex-start-hold');
  assert.equal(curriculum.nextUnit([],undefined).id,curriculum.units[0].id);
  assert.equal(curriculum.nextUnit(new Set(curriculum.units.map(unit=>unit.id)),'lesson-start'),null);
  assert.equal(curriculum.unitForLesson('missing-lesson'),null);
});

test('every exercise solution passes all scenarios and every starter fails at least one',async()=>{
  for(const exercise of exercises.list){
    const send=await session();
    const solved=await grader.grade(exercise,exercise.solution,send);
    assert.equal(solved.compileError,null,exercise.id+' solution compile');
    assert.equal(solved.ok,true,exercise.id+' solution failed: '+JSON.stringify(solved.cases.filter(entry=>!entry.ok)));
    const starter=await grader.grade(exercise,exercise.starter,await session());
    assert.equal(starter.compileError,null,exercise.id+' starter should compile');
    assert.equal(starter.ok,false,exercise.id+' starter unexpectedly passed every scenario');
  }
});

test('fault predictions match kernel outputs and repaired diagrams pass the full exercise',async()=>{
  const {repairs}=require('../manuscript/assets/studio/ladder-lessons.js');
  const cases=[
    ['basic-logic','xC=1',1,'xLamp',n=>{n.branches[1][1].nc=true;}],
    ['timer-edge','xEnable=1',2,'xTimed',n=>{n.pt=30;}],
    ['ctu','xPulse=1\nxReset=1',1,'iCount',n=>{n.branches[0].pop();},'xReset=0'],
    ['interlock','xPermit=1\nxForwardStart=1\nxReverseStart=1',1,'xForward',n=>{n.branches[0][3].nc=true;}],
    ['sequence-scan','xStart=1\nxArrived=1',1,'xProcess',n=>{n.branches[1][1].name='xWasFeed';},null,2]
  ];
  assert.deepEqual(cases.map(([id])=>id).sort(),Object.keys(repairs).sort());
  for(const [id,inputs,scans,output,fix,followup,network=0] of cases){
    const task=repairs[id],exercise=exercises.byId[id],send=await session();
    const doc=structuredClone(task.document),source=ladder.generate(doc).source;
    assert.equal(send(0,source).ok,true,id);
    assert.equal(send(4,inputs).ok,true,id);
    let state=send(9,String(scans)).state;
    if(followup){
      assert.equal(state.variables.find(v=>v.name===output).output,0);
      assert.equal(send(4,followup).ok,true);
      state=send(9,'1').state;
    }
    assert.equal(Number(state.variables.find(v=>v.name===output).output),task.prediction,id);
    const faulty=await grader.grade(exercise,source,send);
    assert.ok(faulty.cases.some(c=>c.checks.some(check=>!check.ok)),id);
    if(id==='ctu')assert.match(faulty.cases[4].checks.find(check=>!check.ok).text,/第 1 拍首次不符.*第 2 次扫描/);
    if(id==='sequence-scan'){
      assert.equal(state.variables.find(v=>v.name==='xFeed').output,false);
      assert.equal(state.variables.find(v=>v.name==='xWasFeed').value,false);
      const write=ladder.evidenceFor(doc.networks[2],ladder.generate(doc).networks.N3,state);
      assert.equal(write.branches[1].contacts[1].raw,true,'N3 读到 N2 刚写入的送料位');
      assert.match(faulty.cases[0].checks.find(check=>!check.ok).text,/第 1 拍首次不符/);
      assert.ok(faulty.cases.slice(1).every(c=>c.ok));
    }
    fix(doc.networks[network]);
    const result=await grader.grade(exercise,ladder.generate(doc).source,send);
    assert.equal(result.ok,true,JSON.stringify(result.cases.filter(c=>!c.ok)));
  }
});

test('a transient timer output fails even when the last scan is correct',async()=>{
  const exercise=exercises.byId['timer-edge'];
  const source=exercise.solution.replace('xTimed := delay.Q;',
    'xTimed := delay.Q OR (delay.ET = T#10ms);');
  const result=await grader.grade(exercise,source,await session());
  assert.equal(result.compileError,null);
  assert.equal(result.ok,false);
  const failures=result.cases[0].checks.filter(check=>!check.ok);
  assert.equal(failures.length,1);
  assert.match(failures[0].text,/第 2 拍首次不符.*实际为 true.*第 2 次扫描/);
});

test('textbook FB_QualifiedBatch satisfies the counting exercise behavior',async()=>{
  const source=fs.readFileSync(path.join(root,'manuscript/assets/examples/ladder/FB_QualifiedBatch.st'),'utf8');
  const result=await grader.grade(exercises.byId['qualified-count'],source,await session());
  assert.equal(result.compileError,null);
  assert.equal(result.ok,true,JSON.stringify(result.cases.filter(entry=>!entry.ok)));
});

test('grader reports compile errors, missing variables and observable mismatches',async()=>{
  const exercise=exercises.byId['basic-logic'];
  const broken=await grader.grade(exercise,'PROGRAM Broken q := TRUE; END_PROGRAM',await session());
  assert.equal(broken.ok,false);
  assert.equal(broken.compileError.code,'E_NAME');
  assert.equal(broken.cases.length,0);

  const incompleteSource=exercise.solution.replace('  xD : BOOL;\n','').replace('xLamp := (xA AND xB) OR (xC AND NOT xD);','xLamp := xA;');
  const incomplete=await grader.grade(exercise,incompleteSource,await session());
  assert.equal(incomplete.compileError,null);
  assert.equal(incomplete.ok,false);
  assert.ok(incomplete.cases.every(entry=>entry.error?.includes('设置输入失败')));

  const wrongSource=exercise.solution.replace('xLamp := (xA AND xB) OR (xC AND NOT xD);','xLamp := xA OR xB;');
  const wrong=await grader.grade(exercise,wrongSource,await session());
  assert.equal(wrong.ok,false);
  const mismatch=wrong.cases.flatMap(entry=>entry.checks).find(check=>!check.ok);
  assert.ok(mismatch&&mismatch.text.includes('实际')&&mismatch.text.includes('ms'));
  assert.ok(wrong.cases.filter(entry=>!entry.ok).length>=2);

  const send=await session();
  const wrongServo=await grader.grade(exercises.byId['servo'],exercises.byId['servo'].starter,send);
  const failed=wrongServo.cases.flatMap(entry=>entry.checks).find(check=>!check.ok);
  assert.ok(failed&&failed.text.includes('实际')&&failed.text.includes('ms'));
});

test('ladder examples cover CTU, TOF, TP, SET and RESET and all compile',async()=>{
  assert.equal(ladderLessons.length,24);
  for(const example of ladderLessons){
    const generated=ladder.generate(example.document);
    const send=await session();
    const result=send(0,generated.source);
    assert.equal(result.ok,true,example.id+' compile: '+JSON.stringify(result.error));
  }
});

test('ladder CTU, TOF, TP, SET and RESET map to kernel timing and read evidence',async()=>{
  const document={version:1,networks:[
    {id:'N1',kind:'SET',output:'xLamp',branches:[[{name:'xSet',nc:false}]]},
    {id:'N2',kind:'RESET',output:'xLamp',branches:[[{name:'xReset',nc:false}]]},
    {id:'N3',kind:'CTU',output:'xDone',instance:'counter',pv:3,reset:'xClear',count:'iCount',branches:[[{name:'xPulseIn',nc:false}]]},
    {id:'N4',kind:'TOF',output:'xOff',instance:'offDelay',pt:30,branches:[[{name:'xEnable',nc:false}]]},
    {id:'N5',kind:'TP',output:'xPulseOut',instance:'pulse',pt:40,branches:[[{name:'xTrigger',nc:false}]]}
  ]};
  const generated=ladder.generate(document);
  const send=await session();
  assert.equal(send(0,generated.source).ok,true);
  const read=(state,name,column='value')=>state.variables.find(variable=>variable.name===name)[column];
  send(4,'xSet=1\nxReset=0\nxClear=0\nxPulseIn=0');
  let state=send(3).state;
  assert.equal(read(state,'xLamp','output'),true);
  send(4,'xSet=0');state=send(3).state;
  assert.equal(read(state,'xLamp','output'),true);
  send(4,'xSet=1\nxReset=1');state=send(3).state;
  assert.equal(read(state,'xLamp','output'),false,'RESET 网络在后，具有优先级');
  send(4,'xSet=0\nxReset=0\nxPulseIn=1');state=send(3).state;
  assert.equal(read(state,'iCount'),1);
  const evidence=ladder.evidenceFor(document.networks[2],generated.networks.N3,state);
  assert.equal(evidence.status,'done');
  assert.ok(evidence.pins.some(pin=>pin.name==='counter.CV'&&pin.before===0&&pin.after===1));
  assert.ok(ladder.explainFor(document.networks[2],evidence).steps.some(step=>step.includes('CV = 0 → 1')));
  state=send(3).state;
  assert.equal(read(state,'iCount'),1,'保持 CU=1 不应重复计数');
  send(4,'xClear=1');state=send(3).state;
  assert.equal(read(state,'iCount'),0);
  send(4,'xClear=0\nxEnable=1');state=send(3).state;
  assert.equal(read(state,'xOff','output'),true);
  send(4,'xEnable=0');send(3);send(3);state=send(3).state;
  assert.equal(read(state,'xOff','output'),true,'TOF 20 ms 内保持输出');
  state=send(3).state;
  assert.equal(read(state,'xOff','output'),false,'TOF 30 ms 后关断');
  send(4,'xTrigger=0');send(3);
  send(4,'xTrigger=1');state=send(3).state;
  assert.equal(read(state,'xPulseOut','output'),true);
  send(4,'xTrigger=0');send(3);
  send(4,'xTrigger=1');send(3);
  send(4,'xTrigger=0');state=send(3).state;
  assert.equal(read(state,'xPulseOut','output'),true,'TP 30 ms 仍为 1');
  state=send(3).state;
  assert.equal(read(state,'xPulseOut','output'),false,'TP 40 ms 结束且未被中途上升沿延长');
});

test('grading resets kernel state between scenarios and keeps faults isolated',async()=>{
  const exercise=exercises.byId['cylinder'];
  const source=exercise.solution;
  const send=await session();
  const first=await grader.grade(exercise,source,send);
  assert.equal(first.ok,true);
  const second=await grader.grade(exercise,source,send);
  assert.equal(second.ok,true);
  assert.equal(second.cases.every(entry=>entry.ok),true);
  const jammed=await grader.grade({...exercise,tests:[{name:'fault reset',steps:[
    {set:{xStart:1},faults:{jam:true},scans:320,expect:[{var:'xFault',scope:'output',eq:true}]},
    {faults:{jam:false},set:{xStart:0},scans:2,expect:[{plant:'jam',eq:false},{var:'xFault',scope:'output',eq:true,label:'清除卡住但未复位时故障保持'}]}
  ]}]},source,send);
  assert.equal(jammed.ok,true,JSON.stringify(jammed.cases));
});

test('grading rejects scenarios with missing assertions, operators or observable fields',async()=>{
  const exercise=exercises.byId['basic-logic'];
  const send=await session();
  for(const steps of [
    [{scans:1}],
    [{scans:1,expect:[{var:'xLamp'}]}],
    [{scans:1,expect:[{var:'xLamp',scope:'outpt',ne:true}]}],
    [{scans:1,expect:[{var:'xLamp',scope:'external',ne:true}]}],
    [{scans:1,expect:[{var:'xLamp',gte:0}]}],
    [{scans:1,expect:[{var:'xLamp',truthy:'false'}]}],
    [{scans:1,expect:[{var:'xLamp',eq:false,ne:false}]}],
    [{scans:1,expect:[{var:'xLamp',noFault:true}]}],
    [{everyScan:true,expect:[{var:'xLamp',eq:false}]}],
    [{scans:-1,expect:[{var:'xLamp',eq:false}]}],
    [{scans:1,expect:[{plant:'constructor',truthy:true}]}],
    [{scans:1,expect:[{plant:'',truthy:true}]}]
  ]){
    const result=await grader.grade({...exercise,tests:[{name:'invalid scenario',steps}]},exercise.solution,send);
    assert.equal(result.ok,false,JSON.stringify(steps));
  }
});

test('a fault check requires a snapshot that explicitly reports the fault field',()=>{
  assert.equal(grader.evaluate({time:0,scan:0},{noFault:true}).ok,false);
  assert.equal(grader.evaluate({fault:null},{noFault:true}).ok,true);
  assert.equal(grader.evaluate({fault:{code:'E_TEST',message:'fault'}},{noFault:true}).ok,false);
});

test('grading stops when a simulator command claims success without a snapshot',async()=>{
  const exercise=exercises.byId['basic-logic'];
  for(const operation of [5,4,7,9]){
    const send=await session();
    const fixture={...exercise,tests:[{name:'missing snapshot',steps:[
      {set:{xA:1},faults:{jam:false},scans:1,expect:[{var:'xLamp',eq:false}]}
    ]}]};
    const result=await grader.grade(fixture,exercise.solution,(code,payload)=>code===operation?{ok:true,state:{}}:send(code,payload));
    assert.equal(result.ok,false,String(operation));
    assert.match(result.cases[0].error,/模拟快照/);
  }
});
