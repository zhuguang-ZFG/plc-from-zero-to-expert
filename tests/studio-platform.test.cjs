'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {NativeTransport,desktop}=require('../manuscript/assets/studio/platform.js');

test('native transport keeps request versions and serializes state-changing commands',async()=>{
  const calls=[],replies=[];let release;
  const transport=new NativeTransport(async(name,args)=>{
    calls.push([name,args]);
    if(args.operation===0)await new Promise(resolve=>release=resolve);
    return JSON.stringify({ok:true,state:{phase:args.operation===0?'ready':'sample'}});
  });
  transport.onmessage=event=>replies.push(event.data);
  transport.postMessage({id:4,version:7,operation:0,payload:'PROGRAM P END_PROGRAM'});
  transport.postMessage({id:5,version:7,operation:2});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,1);release();await transport.queue;
  assert.deepEqual(calls.map(c=>c[1].operation),[0,2]);
  assert.deepEqual(replies.map(r=>[r.id,r.version,r.result.state.phase]),[[4,7,'ready'],[5,7,'sample']]);
  assert.equal(desktop,false);
});

test('terminated native transport drops in-flight results and queued commands',async()=>{
  let release;const replies=[],calls=[];
  const transport=new NativeTransport(async(name,args)=>{calls.push(args.operation);await new Promise(resolve=>release=resolve);return '{"ok":true}';});
  transport.onmessage=e=>replies.push(e);
  transport.postMessage({operation:0});transport.postMessage({operation:3});
  await new Promise(resolve=>setImmediate(resolve));transport.terminate();release();await transport.queue;
  assert.deepEqual(calls,[0]);assert.deepEqual(replies,[]);
});

test('native transport reports IPC errors and malformed replies',async()=>{
  const errors=[];
  const transport=new NativeTransport(async()=>{throw new Error('native unavailable');});
  transport.onerror=event=>errors.push(event.message);
  transport.postMessage({operation:1});await transport.queue;
  assert.deepEqual(errors,['native unavailable']);
  transport.call=async()=>'<invalid JSON>';transport.postMessage({operation:1});await transport.queue;
  assert.equal(errors.length,2);
});
