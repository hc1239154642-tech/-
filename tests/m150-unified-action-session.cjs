'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../resource/adaptive.js');
const token1='00000000-0000-4000-8000-000000000001';
const token2='00000000-0000-4000-8000-000000000002';
function event(kind='click'){return {kind,selector:'body > button:nth-of-type(1)',signals:{alert:false,busy:false,modal:false}};}
function sender(tabId,doc,url='https://site.example/page'){return {tab:{id:tabId},frameId:0,documentId:doc,url};}
test('single-page recording uses the common versioned event model',()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(7,'doc-1'),1002),true);
 model.receive({type:'jingsouActionChain',token:token1,kind:'stopped',seq:1,event:null},sender(7,'doc-1'),1003);
 model.finish('stopped');
 const trace=A.validateActionSnapshot(model.result());
 assert.equal(trace.segments.length,1);assert.equal(trace.segments[0].events.length,1);assert.equal(trace.deployable,false);assert.equal(trace.liveVerified,false);
});
test('same-site multi-document recording reuses the exact same event schema',()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event('click')},sender(7,'doc-1'),1002),true);
 model.attach(token2,'doc-2',1010);
 assert.equal(model.receive({type:'jingsouActionChain',token:token2,kind:'event',seq:1,event:event('pagination')},sender(7,'doc-2','https://site.example/results'),1011),true);
 model.receive({type:'jingsouActionChain',token:token2,kind:'stopped',seq:1,event:null},sender(7,'doc-2','https://site.example/results'),1012);
 model.finish('stopped');
 const trace=A.validateActionSnapshot(model.result());
 assert.equal(trace.segments.length,2);assert.equal(trace.segments[0].events[0].kind,'click');assert.equal(trace.segments[1].events[0].kind,'pagination');
});
test('event privacy schema rejects input values, file names and arbitrary payload fields',()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:{...event(),value:'private query'}},sender(7,'doc-1'),1002),false);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:{...event('file'),fileName:'private.png'}},sender(7,'doc-1'),1003),false);
});
test('wrong tab, frame, document, token and duplicate sequence are rejected',()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(8,'doc-1'),1002),false);
 const sub=sender(7,'doc-1');sub.frameId=2;assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sub,1002),false);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(7,'other-doc'),1002),false);
 assert.equal(model.receive({type:'jingsouActionChain',token:token2,kind:'event',seq:1,event:event()},sender(7,'doc-1'),1002),false);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(7,'doc-1'),1002),true);
 assert.equal(model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(7,'doc-1'),1003),false);
});
test('checkpoints use revisioned archive write/readback and restore no operation authority',async()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);
 model.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event()},sender(7,'doc-1'),1002);
 model.finish('stopped');const trace=model.result();
 const data={};const storage={async get(key){return {[key]:data[key]};},async set(values){Object.assign(data,values);}};
 const locks={async request(_key,fn){return fn();}};
 const id='00000000-0000-4000-8000-000000000099';
 const revision=await A.saveActionArchive(storage,locks,id,trace,0,()=>2000);
 const rows=A.actionArchiveRows(data[A.ACTION_ARCHIVE_KEY],2001);
 assert.equal(revision,1);assert.equal(rows.length,1);assert.equal(rows[0].revision,1);
 const restored=A.restoreActionArchive(rows[0]);
 assert.equal(restored.state,'recovered');assert.equal(restored.deployable,false);assert.equal(restored.liveVerified,false);assert.equal(restored.segments[0].complete,false);
});
test('archive revision conflicts reject stale checkpoints',async()=>{
 const model=A.createActionChain('https://site.example',7,1000);model.attach(token1,'doc-1',1001);model.finish('stopped');
 const data={};const storage={async get(key){return {[key]:data[key]};},async set(values){Object.assign(data,values);}},locks={async request(_k,fn){return fn();}};
 const id='00000000-0000-4000-8000-000000000099';
 await A.saveActionArchive(storage,locks,id,model.result(),0,()=>2000);
 await assert.rejects(()=>A.saveActionArchive(storage,locks,id,model.result(),0,()=>2001),/版本已变化/);
});
