'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const ladder = require('../manuscript/assets/studio/ladder.js');
const examples = require('../manuscript/assets/studio/ladder-lessons.js').list;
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
  const manifest=path.join(root,'plc/Cargo.toml');
  execFileSync(cargo,['build','--manifest-path',manifest,'--offline','--bin','plc-lesson']);
  const meta=JSON.parse(execFileSync(cargo,['metadata','--manifest-path',manifest,'--no-deps','--format-version','1'],{encoding:'utf8'}));
  const binary=path.join(meta.target_directory,'debug',process.platform==='win32'?'plc-lesson.exe':'plc-lesson');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'plc-parity-'));
  try{
    const scenario=path.join(dir,'scenario.csv');fs.writeFileSync(scenario,'time_ms,xPhotoBlocked,xEnable,xResetEvent\n'+levels.map((v,i)=>[i*10,v,1,0].join(',')).join('\n'));
    const native=execFileSync(binary,['trace',path.join(root,'manuscript/assets/examples/ladder/FB_QualifiedBatch.st'),scenario],{encoding:'utf8'}).trim().split('\n').map(JSON.parse);
    assert.deepEqual(states,native);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
const exampleScenarios={
  weight:[['xWeigh=1\niRaw=97',false],['iRaw=98',true],['xWeigh=0\niRaw=105',false]],
  series:[['xA=0\nxB=0',false],['xA=1',false],['xA=0\nxB=1',false],['xA=1',true]],
  parallel:[['xA=0\nxB=0',false],['xA=1',true],['xA=0\nxB=1',true],['xB=0',false]],
  nc:[['xStart=0\nxStop=0',false],['xStart=1',true],['xStop=1',false],['xStart=0',false]],
  hold:[['xPermit=1\nxStart=1',true],['xStart=0',true],['xPermit=0\nxStart=1',false],['xPermit=1\nxStart=0',false]],
  ton:[['xEnable=1',false],['',false],['',true],['xEnable=0',false]],
  edge:[['xSignal=1',true],['',false],['xSignal=0',false],['xSignal=1',true]],
  tof:[['xEnable=1',true],['',true],['xEnable=0',true],['',true],['',true],['',false]],
  tp:[['xSignal=1',true],['',true],['xSignal=0',true],['',true],['',false]],
  ctu:[['xPulse=1',false],['xPulse=0',false],['xPulse=1',false],['xPulse=0',false],['xPulse=1',true]],
  setreset:[['xSet=1\nxReset=0',true],['xSet=0',true],['xReset=1',false],['xSet=1\nxReset=1',false],['xReset=0\nxSet=0',false],['xSet=1',true]]
};
const practice=require('../manuscript/assets/studio/ladder-practice.js');
for(const id of ['hold','ton','ctu'])test('temporary repair preserves '+id+' runtime and history',async()=>{
  const send=await session(),baseline=await session();
  const example=examples.find(example=>example.id===id);
  const source=ladder.generate(example.document).source;
  const input={hold:'xPermit=1\nxStart=1',ton:'xEnable=1',ctu:'xPulse=1'}[id];
  for(const [operation,payload] of [[0,source],[4,input],[3,''],[2,''],[6,'2']]){
    assert.deepEqual(send(operation,payload),baseline(operation,payload));
  }
  const before=baseline(1);
  assert.equal(send(22).ok,true);
  assert.equal(send(0,ladder.generate(examples.find(example=>example.id==='series').document).source).ok,true);
  assert.equal(send(9,'12').ok,true);
  assert.equal(send(22).ok,false);
  assert.equal(send(0,'invalid').ok,false);
  assert.deepEqual(send(23),before);
  assert.deepEqual(send(2),baseline(2));
  assert.deepEqual(send(3),baseline(3));
  assert.equal(send(22).ok,true);
  assert.equal(send(0,source).ok,true);
  const repair=send(1);
  assert.deepEqual(send(24),repair);
  assert.equal(send(23).ok,false);
  assert.deepEqual(send(1),repair);
});
test('the practice menu covers each lesson exactly once',()=>{
  const ids=examples.map(e=>e.id).sort();
  assert.deepEqual(practice.groups.flatMap(group=>group.slice(1)).sort(),ids);
  assert.deepEqual(Object.keys(practice.tasks).sort(),ids);
});
for(const example of examples)test('guided scans: '+example.id,async()=>{
  const send=await session(),generated=ladder.generate(example.document);
  assert.equal(send(0,generated.source).ok,true);
  for(const step of practice.tasks[example.id]){
    const inputs=Object.entries(step[1]).map(([key,value])=>key+'='+value);
    assert.equal(send(4,inputs.join(String.fromCharCode(10))).ok,true);
    let state=send(3).state;
    if(example.id==='ctu'&&step[2].iCount===3){
      for(let i=0;i<2;i++){send(4,'xPulse=0');send(3);send(4,'xPulse=1');state=send(3).state;}
    }
    if(['ton','tof','tp','timeout'].includes(example.id)){
      for(let i=0;i<5&&!practice.matches(step,state);i++)state=send(3).state;
    }
    assert.ok(practice.matches(step,state),step[0]);
    assert.ok(!practice.matches(step,{...state,phase:'executed'}));
    assert.ok(!practice.matches(step,{...state,variables:state.variables.map(v=>({...v,output:null}))}));
  }
});
for(const example of examples.filter(e=>exampleScenarios[e.id]))test('learning example '+example.id+' matches its promised scan behavior',async()=>{
  const send=await session(),generated=ladder.generate(example.document);
  assert.equal(send(0,generated.source).ok,true);
  for(const [input,expected] of exampleScenarios[example.id]){
    if(input)assert.equal(send(4,input).ok,true);
    const result=send(3);assert.equal(result.ok,true);
    const output=result.state.variables.find(v=>v.name===example.document.networks.at(-1).output);
    assert.equal(output.value,expected,example.id+' program value');
    assert.equal(output.output,expected,example.id+' refreshed terminal');
    const last=example.document.networks.at(-1);
    const evidence=ladder.evidenceFor(last,generated.networks[last.id],result.state);
    assert.equal(evidence.status,'done');assert.equal(evidence.output.after,expected);
  }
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

test('integer blocks execute through WASM and report pre-write operands',async()=>{
  const send=await session();
  for(const [kind,expected] of Object.entries({ADD:-4,SUB:-10,MUL:-21,DIV:-2,EQ:false,NE:true,GT:false,GE:false,LT:true,LE:true})){
    const network={id:'N1',kind,left:'iA',right:'iB',output:'outValue',branches:[[{name:'xRun',nc:false}]]};
    const g=ladder.generate({version:1,networks:[network]});
    assert.equal(send(0,g.source).ok,true,kind);
    send(4,'xRun=1\niA=-7\niB=3');
    const state=send(3).state;
    const e=ladder.evidenceFor(network,g.networks.N1,state);
    assert.equal(e.output.after,expected,kind);
    assert.match(e.calculation,/^-7 .* 3$/);
    send(4,'xRun=0\niB=0');
    const disabled=send(3);assert.equal(disabled.ok,true);
    const held=ladder.evidenceFor(network,g.networks.N1,disabled.state);
    if(typeof expected==='number'){
      assert.equal(held.status,'skipped');assert.equal(held.output,null);
      assert.equal(disabled.state.variables.find(v=>v.name==='outValue').value,expected);
    }else assert.equal(held.output.after,false);
  }
});
test('numeric network steps, threshold equality and order of writes',async()=>{
  const send=await session(),doc=structuredClone(examples.find(x=>x.id==='weight').document);
  for(const reversed of [false,true]){
    if(reversed)doc.networks.reverse();
    const g=ladder.generate(doc),ends=Object.values(g.networks).map(n=>n.last).join(',');
    send(0,g.source);send(4,'xWeigh=1\niRaw=98');
    const step=()=>{const r=send(10,ends);assert.equal(r.ok,true);return r.state;};
    step();const first=step();
    assert.equal(ladder.evidenceFor(doc.networks[1],g.networks[doc.networks[1].id],first).status,'pending');
    const second=step();
    const compare=ladder.evidenceFor(doc.networks.find(n=>n.kind==='GE'),g.networks.N2,second);
    assert.equal(compare.calculation,reversed?'0 >= 100':'100 >= 100');
    assert.equal(compare.output.after,!reversed);
    assert.equal(second.variables.find(v=>v.name==='iWeight').value,100);
  }
});
test('numeric validation and runtime faults preserve output and identify the network',async()=>{
  const send=await session(),doc=structuredClone(examples.find(x=>x.id==='weight').document);
  const n=doc.networks[0];
  for(const invalid of ['32768','-32769','xWeigh','xPass','iRaw + 3','']){
    n.right=invalid;assert.throws(()=>ladder.generate(doc));
  }
  for(const [kind,right] of [['DIV','0'],['ADD','1']]){
    n.kind=kind;n.right=right;
    const g=ladder.generate(doc);assert.equal(send(0,g.source).ok,true);
    send(4,'xWeigh=1\niRaw=32767');const fault=send(3);
    assert.equal(fault.ok,false);assert.equal(g.map[fault.error.line],'N1');
    assert.equal(ladder.evidenceFor(n,g.networks.N1,fault.state).status,'fault');
    assert.equal(fault.state.variables.find(v=>v.name==='iWeight').value,0);
  }
});

test('ladder evidence preserves self-hold reads and upstream blocking',async()=>{
  const send=await session(),doc=ladder.initial(),network=doc.networks[0];
  const g=ladder.generate(doc);send(0,g.source);send(4,'xPermit=1\nxStart=1');
  assert.equal(ladder.evidenceFor(network,g.networks.N1,send(2).state).status,'pending');
  const executed=send(2).state,e=ladder.evidenceFor(network,g.networks.N1,executed);
  assert.equal(e.branches[1].contacts[1].raw,false); // xMotor was read before writing TRUE.
  assert.deepEqual(e.output,{name:'xMotor',before:false,after:true});
  assert.equal(executed.variables.find(v=>v.name==='xMotor').output,false);
  send(2);send(4,'xPermit=0');const stopped=ladder.evidenceFor(network,g.networks.N1,send(3).state);
  assert.equal(stopped.branches[0].contacts[1].closed,true);
  assert.equal(stopped.branches[0].contacts[1].powered,false);
  network.branches=[[{name:'xStop',nc:true},{name:'xStart',nc:false}]];
  const nc=ladder.generate(doc);send(0,nc.source);send(4,'xStop=0\nxStart=1');
  const contact=ladder.evidenceFor(network,nc.networks.N1,send(3).state).branches[0].contacts[0];
  assert.deepEqual(contact,{raw:false,closed:true,powered:true});
});

test('contact explanations follow recorded reads, blockers, replay and binding states',async()=>{
  const send=await session(),doc=ladder.initial(),n=doc.networks[0],g=ladder.generate(doc);
  send(0,g.source);send(4,'xPermit=1\nxStart=1');send(2);
  const first=send(2),e=ladder.evidenceFor(n,g.networks.N1,first.state);
  const explanation=ladder.explainFor(n,e,1,1);
  assert.match(explanation.steps[0],/xMotor = 0/);
  assert.match(explanation.steps[3],/至少一条/);
  assert.match(explanation.output,/xMotor 从 0 变为 1/);
  assert.match(explanation.output,/后续网络仍可覆盖/);
  send(2);send(4,'xPermit=0');
  const stopped=ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,send(3).state),0,1);
  assert.match(stopped.steps[1],/闭合/);assert.match(stopped.steps[2],/xPermit（第 1 个）断开/);
  assert.match(stopped.steps[3],/所有支路/);
  const replay=send(6,String(first.cursor));
  assert.deepEqual(ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,replay.state),1,1),explanation);
  for(const status of ['unbound','pending','fault','unavailable']){
    const unknown=ladder.explainFor(n,{status});assert.deepEqual(unknown.branches,[]);assert.match(unknown.output,/尚不能判断/);
  }
  const incomplete=structuredClone(first.state);incomplete.evidence[0].reads[0].name='wrong';
  const missing=ladder.evidenceFor(n,g.networks.N1,incomplete);
  assert.equal(missing.result,null);assert.match(ladder.explainFor(n,missing).steps[0],/不完整/);
});

