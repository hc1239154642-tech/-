'use strict';
const assert=require('node:assert/strict');
globalThis.JingSouIdentity=require('../resource/identity.js');
const R=require('../resource/adaptive.js');
const token='11111111-1111-4111-8111-111111111111';
const chain=R.createActionChain('https://example.test',7,0);
chain.attach(token,'opaque-document-id',1);
const sender={tab:{id:7},frameId:0,documentId:'opaque-document-id',url:'https://example.test/search'};
const event={kind:'click',selector:'body > button:nth-of-type(1)',signals:{alert:false,busy:false,modal:false}};
assert.equal(chain.receive({type:'jingsouActionChain',token,kind:'event',seq:1,event},sender,2),true);
chain.finish('stopped');
const trace=chain.result();
assert.match(trace.sessionId,/^session:[a-f0-9-]{36}$/i);
assert.match(trace.segments[0].events[0].eventId,/^event:/);
assert.equal(trace.segments[0].events[0].eventId,
 'event:'+JSON.stringify([trace.sessionId,'document-1',1]));
assert.equal(Object.hasOwn(trace.segments[0],'documentId'),false);
assert.equal(R.validateActionSnapshot(trace).sessionId,trace.sessionId);
const tampered=structuredClone(trace);tampered.segments[0].events[0].eventId='event:forged';
assert.throws(()=>R.validateActionSnapshot(tampered));
const legacy={version:1,site:'https://example.test',state:'stopped',
 segments:[{events:[event],end:'stopped',complete:true}],deployable:false,liveVerified:false};
assert.equal(R.validateActionSnapshot(legacy).segments.length,1,'legacy snapshots remain readable');
assert.throws(()=>R.validateActionSnapshot({...trace,extra:'not-allowed'}));
console.log('M148 P0-03 action event identity: 9 assertions PASS');
