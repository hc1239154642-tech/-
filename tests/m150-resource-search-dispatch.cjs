'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const D=require('../resource/search-dispatch.js');
const rows=[
 {id:'a',title:'A',url:'https://a.example/search?q=tree',status:'ready',searchMode:'native'},
 {id:'b',title:'B',url:'https://www.google.com/search?q=site%3Ab.example%20tree',status:'fallback',searchMode:'google-site'},
 {id:'c',title:'C',url:'https://c.example/search?q=tree',status:'ready',searchMode:'native'}
];
function request(ids,extra={}){return D.createRequest({plan:rows,selectedIds:ids,query:'tree',expectedQuery:'tree',selectionSignature:'sig',expectedSelectionSignature:'sig',taskId:'task-12345678',...extra});}
test('only selected bookmark targets enter dispatch',()=>{const r=request(['a','c']);assert.deepEqual(r.targets.map(x=>x.id),['a','c']);});
test('empty, unknown, duplicate and stale selections reject',()=>{
 assert.throws(()=>request([]));assert.throws(()=>request(['z']));assert.throws(()=>request(['a','a']));
 assert.throws(()=>request(['a'],{selectionSignature:'old'}));
});
test('unconfigured or mismarked sites cannot dispatch',()=>{
 assert.throws(()=>D.createRequest({plan:[{id:'x',url:'https://x.example',status:'unconfigured'}],selectedIds:['x'],query:'x',expectedQuery:'x',selectionSignature:'s',expectedSelectionSignature:'s',taskId:'task-12345678'}));
 assert.throws(()=>D.createRequest({plan:[{id:'x',url:'https://x.example',status:'ready',searchMode:'google-site'}],selectedIds:['x'],query:'x',expectedQuery:'x',selectionSignature:'s',expectedSelectionSignature:'s',taskId:'task-12345678'}));
});
test('unsafe URL and credentials reject',()=>{
 for(const url of ['javascript:alert(1)','https://u:p@x.example/','file:///tmp/a'])assert.throws(()=>D.createRequest({plan:[{id:'x',url,status:'ready',searchMode:'native'}],selectedIds:['x'],query:'x',expectedQuery:'x',selectionSignature:'s',expectedSelectionSignature:'s',taskId:'task-12345678'}));
});
test('target cap is enforced',()=>assert.throws(()=>request(['a','b','c'],{maxTargets:2})));
test('opening a tab is not reported as a completed search',async()=>{
 const r=request(['a']);const out=await D.dispatch(r,{runNative:async()=>({kind:'native-search-url',status:'opened',tabId:2}),runFallback:async()=>({status:'opened',tabId:3})});
 assert.equal(out.results[0].status,'opened');
 const ambiguous=await D.dispatch(r,{runNative:async()=>({kind:'native-search-url',tabId:2}),runFallback:async()=>({})});
 assert.equal(ambiguous.results[0].status,'unverified');
 const contradictory=await D.dispatch(r,{runNative:async()=>({status:'failed',tabId:2}),runFallback:async()=>({})});
 assert.equal(contradictory.results[0].status,'unverified');
});
test('only a document-bound positive result receipt is completed',async()=>{
 const r=request(['a']);const out=await D.dispatch(r,{runNative:async()=>({status:'verified-complete',evidence:{resultCount:2,documentId:'doc-1'}}),runFallback:async()=>({})});
 assert.equal(out.results[0].status,'completed');
 const bad=await D.dispatch(r,{runNative:async()=>({status:'verified-complete',evidence:{resultCount:0,documentId:'doc-1'}}),runFallback:async()=>({})});
 assert.equal(bad.results[0].status,'unverified');
});
test('dispatch isolates per-site failures and stops after stale plan',async()=>{
 const r=request(['a','b','c']);const called=[];let valid=true;
 const out=await D.dispatch(r,{isCurrent:async()=>valid,runNative:async row=>{called.push(row.id);if(row.id==='a')throw Error('site down');return {tabId:2};},runFallback:async row=>{called.push(row.id);valid=false;return {tabId:3};}});
 assert.deepEqual(called,['a','b']);assert.equal(out.results[0].status,'failed');assert.equal(out.results[1].status,'opened');assert.equal(out.results[2].status,'not-run');assert.equal(out.stopped,true);
});
test('blank and overlong keyword reject',()=>{assert.throws(()=>request(['a'],{query:' ',expectedQuery:' '}));assert.throws(()=>request(['a'],{query:'x'.repeat(513),expectedQuery:'x'.repeat(513)}));});