test('NC, timer waiting and rising-edge explanations use actual block evidence',async()=>{
  for(const id of ['nc','ton','edge']){
    const send=await session(),doc=examples.find(e=>e.id===id).document,n=doc.networks[0],g=ladder.generate(doc);
    send(0,g.source);send(4,id==='nc'?'xStop=0\nxStart=1':id==='ton'?'xEnable=1':'xSignal=1');
    const first=ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,send(3).state));
    if(id==='nc')assert.match(first.steps[1],/常闭对读值取反.*此处闭合/);
    if(id==='ton'){assert.match(first.steps[4],/ET = 0 ms \/ PT = 20 ms.*持续使能/);}
    if(id==='edge'){
      assert.match(first.steps[4],/M = 0.*CLK = 1.*Q = 1/);
      const held=ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,send(3).state));
      assert.match(held.steps[4],/M = 1.*CLK = 1.*Q = 0/);
    }
  }
});

test('CTU explanations distinguish reset priority, held inputs and a fresh edge',async()=>{
  const send=await session(),doc=examples.find(e=>e.id==='ctu').document,n=doc.networks[0],g=ladder.generate(doc);
  assert.equal(send(0,g.source).ok,true);
  function scan(payload,pattern,count){
    assert.equal(send(4,payload).ok,true);
    const result=send(3);assert.equal(result.ok,true);
    const e=ladder.evidenceFor(n,g.networks.N1,result.state);
    assert.equal(e.pins.find(p=>p.name==='counter.CV').after,count);
    assert.match(ladder.explainFor(n,e).steps[4],pattern);
    return result;
  }
  scan('xReset=1\nxPulse=0',/复位优先.*清零/,0);
  scan('xReset=1\nxPulse=1',/复位优先.*清零/,0);
  scan('xReset=0\nxPulse=1',/保持为 1.*不重复计数/,0);
  scan('xPulse=0',/CU 为 0.*下一次上升沿/,0);
  const edge=scan('xPulse=1',/M = 0.*检测到 0 → 1.*加 1/,1);
  scan('xPulse=1',/M = 1.*保持为 1.*不重复计数/,1);
  scan('xReset=1',/复位优先.*清零/,0);
  scan('xReset=0',/保持为 1.*不重复计数/,0);
  const restored=send(6,String(edge.cursor));
  assert.deepEqual(ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,restored.state)),
    ladder.explainFor(n,ladder.evidenceFor(n,g.networks.N1,edge.state)));
});

