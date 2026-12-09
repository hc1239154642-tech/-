'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const I=require('../resource/identity.js');
const M=require('../resource/identity-migration.js');
let n=0;
function refs(){return I.createIdentitySet({randomUUID:()=> '00000000-0000-4000-8000-'+String(++n).padStart(12,'0')});}
function row(key='task-legacy-1',record={taskId:'old-task',items:[{id:'a'}]},r=refs()){return {store:'galleryTask',key,record,refs:r};}
function fixture(){const data={};const storage={async get(k){return {[k]:data[k]};},async set(v){Object.assign(data,v);}};const locks={async request(_k,fn){return fn();}};return {data,storage,locks};}
test('legacy mapping is namespaced and fingerprints source without persisting the source record',async()=>{
 const a=await M.plan({namespace:'profile-A',rows:[row()],now:100,cryptoProvider:webcrypto});
 const b=await M.plan({namespace:'profile-B',rows:[row()],now:100,cryptoProvider:webcrypto});
 assert.equal(a.additions.length,1);assert.notEqual(a.additions[0].legacyKey,b.additions[0].legacyKey);
 assert.equal(a.additions[0].sourceFingerprint,await M.fingerprint({taskId:'old-task',items:[{id:'a'}]},webcrypto));
 assert.equal(Object.hasOwn(a.additions[0],'record'),false);
});
test('duplicate legacy source keys are ambiguous and never mapped',async()=>{
 const r=row(),p=await M.plan({namespace:'profile-A',rows:[r,{...r}],now:100,cryptoProvider:webcrypto});
 assert.equal(p.additions.length,0);assert.equal(p.ambiguous.length,2);
});
test('missing canonical references remain unresolved; no IDs are fabricated',async()=>{
 const r=row();r.refs={searchTaskId:'task-only'};
 const p=await M.plan({namespace:'profile-A',rows:[r],now:100,cryptoProvider:webcrypto});
 assert.equal(p.additions.length,0);assert.equal(p.unresolved[0].reason,'CANONICAL_IDENTITY_INCOMPLETE');
});
test('unchanged legacy source reuses its exact mapping; changed source is a conflict',async()=>{
 const r=row(),first=await M.plan({namespace:'profile-A',rows:[r],now:100,cryptoProvider:webcrypto});
 const same=await M.plan({namespace:'profile-A',rows:[r],existing:{version:1,entries:first.additions},now:200,cryptoProvider:webcrypto});
 assert.deepEqual(same.unchanged,[first.additions[0].legacyKey]);assert.equal(same.additions.length,0);
 const changed=await M.plan({namespace:'profile-A',rows:[{...r,record:{taskId:'old-task',items:[{id:'changed'}]}}],existing:{version:1,entries:first.additions},now:200,cryptoProvider:webcrypto});
 assert.equal(changed.conflicts.length,1);assert.equal(changed.additions.length,0);
});
test('dual read collapses identical records but reports mismatched content instead of choosing one',()=>{
 const same={identityKey:'item-1',fingerprint:'a'.repeat(64),value:{title:'A'}};
 const good=M.dualRead([same],[{...same,value:{title:'A'}}]);
 assert.equal(good.consistent,true);assert.equal(good.records[0].source,'dual-equal');
 const bad=M.dualRead([same],[{...same,fingerprint:'b'.repeat(64),value:{title:'B'}}]);
 assert.equal(bad.consistent,false);assert.equal(bad.records.length,0);assert.equal(bad.conflicts[0].reason,'DUAL_READ_CONTENT_CONFLICT');
});
test('duplicate identity in either read source is isolated as conflict',()=>{
 const a={identityKey:'item-1',fingerprint:'a'.repeat(64),value:{}};
 const out=M.dualRead([a,a],[]);assert.equal(out.records.length,0);assert.equal(out.conflicts[0].reason,'DUPLICATE_IDENTITY');
});
test('append-only migration writes once and verifies exact readback',async()=>{
 const f=fixture(),p=await M.plan({namespace:'profile-A',rows:[row()],now:100,cryptoProvider:webcrypto});
 const saved=await M.commit(f.storage,f.locks,p);assert.deepEqual(saved,{version:1,added:1,total:1,readback:true});
 assert.equal((await M.read(f.storage)).entries.length,1);
 await assert.rejects(()=>M.commit(f.storage,f.locks,p),/MIGRATION_IDEMPOTENCY_CONFLICT|MIGRATION_BASE_CHANGED/);
});
test('migration refuses corrupt ledger, concurrent base change and failed readback',async()=>{
 const f=fixture();f.data[M.KEY]={version:1,entries:[{bad:true}]};
 await assert.rejects(()=>M.read(f.storage),/MIGRATION_ENTRY_SHAPE_INVALID/);
 const g=fixture(),p=await M.plan({namespace:'profile-A',rows:[row()],now:100,cryptoProvider:webcrypto});
 g.data[M.KEY]={version:1,entries:[]};await g.storage.set({[M.KEY]:{version:1,entries:[{bad:true}]}});
 await assert.rejects(()=>M.commit(g.storage,g.locks,p),/MIGRATION_ENTRY_SHAPE_INVALID|MIGRATION_LEDGER_INVALID/);
 const h=fixture();h.storage.set=async()=>{};await assert.rejects(()=>M.commit(h.storage,h.locks,p),/MIGRATION_READBACK_FAILED/);
});
test('failed readback rolls back only our own sidecar write and verifies the old ledger',async()=>{
 const data={},before={version:1,entries:[]};let reads=0,sets=0;
 const storage={async get(){reads++;if(reads===2)return {[M.KEY]:before};return {[M.KEY]:data[M.KEY]};},
  async set(v){sets++;Object.assign(data,v);}};
 const p=await M.plan({namespace:'profile-A',rows:[row()],now:100,cryptoProvider:webcrypto});
 await assert.rejects(()=>M.commit(storage,{request:async(_k,fn)=>fn()},p),/MIGRATION_READBACK_FAILED/);
 assert.equal(sets,2);assert.deepEqual(data[M.KEY],before);
});
test('migration never rolls back a foreign writer mutation',async()=>{
 const data={};const p=await M.plan({namespace:'profile-A',rows:[row()],now:100,cryptoProvider:webcrypto});
 const foreign=await M.plan({namespace:'profile-B',rows:[row('foreign')],now:101,cryptoProvider:webcrypto});
 const foreignLedger={version:1,entries:foreign.additions};let writes=0;
 const storage={async get(){return {[M.KEY]:data[M.KEY]};},async set(v){writes++;Object.assign(data,v);if(writes===1)data[M.KEY]=foreignLedger;}};
 await assert.rejects(()=>M.commit(storage,{request:async(_k,fn)=>fn()},p),/MIGRATION_ROLLBACK_FAILED/);
 assert.deepEqual(data[M.KEY],foreignLedger);assert.equal(writes,1);
});
console.log('M151 identity migration tests registered');
