'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const A=require('../resource/adaptive.js');
const collector=fs.readFileSync(path.join(__dirname,'../resource/collector.js'),'utf8');
const learner=fs.readFileSync(path.join(__dirname,'../resource/learner.js'),'utf8');
const token1='00000000-0000-4000-8000-000000000001',token2='00000000-0000-4000-8000-000000000002';
function sender(doc,url='https://site.example/search'){return {tab:{id:7},frameId:0,documentId:doc,url};}
function event(kind,selector=null){return {kind,selector,signals:{alert:false,busy:false,modal:false}};}
function model(){return A.createActionChain('https://site.example',7,1000);}
test('SPA route changes are recorded as address-free events within the same document',()=>{
 const m=model();m.attach(token1,'doc-1',1001);
 assert.equal(m.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event('route')},sender('doc-1'),1002),true);
 m.receive({type:'jingsouActionChain',token:token1,kind:'stopped',seq:1,event:null},sender('doc-1'),1003);m.finish('stopped');
 const trace=A.validateActionSnapshot(m.result());assert.equal(trace.segments.length,1);assert.equal(trace.segments[0].events[0].kind,'route');assert.equal(trace.segments[0].events[0].selector,null);
});
test('cross-document navigation retains both document segments and rejects cross-origin continuation',()=>{
 const m=model();m.attach(token1,'doc-1',1001);
 m.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event('click','body > button:nth-of-type(1)')},sender('doc-1'),1002);
 m.receive({type:'jingsouActionChain',token:token1,kind:'navigation',seq:1,event:null},sender('doc-1'),1003);
 m.attach(token2,'doc-2',1010);
 assert.equal(m.receive({type:'jingsouActionChain',token:token2,kind:'event',seq:1,event:event('pagination','body > a:nth-of-type(1)')},sender('doc-2','https://site.example/results'),1011),true);
 assert.equal(m.receive({type:'jingsouActionChain',token:token2,kind:'event',seq:2,event:event('click')},sender('doc-2','https://other.example/results'),1012),false);
 m.receive({type:'jingsouActionChain',token:token2,kind:'stopped',seq:1,event:null},sender('doc-2','https://site.example/results'),1013);m.finish('stopped');
 const trace=A.validateActionSnapshot(m.result());assert.equal(trace.segments.length,2);assert.equal(trace.segments[0].end,'navigation');assert.equal(trace.segments[1].events.length,1);
});
test('same-site multi-document checkpoint advances by revision and restores evidence without live authority',async()=>{
 const m=model();m.attach(token1,'doc-1',1001);
 m.receive({type:'jingsouActionChain',token:token1,kind:'event',seq:1,event:event('route')},sender('doc-1'),1002);
 const data={};const storage={async get(k){return {[k]:data[k]};},async set(v){Object.assign(data,v);}};let tail=Promise.resolve();const locks={request(_k,fn){const p=tail.then(fn);tail=p.catch(()=>{});return p;}};
 const id='00000000-0000-4000-8000-000000000099';
 const rev1=await A.saveActionArchive(storage,locks,id,m.result(),0,()=>2000);assert.equal(rev1,1);
 m.receive({type:'jingsouActionChain',token:token1,kind:'navigation',seq:1,event:null},sender('doc-1'),2001);m.attach(token2,'doc-2',2010);
 m.receive({type:'jingsouActionChain',token:token2,kind:'event',seq:1,event:event('pagination')},sender('doc-2','https://site.example/results'),2011);m.finish('stopped');
 const rev2=await A.saveActionArchive(storage,locks,id,m.result(),rev1,()=>3000);assert.equal(rev2,2);
 const rows=A.actionArchiveRows(data[A.ACTION_ARCHIVE_KEY],3001);assert.equal(rows.length,1);assert.equal(rows[0].revision,2);
 const restored=A.restoreActionArchive(rows[0]);assert.equal(restored.state,'recovered');assert.equal(restored.segments.length,2);
 assert.ok(restored.segments.every(x=>x.complete===false));assert.equal(restored.deployable,false);assert.equal(restored.liveVerified,false);
 const serialized=JSON.stringify(rows[0].trace);for(const forbidden of [token1,token2,'doc-1','doc-2','tabId'])assert.equal(serialized.includes(forbidden),false);
});
test('permission revocation stops capture before any further document-bound observation',()=>{
 assert.match(learner,/session\.permissionRemoved=\(\)=>\{session\.revoked=true;void stopChain\('permission-changed'\);\}/);
 assert.match(learner,/if\(!session\.revoked&&t\?\.origin===session\.site&&session\.last&&await chrome\.permissions\.contains/);
 assert.match(learner,/chrome\.permissions\.onRemoved\?\.addListener\(session\.permissionRemoved\)/);
 assert.match(learner,/chrome\.permissions\.onRemoved\?\.removeListener\(session\.permissionRemoved\)/);
});
test('SPA route observation, cross-page attach and explicit checkpoint opt-in remain wired',()=>{
 assert.match(collector,/const route=\(\)=>\{if\(chain&&!state\.paused&&location\.href!==lastRoute\)\{lastRoute=location\.href;lastStructure='';append\('route',null\);\}\}/);
 assert.match(learner,/if\(change\.status==='complete'\|\|change\.url&&tab\?\.status==='complete'\)schedule\(\)/);
 assert.match(learner,/if\(\$\('persistActionChain'\)\?\.checked&&chrome\.storage\?\.local&&typeof navigator!=='undefined'&&navigator\.locks\)session\.archiveId=sessionId/);
 assert.match(learner,/ResourceAdaptive\.restoreActionArchive\(fresh\)/);
});
console.log('M151 action recorder lifecycle tests registered');