test('duplicate coils retain separate network writes and replay evidence',async()=>{
  const send=await session(),doc={version:1,networks:[
    {id:'N1',kind:'coil',output:'xMotor',branches:[[{name:'xStart',nc:false}]]},
    {id:'N2',kind:'coil',output:'xMotor',branches:[[{name:'xStop',nc:false}]]}
  ]},g=ladder.generate(doc),ends=Object.values(g.networks).map(n=>n.last).join(',');
  send(0,g.source);send(4,'xStart=1');send(10,ends);
  const first=send(10,ends);assert.equal(first.state.phase,'execute');
  assert.equal(ladder.evidenceFor(doc.networks[1],g.networks.N2,first.state).status,'pending');
  const second=send(10,ends);assert.equal(second.state.phase,'executed');
  assert.equal(ladder.evidenceFor(doc.networks[0],g.networks.N1,second.state).output.after,true);
  assert.equal(ladder.evidenceFor(doc.networks[1],g.networks.N2,second.state).output.after,false);
  assert.deepEqual(send(6,String(first.cursor)).state,first.state);
  assert.deepEqual(send(10,ends).state,second.state);
  const refreshed=send(10,ends);assert.equal(refreshed.state.phase,'refresh');
  const next=send(10,ends);assert.equal(next.state.phase,'sample');assert.deepEqual(next.state.evidence,[]);
  assert.equal(send(10,'99999').error.code,'E_NETWORK');
  assert.deepEqual(send(1).state,next.state);
});

