// Historical M148 identity and inference; use current explicit UUID and document aliases, not retired flat schema.
'use strict';
const assert=require('node:assert/strict');
globalThis.JingSouIdentity=require('../resource/identity.js');
const R=require('../resource/adaptive.js');
const token='11111111-1111-4111-8111-111111111111';
const session='22222222-2222-4222-8222-222222222222';
const chain=R.createActionChain('https://example.test',7,0,session);
chain.attach(token,'opaque-document-id',1);
const sender={tab:{id:7},frameId:0,documentId:'opaque-document-id',url:'https://example.test/search'};
const event={kind:'click',selector:'body > button:nth-of-type(1)',signals:{alert:false,busy:false,modal:false}};
assert.equal(chain.receive({type:'jingsouActionChain',token,kind:'event',seq:1,event},sender,2),true);
chain.finish('stopped');
const trace=chain.result();
assert.equal(trace.sessionId,session);
assert.match(trace.sessionId,/^[a-f0-9-]{36}$/i);
assert.match(trace.segments[0].events[0].eventId,/^[a-f0-9-]{36}:document-1:1$/i);
assert.equal(trace.segments[0].events[0].eventId,
 session+':document-1:1');
assert.equal(trace.segments[0].documentId,'document-1');
assert.ok(!JSON.stringify(trace).includes('opaque-document-id'));
assert.ok(!JSON.stringify(trace).includes(token));
assert.equal(R.validateActionSnapshot(trace).sessionId,trace.sessionId);
const tampered=structuredClone(trace);tampered.segments[0].events[0].eventId='event:forged';
assert.throws(()=>R.validateActionSnapshot(tampered));
const legacy={version:1,site:'https://example.test',state:'stopped',
 segments:[{events:[event],end:'stopped',complete:true}],deployable:false,liveVerified:false};
assert.equal(R.validateActionSnapshot(legacy).segments.length,1,'legacy snapshots remain readable');
assert.throws(()=>R.validateActionSnapshot({...trace,extra:'not-allowed'}));

const normalized=R.inferActionChain(trace);
assert.equal(normalized.actions[0].eventId,trace.segments[0].events[0].eventId,'eight-step trace retains original event identity');
assert.equal(normalized.stages.entry[0].eventId,trace.segments[0].events[0].eventId);
assert.equal(normalized.deployable,false);assert.equal(normalized.liveVerified,false);
const brokenWorkflowTrace=structuredClone(trace);brokenWorkflowTrace.segments[0].events[0].eventId='event:forged';
assert.throws(()=>R.inferActionChain(brokenWorkflowTrace),'eight-step inference rejects a detached event identity');
const legacyWorkflowTrace=R.inferActionChain(legacy);
assert.equal(legacyWorkflowTrace.actions.length,1,'legacy recorder trace remains readable');

console.log('M148 P0-03 action event identity and P0-04 eight-step handoff: current V2 identity and inference assertions PASS');
