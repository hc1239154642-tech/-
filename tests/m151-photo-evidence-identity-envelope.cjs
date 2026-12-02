'use strict';
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const I=require('../resource/identity.js');
const B=require('../resource/bookmark-gallery-bridge.js');
const Q=require('../gallery-quality.js');
const R=require('../resource/photo-evidence-reconcile.js');
test('bookmark gallery identity flows into byte verification, evidence ledger and cross-module dual read',async()=>{
 const taskId='11111111-1111-4111-8111-111111111111',engineId='pinterest-us';
 const built=await B.build({taskId,query:'garden pavilion',createdAt:1700000000000,
  targets:[{id:engineId,title:'Pinterest US',searchMode:'native'}],
  batches:[{siteId:engineId,site:'Pinterest US',items:[{title:'Garden pavilion',url:'https://www.pinterest.com/pin/123456789/',cover:'https://images.example/preview.jpg',type:'image',identifier:'pin-123'}]}],
  cryptoProvider:webcrypto});
 const gallery=built.task,image=gallery.images[0],candidate='https://images.example/original.jpg';
 assert.equal(image.identity.searchTaskId,taskId);assert.equal(image.identity.galleryId,gallery.galleryId);
 assert.equal(image.identity.assetId,null);assert.ok(image.identity.engineRunId&&image.identity.sourceId&&image.identity.sessionId);
 const sourceImage={...image,originalCandidateUrls:[candidate],originalCandidateUrl:candidate};
 const sha='a'.repeat(64),checked={url:candidate,width:3000,height:2000,status:'verified-large',reason:'byte digest matched',
  byteEvidence:{byteLength:12345,sha256:sha,format:'JPEG',finalUrl:candidate},failureCategories:[]};
 const patch=Q.verificationPatch(sourceImage,checked);
 assert.equal(patch.assetId,'asset:sha256:'+sha);assert.equal(patch.identity.assetId,'asset:sha256:'+sha);
 assert.notEqual(patch.identity.evidenceId,image.identity.evidenceId);
 assert.notEqual(patch.identity.verificationId,image.identity.verificationId);
 const verified={...sourceImage,...patch};
 const record=Q.photoEvidenceRecord(verified,checked,{taskId,createdAt:gallery.createdAt},patch.originalVerifiedAt);
 assert.equal(record.identity.searchTaskId,taskId);assert.equal(record.identity.galleryId,gallery.galleryId);
 assert.equal(record.identity.galleryItemId,verified.identity.galleryItemId);assert.equal(record.identity.engineRunId,verified.identity.engineRunId);
 assert.equal(record.identity.assetId,verified.assetId);assert.equal(record.evidenceId,verified.identity.evidenceId);
 const storedGallery={...gallery,images:[verified]};
 const legacyTask={taskId:'legacy-task',createdAt:1600000000000,images:[{resultId:'legacy-item',engineId:'old-engine',url:'https://images.example/old.jpg'}]};
 const data={['galleryTask:'+taskId]:storedGallery,'galleryTask:legacy-task':legacyTask};
 const storage={async get(){return data;},async set(value){Object.assign(data,value);}};
 const locks={request:async(_key,fn)=>fn()};
 await Q.commitGalleryEvidence(storage,locks,{taskId,createdAt:gallery.createdAt,current:()=>true,transform:images=>images,photoEvidenceRecords:[record]});
 const evidence=await Q.readPhotoEvidenceLedger(storage);assert.equal(evidence.total,1);assert.deepEqual(evidence.entries[0].identity,record.identity);
 const report=await R.read(storage);
 assert.equal(report.galleryVerified,1);assert.equal(report.ledgerEntries,1);assert.equal(report.matched,1);
 assert.equal(report.galleryOnly,0);assert.equal(report.ledgerOnly,0);assert.equal(report.conflicts,0);assert.equal(report.consistent,true);assert.equal(report.identityMappings,0);assert.equal(report.identityIndexMissing,2);
 const proposal=await R.planMigration(storage);assert.equal(proposal.scanned,3);assert.equal(proposal.mapped,2);assert.equal(proposal.unmappedLegacy,1);assert.equal(proposal.plan.additions.length,2);assert.equal(proposal.dualRead.consistent,true);
 const migrationLocks={request:async(_key,fn)=>fn()},saved=await R.commitMigration(storage,migrationLocks,proposal),migrated=await R.readMigration(storage);
 assert.equal(saved.added,2);assert.equal(saved.readback,true);assert.equal(migrated.entries.length,2);assert.equal(Object.hasOwn(data['galleryTask:legacy-task'].images[0],'identity'),false);
 const after=await R.read(storage);assert.equal(after.identityMappings,2);assert.equal(after.identityIndexMissing,0);assert.equal(after.identityIndexConflicts,0);assert.equal(after.consistent,true);
 storedGallery.images[0].title='changed after migration preview';await assert.rejects(()=>R.commitMigration(storage,locks,proposal),/MIGRATION_SOURCE_CHANGED/);const stale=await R.read(storage);assert.equal(stale.identityIndexConflicts,1);assert.equal(stale.consistent,false);
});
test('identity mismatch is never reported as fully consistent or auto-repaired',async()=>{
 const taskId='22222222-2222-4222-8222-222222222222',engineId='pinterest-us';
 const built=await B.build({taskId,query:'garden pavilion',createdAt:1700000000000,
  targets:[{id:engineId,title:'Pinterest US',searchMode:'native'}],
  batches:[{siteId:engineId,site:'Pinterest US',items:[{title:'Garden pavilion',url:'https://www.pinterest.com/pin/123456789/',cover:'https://images.example/preview.jpg',type:'image',identifier:'pin-123'}]}],
  cryptoProvider:webcrypto});
 const image=built.task.images[0],candidate='https://images.example/original.jpg',sha='b'.repeat(64);
 const checked={url:candidate,width:3000,height:2000,status:'verified-large',reason:'ok',byteEvidence:{byteLength:12345,sha256:sha,format:'JPEG',finalUrl:candidate},failureCategories:[]};
 const patch=Q.verificationPatch({...image,originalCandidateUrls:[candidate]},checked),verified={...image,originalCandidateUrls:[candidate],...patch};
 const record=Q.photoEvidenceRecord(verified,checked,{taskId,createdAt:built.task.createdAt},patch.originalVerifiedAt);
 const stored={...built.task,images:[verified]},data={['galleryTask:'+taskId]:stored};
 const storage={async get(){return data;},async set(value){Object.assign(data,value);}},locks={request:async(_key,fn)=>fn()};
 await Q.commitGalleryEvidence(storage,locks,{taskId,createdAt:built.task.createdAt,current:()=>true,transform:images=>images,photoEvidenceRecords:[record]});
 const wrong={...verified,identity:I.validateRefs({...verified.identity,galleryId:'gallery:other'})};
 data['galleryTask:'+taskId]={...stored,images:[wrong]};
 const report=await R.read(storage);
 assert.equal(report.consistent,false);assert.ok(report.conflicts>0);
 const proposal=await R.planMigration(storage);assert.ok(proposal.plan.conflicts.length>0);
 await assert.rejects(()=>R.commitMigration(storage,{request:async(_key,fn)=>fn()},proposal),/MIGRATION_PLAN_NOT_CLEAN/);
});
test('resource hub exposes explicit preview and commit controls for the append-only identity index',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../resource/hub.html'),'utf8');
 const js=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8');
 assert.match(html,/id="photoEvidenceMigrationPlan"/);assert.match(html,/id="photoEvidenceMigrationCommit"/);
 assert.match(js,/JingSouPhotoEvidenceReconcile\.planMigration/);assert.match(js,/JingSouPhotoEvidenceReconcile\.commitMigration/);
 assert.match(js,/navigator\.locks/);assert.match(js,/原始图库和照片证据账本未被修改/);
});
test('identity migration holds the shared gallery lock across source fingerprint recheck and append-only commit',async()=>{
 const taskId='55555555-5555-4555-8555-555555555555',identity=I.createIdentitySet(webcrypto);
 const image={resultId:'item-1',engineId:'engine-a',url:'https://images.example/preview.jpg',assetId:null,identity};
 const task={taskId,createdAt:1700000000000,identity,images:[image]};
 const data={['galleryTask:'+taskId]:task};let galleryLocked=false,mutateNextSnapshot=false,mutationBlocked=false;
 const storage={async get(keys){
  if(keys===null){
   const snapshot=structuredClone(data);
   if(mutateNextSnapshot){mutateNextSnapshot=false;if(galleryLocked)mutationBlocked=true;else data['galleryTask:'+taskId].images[0].title='raced-update';}
   return snapshot;
  }
  if(typeof keys==='string')return {[keys]:data[keys]};
  return Object.fromEntries((keys||[]).map(key=>[key,data[key]]));
 },async set(values){Object.assign(data,values);}};
 const locks={async request(key,fn){
  if(key==='jingsou:gallery-storage:v1'){const prior=galleryLocked;galleryLocked=true;try{return await fn();}finally{galleryLocked=prior;}}
  return fn();
 }};
 const proposal=await R.planMigration(storage);assert.equal(proposal.plan.additions.length,1);
 mutateNextSnapshot=true;
 const saved=await R.commitMigration(storage,locks,proposal);
 assert.equal(saved.added,1);assert.equal(mutationBlocked,true);
 assert.equal(data['galleryTask:'+taskId].images[0].title,undefined);
 const report=await R.read(storage);assert.equal(report.identityIndexMissing,0);
 assert.equal(report.identityIndexConflicts,0);assert.equal(report.consistent,true);
});
test('same original bytes referenced by two galleries retain one asset identity and separate evidence versions under concurrent writes',async()=>{
 const sha='c'.repeat(64),candidate='https://images.example/original.jpg',engineId='pinterest-us',records=[],tasks=[];
 for(const taskId of ['33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444']){
  const built=await B.build({taskId,query:'shared asset',createdAt:1700000000000,
   targets:[{id:engineId,title:'Pinterest US',searchMode:'native'}],
   batches:[{siteId:engineId,site:'Pinterest US',items:[{title:'Shared pavilion',url:'https://www.pinterest.com/pin/shared-asset/',cover:'https://images.example/preview.jpg',type:'image',identifier:'shared-pin'}]}],
   cryptoProvider:webcrypto});
  const image=built.task.images[0],source={...image,originalCandidateUrls:[candidate]};
  const checked={url:candidate,width:3000,height:2000,status:'verified-large',reason:'byte digest matched',
   byteEvidence:{byteLength:12345,sha256:sha,format:'JPEG',finalUrl:candidate},failureCategories:[]};
  const patch=Q.verificationPatch(source,checked),verified={...source,...patch};
  records.push(Q.photoEvidenceRecord(verified,checked,{taskId,createdAt:built.task.createdAt},patch.originalVerifiedAt));
  tasks.push({...built.task,images:[verified]});
 }
 const data={};for(const task of tasks)data['galleryTask:'+task.taskId]=task;
 const storage={async get(keys){if(keys===null)return {...data};if(typeof keys==='string')return {[keys]:data[keys]};return Object.fromEntries((keys||[]).map(k=>[k,data[k]]));},async set(value){Object.assign(data,value);}};
 let tail=Promise.resolve();const locks={request(_key,fn){const next=tail.then(fn);tail=next.catch(()=>{});return next;}};
 await Promise.all(tasks.map((task,i)=>Q.commitGalleryEvidence(storage,locks,{taskId:task.taskId,createdAt:task.createdAt,current:()=>true,transform:images=>images,photoEvidenceRecords:[records[i]]})));
 const evidence=await Q.readPhotoEvidenceLedger(storage);assert.equal(evidence.total,2);
 assert.equal(new Set(evidence.entries.map(x=>x.assetId)).size,1);
 assert.equal(new Set(evidence.entries.map(x=>x.evidenceId)).size,2);
 assert.equal(new Set(evidence.entries.map(x=>x.galleryId)).size,2);
 const report=await R.read(storage);assert.equal(report.matched,2);assert.equal(report.conflicts,0);assert.equal(report.consistent,true);
});
console.log('M151 shared identity envelope tests registered');