test('network step groups function-block call and output with exact pin evidence',async()=>{
  const send=await session(),doc={version:1,networks:[
    {id:'N1',kind:'TON',instance:'delay',pt:20,output:'xTimed',branches:[[{name:'xIn',nc:false}]]},
    {id:'N2',kind:'R_TRIG',instance:'edge',output:'xPulse',branches:[[{name:'xTimed',nc:false}]]}
  ]},g=ladder.generate(doc),ends=Object.values(g.networks).map(n=>n.last).join(',');
  send(0,g.source);send(4,'xIn=1');send(10,ends);
  const partial=send(2).state;
  assert.equal(ladder.evidenceFor(doc.networks[0],g.networks.N1,partial).status,'partial');
  assert.match(ladder.explainFor(doc.networks[0],ladder.evidenceFor(doc.networks[0],g.networks.N1,partial)).output,/输出赋值尚未执行/);
  const done=send(10,ends).state;
  assert.equal(ladder.evidenceFor(doc.networks[0],g.networks.N1,done).status,'done');
  assert.equal(ladder.evidenceFor(doc.networks[1],g.networks.N2,done).status,'pending');
  send(10,ends);send(10,ends);send(3);
  const timed=send(3).state,e=ladder.evidenceFor(doc.networks[0],g.networks.N1,timed);
  assert.deepEqual(e.pins.find(p=>p.name==='delay.ET'),{name:'delay.ET',before:10,after:20});
  const edge=ladder.evidenceFor(doc.networks[1],g.networks.N2,timed);
  assert.deepEqual(edge.pins.find(p=>p.name==='edge.M'),{name:'edge.M',before:false,after:true});
  assert.equal(edge.output.after,true);
});

