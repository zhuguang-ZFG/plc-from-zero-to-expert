'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const canvas=require('../manuscript/assets/studio/ladder-canvas.js');
const ladder=require('../manuscript/assets/studio/ladder.js');
const examples=require('../manuscript/assets/studio/ladder-lessons.js').list;
for(const example of examples)test('canvas round trip preserves '+example.id+' source',()=>{
  const document=structuredClone(example.document);
  for(const n of document.networks)n.canvas=canvas.fromNetwork(n);
  assert.equal(ladder.generate(document).source,ladder.generate(example.document).source);
});
function graph(){return canvas.fromNetwork({branches:[[{name:'xA',nc:false},{name:'xB',nc:true}]]});}
test('wiring controls order regardless of positions and stale branch cache',()=>{
  const g=graph();g.nodes.find(n=>n.id==='c0_0').x=700;g.nodes.find(n=>n.id==='c0_1').x=100;
  const n={id:'N1',kind:'coil',output:'xOut',branches:[[{name:'xStale',nc:false}]],canvas:g};
  assert.ok(ladder.generate({version:1,networks:[n]}).source.includes('xOut := (xA AND NOT xB)'));
  assert.equal(n.branches[0][0].name,'xStale');
});
test('shared prefix with explicit split and merge expands to correct paths',()=>{
  const g=graph();g.nodes.push({id:'split',kind:'junction',x:300,y:200},{id:'other',kind:'contact',name:'xC',nc:false,x:500,y:200});
  g.edges=[{from:'left',to:'c0_0'},{from:'c0_0',to:'split'},{from:'split',to:'c0_1'},{from:'split',to:'other'},{from:'c0_1',to:'output'},{from:'other',to:'output'},{from:'output',to:'right'}];
  assert.deepEqual(canvas.branches(g),[[{name:'xA',nc:false},{name:'xB',nc:true}],[{name:'xA',nc:false},{name:'xC',nc:false}]]);
});
test('disconnected drafts persist but cannot compile',()=>{
  const g=graph();g.edges.splice(0,1);
  const doc={version:1,networks:[{id:'N1',kind:'coil',output:'xOut',branches:[[{name:'xA',nc:false}]],canvas:g}]};
  assert.throws(()=>ladder.generate(doc),/未连接|悬空/);
  assert.doesNotThrow(()=>ladder.generate(JSON.parse(JSON.stringify(doc)),{draft:true}));
});
test('cycles, duplicates, missing pins, wrong directions and direct shorts fail',()=>{
  let g=graph();g.edges.push({from:'c0_1',to:'c0_0'});assert.throws(()=>canvas.branches(g),/回路/);
  g=graph();g.edges.push({...g.edges[0]});assert.throws(()=>canvas.branches(g),/重复/);
  g=graph();g.edges[0].from='missing';assert.throws(()=>canvas.branches(g),/端点/);
  g=graph();g.edges.push({from:'c0_1',to:'left'});assert.throws(()=>canvas.branches(g),/方向/);
  g={version:1,nodes:graph().nodes.filter(n=>n.kind!=='contact'),edges:[{from:'left',to:'output'},{from:'output',to:'right'}]};assert.throws(()=>canvas.branches(g),/至少需要/);
});
test('path expansion and graph size remain bounded',()=>{
  const g=graph();for(let i=0;i<7;i++){g.nodes.push({id:'p'+i,kind:'contact',name:'xP'+i,nc:false,x:100,y:100});g.edges.push({from:'left',to:'p'+i},{from:'p'+i,to:'output'});}
  assert.throws(()=>canvas.branches(g),/6 条/);
  const malformed=graph();malformed.nodes[0].x=Infinity;assert.throws(()=>canvas.branches(malformed,true),/位置/);
});
test('group clipboard preserves only internal wires and assigns unique IDs',()=>{
  const g=graph(),block=canvas.fragment(g,['left','c0_0','c0_1']);
  assert.equal(block.nodes.length,2);assert.deepEqual(block.edges,[{from:'c0_0',to:'c0_1'}]);
  const ids=canvas.paste(g,block);assert.deepEqual(ids,['c1','c2']);
  assert.deepEqual(g.edges.at(-1),{from:'c1',to:'c2'});
  assert.equal(g.nodes.find(n=>n.id==='c1').x,220);
  assert.equal(g.nodes.find(n=>n.id==='c2').nc,true);
  assert.deepEqual(canvas.fragment(g,['left','right','output']),{nodes:[],edges:[]});
});
test('group paste stays within bounds and rejects overflow before changing data',()=>{
  const g=graph(),block=canvas.fragment(g,['c0_0','c0_1']);block.nodes[1].x=1160;block.nodes[1].y=760;
  const ids=canvas.paste(g,block);assert.equal(g.nodes.find(n=>n.id===ids[0]).x,180);assert.equal(g.nodes.find(n=>n.id===ids[1]).y,760);
  const large={nodes:Array.from({length:64},()=>({...block.nodes[0]})),edges:[]};const before=JSON.stringify(g);
  assert.throws(()=>canvas.paste(g,large),/限制/);assert.equal(JSON.stringify(g),before);
});
test('editable canvas monitoring uses recorded reads, NC and outgoing power',()=>{
  const g=graph(),evidence={status:'done',branches:[{contacts:[{raw:true,closed:true,powered:true},{raw:true,closed:false,powered:false}]}],output:{after:false}};
  const state=canvas.monitoring(g,evidence);
  assert.deepEqual(state.nodes.c0_1,{raw:true,closed:false,powered:false});
  assert.equal(state.edges[0],true);assert.equal(state.edges[1],true);assert.equal(state.edges[2],false);assert.equal(state.edges[3],false);
  assert.deepEqual(canvas.monitoring(g,{status:'unbound'}),{nodes:{},edges:{}});
  assert.deepEqual(canvas.monitoring(g,{status:'pending'}),{nodes:{},edges:{}});
  assert.equal(canvas.monitoring(g,{...evidence,branches:[{contacts:[{raw:null,closed:null,powered:null},{raw:null,closed:null,powered:null}]}]}).edges[1],null);
  g.nodes.find(n=>n.id==='c0_0').id='__proto__';
  for(const edge of g.edges){if(edge.from==='c0_0')edge.from='__proto__';if(edge.to==='c0_0')edge.to='__proto__';}
  const imported=canvas.monitoring(g,evidence);assert.equal(Object.hasOwn(imported.nodes,'__proto__'),true);assert.equal(imported.nodes.__proto__.raw,true);
});