test('trace bounds, fault rollback and reset keep evidence honest',async()=>{
  const send=await session();
  const many='PROGRAM P\nVAR_OUTPUT x:BOOL; END_VAR\n'+Array.from({length:90},()=> 'x := NOT x XOR x XOR x;').join('\n')+'\nEND_PROGRAM';
  send(0,many);const full=send(3).state;
  assert.equal(full.evidenceTruncated,true);assert.equal(full.evidence.length,64);
  assert.equal(ladder.evidenceFor({branches:[]},{first:3,last:3},full).status,'unavailable');
  const reset=send(5).state;assert.deepEqual(reset.evidence,[]);assert.equal(reset.evidenceTruncated,false);
  const bad='PROGRAM P\nVAR_OUTPUT x:INT; END_VAR\nx:=1;\nx:=x/0;\nEND_PROGRAM';
  send(0,bad);const fault=send(3);assert.equal(fault.ok,false);
  assert.equal(fault.state.evidence.length,1);assert.equal(fault.state.evidence[0].line,3);
  assert.equal(fault.state.variables.find(v=>v.name==='x').value,1);
  send(0,many);const batch=send(9,'300');assert.equal(batch.ok,true);
  assert.ok(batch.history.length>=4&&batch.history.length<256);
  assert.ok(JSON.stringify(batch).length<3_000_000);
  const wide=many.replaceAll('NOT x XOR x XOR x',Array(50).fill('x').join(' XOR '));
  send(0,wide);const bounded=send(3).state;
  assert.ok(bounded.evidence.length<64);
  assert.ok(bounded.evidence.reduce((cost,e)=>cost+4+e.reads.length+2*e.writes.length,0)<=2048);
});

test('custom motor instances retain separate on-delay state in WASM', async () => {
  const send = await session();
  const motors = fs.readFileSync(path.join(root,'manuscript/assets/examples/DualMotor.st'),'utf8');
  assert.equal(send(0,motors).ok,true);
  for (const [input,a,b] of [
    ['StartA=1',false,false], ['StartA=0\nStartB=1',false,false],
    ['StartB=0',true,false], ['StopA=1',false,true],
  ]) {
    assert.equal(send(4,input).ok,true);
    const {variables} = send(3).state;
    const value = name => variables.find(v => v.name === name).value;
    assert.deepEqual([value('MotorA'),value('MotorB')],[a,b]);
    assert.deepEqual([value('A.Running'),value('B.Running')],[a,b]);
  }
});

test('array evidence names the actual element and faults point to the index', async () => {
  const send = await session();
  const src = fs.readFileSync(path.join(root,'manuscript/assets/examples/StationCounts.st'),'utf8');
  const invalid = send(0,src.replace('Counts[Station]', 'Counts[4]'));
  assert.equal(invalid.error.code,'E_BOUNDS');
  assert.equal(send(0,src).ok,true);
  assert.equal(send(4,'Station=2\nAddPart=1').ok,true);
  const first = send(3).state;
  const update = first.evidence.find(e=>e.line===17);
  assert.deepEqual(update.writes,[{name:'Counts[2]',before:0,after:1}]);
  assert.deepEqual(update.reads.map(r=>r.name),['Station','Station','Counts[2]']);
  assert.equal(send(4,'Station=4').ok,true);
  const fault = send(3);
  assert.equal(fault.error.code,'R_BOUNDS');
  assert.equal(fault.error.line,19);
  assert.equal(fault.error.column,25);
  assert.equal(fault.state.variables.find(v=>v.name==='SelectedCount').output,1);
  assert.ok(!fault.state.evidence.some(e=>e.line===19));
});

test('pump records report individual writes, terminal values and invalid selections',async()=>{
  const send=await session();
  const src=fs.readFileSync(path.join(root,'manuscript/assets/examples/PumpFleet.st'),'utf8');
  assert.equal(send(0,src).ok,true);
  assert.equal(send(4,'Start=1').ok,true);
  const first=send(3).state;
  assert.ok(first.evidence.flatMap(e=>e.writes).some(w=>w.name==='Pumps[1].Starts'&&w.after===1));
  assert.equal(send(4,'Selected=2\nTrip=1').ok,true);
  const next=send(3).state;
  const out=name=>next.variables.find(v=>v.name===name).output;
  assert.equal(out('Pumps[1].Running'),true);
  assert.equal(out('Pumps[2].Fault'),true);
  assert.equal(out('Pumps[2].Starts'),0);
  assert.equal(send(4,'Selected=3').ok,true);
  assert.equal(send(3).error.code,'R_BOUNDS');
});

test('schedule replay uses the actual ST VM and leaves the main project intact',async()=>{
  const send=await session();
  send(0,source);const main=send(3);
  const fast='5,1,500,0\nPROGRAM F VAR_OUTPUT N:INT; END_VAR N:=N+1; END_PROGRAM';
  const slow='12,2,6000,0\nPROGRAM S VAR_INPUT N:INT; END_VAR VAR_OUTPUT Result:INT; END_VAR Result:=N; END_PROGRAM';
  const workload=['12',fast,slow].join('\x1e');
  const result=send(21,workload);
  assert.equal(result.fault,null);
  assert.deepEqual(result.slices,[[0,0,500,0,false],[1,500,5000,0,false],[0,5000,5500,5000,false],[1,5500,7000,0,true],[0,10000,10500,10000,false]]);
  assert.deepEqual(result.tasks[1].outputs,{Result:1});
  assert.equal(result.tasks[1].maxResponse,7000);
  assert.deepEqual(send(21,workload),result);
  assert.equal(send(21,workload.replace('Result:=N','Result:=N/0')).fault.code,'R_ZERO');
  assert.equal(send(21,workload.replace('12,2','0,2')).error.code,'E_TASK');
  assert.deepEqual(send(1),main);
});
