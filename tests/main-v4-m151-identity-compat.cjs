'use strict';
const A=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const I=require('../resource/identity.js');
const M=require('../resource/identity-migration.js');
const Q=require('../gallery-quality.js');
const R=require('../resource/photo-evidence-reconcile.js');
const fs=require('node:fs');
const taskId='task-main-v4-1234567890123456',createdAt=Date.now()-5000,engineId='pinterest-us',resultId='current-item';
const refs={searchTaskId:taskId,engineRunId:'run:legacy-1',galleryId:'gallery:legacy-1',galleryItemId:'item:legacy-1',assetId:null,evidenceId:'evidence:legacy-1',sourceId:'source:legacy-1',verificationId:'verification:legacy-1',sessionId:'session:legacy-1'};
function fixture(extra={}) {
 const candidate='https://images.example/original.jpg',preview='https://images.example/preview.jpg';
 const image={taskId,createdAt,resultId,engineId,url:preview,identity:I.galleryItemId(taskId,createdAt,engineId,resultId,preview),sourcePage:'https://www.pinterest.com/pin/1/',sourcePages:['https://www.pinterest.com/pin/1/'],originalCandidateUrls:[candidate],originalCandidateUrl:candidate};
 const checked={url:candidate,width:3000,height:2000,status:'verified-large',byteEvidence:{byteLength:12345,finalUrl:candidate,mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)}};
 const patch=Q.verificationPatch(image,checked,{taskId,createdAt}),verified={...image,...patch};
 const record=Q.photoEvidenceRecord(verified,checked,{taskId,createdAt},Date.now());
 const legacy={resultId:'legacy-item',engineId:'legacy-engine',url:'https://legacy.example/preview.jpg',identity:structuredClone(refs),title:'historical'};
 const data={
  ['galleryTask:'+taskId]:{taskId,createdAt,images:[verified,legacy]},
  [Q.PHOTO_EVIDENCE_KEY]:{schema:1,records:[record]},
  ...extra
 };
 let writes=0;
 const storage={
  async get(keys){
   if(keys===null)return structuredClone(data);
   if(typeof keys==='string')return Object.hasOwn(data,keys)?{[keys]:structuredClone(data[keys])}:{};
   return Object.fromEntries((keys||[]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])]));
  },
  async set(values){writes++;Object.assign(data,structuredClone(values));},
  async remove(keys){for(const k of keys)delete data[k];}
 };
 const locks={async request(_key,fn){return fn();}};
 return {data,storage,locks,verified,record,legacy,runWrites:()=>writes};
}
(async()=>{
 // Historical M148 byte/digest identity must survive the canonical V4 gallery path.
 const image={resultId:'digest-card',engineId:'example',url:'https://images.example/preview.jpg',originalCandidateUrl:'https://images.example/original.jpg'};
 const checked={url:image.originalCandidateUrl,width:3000,height:2000,status:'verified-large',byteEvidence:{byteLength:12345,finalUrl:image.originalCandidateUrl,mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)}};
 const asset=I.assetId(checked.byteEvidence.sha256),wrong=I.assetId('b'.repeat(64));
 const patch=Q.verificationPatch(image,checked),card={...image,...patch};
 A.equal(patch.assetId,asset); A.equal(Q.verifiedOriginalMatches(card),true);
 const detailResource='https://images.example./detail-only.jpg';
 const detailOnly={url:'https://images.example/preview.jpg?token=preview',detailPageCandidates:[{url:detailResource+'?signature=old'}],originalCandidateUrl:'https://images.example/detail-only.jpg?signature=new',originalCandidateUrls:['https://images.example/detail-only.jpg?signature=other'],variants:[{url:'https://images.example/detail-only.jpg'}]};
 A.deepEqual(Q.candidates(detailOnly),[],'low-confidence detail-page resources cannot re-enter original candidates through signature variants');
 const awsDetail={...detailOnly,detailPageCandidates:[{url:'https://images.example./detail-only.jpg?X-Amz-Signature=old&X-Amz-Credential=old'}],originalCandidateUrl:'https://images.example/detail-only.jpg?X-Amz-Signature=new&X-Amz-Credential=new',originalCandidateUrls:[],variants:[{url:'https://images.example/detail-only.jpg'}]};
 A.deepEqual(Q.candidates(awsDetail),[],'AWS signed detail-page URL variants remain excluded from original verification candidates');
 A.notEqual(Q.chooseOriginalCandidate(detailOnly).status,'candidate','detail-page-only resource never becomes an original verification candidate');
 const distinctView={...detailOnly,detailPageCandidates:[{url:'https://images.example/detail-only.jpg?view=full'}],originalCandidateUrl:'https://images.example/detail-only.jpg?view=other',originalCandidateUrls:[],variants:[]};
 A.ok(Q.candidates(distinctView).includes(distinctView.originalCandidateUrl),'non-sensitive image query distinctions remain meaningful');
 const previewRedirect={url:'https://images.example/preview.jpg?token=old',originalCandidateUrl:'https://images.example/original.jpg?signature=valid',originalUrl:'https://images.example/original.jpg?signature=valid',originalCandidateUrls:['https://images.example/original.jpg?signature=valid'],verifiedOriginalUrl:'https://images.example/original.jpg?signature=valid',originalVerified:true,originalWidth:3000,originalHeight:2000,originalByteEvidence:{byteLength:12345,finalUrl:'https://images.example/preview.jpg?token=new',mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)}};
 A.equal(Q.verifiedOriginalMatches(previewRedirect),false,'signature-rotated preview redirect cannot certify the preview as an original');
 const awsPreviewRedirect={...previewRedirect,url:'https://images.example/preview.jpg?X-Amz-Signature=old&X-Amz-Credential=old',originalByteEvidence:{...previewRedirect.originalByteEvidence,finalUrl:'https://images.example/preview.jpg?X-Amz-Signature=new&X-Amz-Credential=new'}};
 A.equal(Q.verifiedOriginalMatches(awsPreviewRedirect),false,'AWS signed preview redirect cannot certify preview bytes as an original');
 console.log('PASS detail-page original-candidate isolation, signed URL identity and preview redirect fence');
 A.equal(Q.verifiedOriginalMatches({...card,assetId:wrong}),false);
 A.notEqual(Q.classify({...card,assetId:wrong}).status,'verified-large');
 A.equal(Q.verifiedOriginalMatches({...card,assetId:undefined}),true);
 A.deepEqual(Q.verificationPatch(image,{...checked,assetId:wrong}),{});
 A.equal(Q.verificationPatch({...image,assetId:wrong},checked).assetId,asset);
 A.notEqual(Q.originalAuditIdentity(card),Q.originalAuditIdentity({...card,assetId:wrong}));
 A.deepEqual(Q.guardedVerificationPatch({...card,assetId:wrong},Q.originalAuditIdentity(card),checked),{});
 console.log('PASS historical M148 digest identity and stale audit fence');
 const uppercaseAssetRefs={...refs,assetId:'asset:sha256:'+'A'.repeat(64)};
 A.equal(M.validateRefs(uppercaseAssetRefs).assetId,'asset:sha256:'+'a'.repeat(64));
 const f=fixture(),before=structuredClone(f.data),audit=await R.read(f.storage);
 A.equal(audit.galleryVerified,1);A.equal(audit.ledgerEntries,1);A.equal(audit.matched,1);A.equal(audit.conflicts,0);A.equal(audit.consistent,false);
 A.equal(audit.identityIndexMissing,1);A.equal(audit.identityMappings,0);
 const proposal=await R.planMigration(f.storage);
 A.equal(proposal.scanned,3);A.equal(proposal.mapped,1);A.equal(proposal.invalidIdentity,0);A.equal(proposal.plan.additions.length,1);
 A.equal(f.runWrites(),0);A.deepEqual(f.data,before);
 const saved=await R.commitMigration(f.storage,f.locks,proposal),index=await R.readMigration(f.storage);
 A.equal(saved.added,1);A.equal(saved.readback,true);A.equal(index.entries.length,1);
 A.deepEqual(f.data['galleryTask:'+taskId],before['galleryTask:'+taskId]);A.deepEqual(f.data[Q.PHOTO_EVIDENCE_KEY],before[Q.PHOTO_EVIDENCE_KEY]);
 const after=await R.read(f.storage);A.equal(after.identityMappings,1);A.equal(after.matchedIdentityMappings,1);A.equal(after.identityIndexMissing,0);A.equal(after.identityIndexConflicts,0);
 console.log('PASS current deterministic gallery/evidence dual read and append-only M151 alias mapping');
 // M151 workbench audit must bind the ledger to the owning gallery generation.
 // A retained canonical card must not authenticate a newly replaced snapshot.
 for(const mode of ['current','new-generation','alias-conflict','foreign-card-identity','missing-generation','wrong-provenance']){
  const x=fixture(),key='galleryTask:'+taskId;
  x.data[key].images=[x.verified];
  if(mode==='new-generation')x.data[key].createdAt++;
  if(mode==='alias-conflict')x.data.extractedImages={...structuredClone(x.data[key]),createdAt:createdAt+1};
  if(mode==='foreign-card-identity')x.data[key].images[0].identity=I.galleryItemId(taskId,createdAt+1,engineId,resultId,x.verified.url);
  if(mode==='missing-generation')delete x.data[key].createdAt;
  if(mode==='wrong-provenance')x.data[key].images[0].sourcePages.push('https://other.example/page');
  const before=structuredClone(x.data),r=await R.read(x.storage);
  if(mode==='current'){A.equal(r.matched,1);A.equal(r.consistent,true);}
  else{A.equal(r.consistent,false,mode+' cannot be a consistent dual read');A.ok(r.conflicts||r.galleryOnly||r.ledgerOnly,mode+' must be reported');}
  A.deepEqual(x.data,before);A.equal(x.runWrites(),0);
  if(mode!=='current'){const plan=await R.planMigration(x.storage);A.ok(plan.plan.conflicts.length||plan.plan.unresolved.length);}
 }
 console.log('PASS historical/current photo evidence generation, alias, source membership and identity fences (6 cases)');

 const stale=fixture(),p=await R.planMigration(stale.storage);stale.data['galleryTask:'+taskId].images[1].title='changed after preview';
 await A.rejects(()=>R.commitMigration(stale.storage,stale.locks,p),/MIGRATION_SOURCE_CHANGED/);A.equal(stale.runWrites(),0);
 console.log('PASS changed historical source rejected before index write');
 const invalid=fixture();invalid.data['galleryTask:'+taskId].images[1].identity={...refs,engineRunId:taskId};
 const ip=await R.planMigration(invalid.storage);A.equal(ip.invalidIdentity,1);A.equal(ip.plan.additions.length,0);
 await A.rejects(()=>R.commitMigration(invalid.storage,invalid.locks,ip),/MIGRATION_PLAN_NOT_CLEAN/);A.equal(invalid.runWrites(),0);
 console.log('PASS malformed historical identity is isolated and never fabricated');
 // Historical identity envelopes are scoped to their actual owning task and asset,
 // even when the legacy card has never been verified or entered the evidence ledger.
 for(const mode of ['foreign-task','foreign-asset','malformed-envelope']){
  const x=fixture(),key='galleryTask:'+taskId;
  const legacy=x.data[key].images[1];
  if(mode==='foreign-task')legacy.identity.searchTaskId='foreign-task';
  if(mode==='foreign-asset')legacy.identity.assetId='asset:sha256:'+'b'.repeat(64);
  if(mode==='malformed-envelope')legacy.identity=42;
  const before=structuredClone(x.data),plan=await R.planMigration(x.storage),audit=await R.read(x.storage);
  A.equal(plan.invalidIdentity,1,mode);A.equal(plan.plan.additions.length,0,mode);
  A.equal(audit.consistent,false,mode);A.equal(audit.identityIndexConflicts,1,mode);
  await A.rejects(()=>R.commitMigration(x.storage,x.locks,plan),/MIGRATION_PLAN_NOT_CLEAN/);
  A.equal(x.runWrites(),0);A.deepEqual(x.data,before);
 }
 // Already-written invalid sidecars must not authenticate a foreign source.
 const foreign=fixture(),foreignKey='galleryTask:'+taskId,foreignImage=foreign.data[foreignKey].images[1];
 foreignImage.identity.searchTaskId='foreign-task';
 const oldPlan=await M.plan({namespace:R.NAMESPACE,rows:[{store:'galleryTask',key:taskId+':'+foreignImage.resultId,record:{taskId,createdAt,image:foreignImage},refs:foreignImage.identity}]});
 await M.commit(foreign.storage,foreign.locks,oldPlan);
 const oldAudit=await R.read(foreign.storage);
 A.equal(oldAudit.consistent,false);A.equal(oldAudit.matchedIdentityMappings,0);A.ok(oldAudit.identityIndexConflicts>=1);
 A.equal((await R.planMigration(foreign.storage)).invalidIdentity,1);
 console.log('PASS legacy task/asset ownership and previously written foreign sidecar fences (4 cases)');
 // Restore the original M151 same-byte/two-gallery and shared-lock assertions
 // through the current canonical record builder rather than the retired bridge.
 const shared=fixture(),sharedKeys=[],sharedReceipts=[];
 delete shared.data['galleryTask:'+taskId];shared.data[Q.PHOTO_EVIDENCE_KEY]={schema:1,records:[]};
 for(const id of ['task-shared-byte-000000000001','task-shared-byte-000000000002']){
  const card={...image,identity:I.galleryItemId(id,createdAt,engineId,resultId,image.url),engineId,resultId};
  const receipt=Q.verificationPatch(card,checked,{taskId:id,createdAt}),verified={...card,...receipt};
  shared.data['galleryTask:'+id]={taskId:id,createdAt,images:[verified]};
  sharedKeys.push(id);sharedReceipts.push(Q.photoEvidenceRecord(verified,checked,{taskId:id,createdAt}));
 }
 let tail=Promise.resolve();const serialLocks={request:(key,fn)=>{A.equal(key,'jingsou:gallery-storage:v1');const next=tail.then(fn);tail=next.catch(()=>{});return next;}};
 await Promise.all(sharedKeys.map((id,i)=>Q.commitGalleryEvidence(shared.storage,serialLocks,{taskId:id,createdAt,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[sharedReceipts[i]]})));
 const sharedLedger=await Q.readPhotoEvidenceLedger(shared.storage);
 A.equal(sharedLedger.total,2);A.equal(new Set(sharedLedger.entries.map(r=>r.assetId)).size,1);
 A.equal(new Set(sharedLedger.entries.map(r=>r.evidenceId)).size,2);A.equal(new Set(sharedLedger.entries.map(r=>r.galleryId)).size,2);
 const sharedAudit=await R.read(shared.storage);A.equal(sharedAudit.matched,2);A.equal(sharedAudit.consistent,true);
 const guarded=fixture(),guardedPlan=await R.planMigration(guarded.storage),guardedGet=guarded.storage.get.bind(guarded.storage);
 let locked=false,probed=false;guarded.storage.get=async k=>{if(k===null){A.equal(locked,true,'source fingerprint recheck must hold shared gallery lock');probed=true;}return guardedGet(k);};
 const guardedLocks={request:async(k,fn)=>{if(k==='jingsou:gallery-storage:v1'){A.equal(locked,false);locked=true;try{return await fn();}finally{locked=false;}}A.equal(locked,true,'migration index write must hold gallery lock');return fn();}};
 const guardedSave=await R.commitMigration(guarded.storage,guardedLocks,guardedPlan);
 A.equal(guardedSave.added,1);A.equal(probed,true);A.equal(locked,false);
 console.log('PASS same bytes keep distinct gallery/evidence identities under concurrent writes; shared migration lock protects source recheck');


 const duplicate=fixture();duplicate.data['galleryTask:'+taskId].images.push({...duplicate.legacy});
 const dp=await R.planMigration(duplicate.storage);A.equal(dp.plan.ambiguous.length,2);A.equal(dp.plan.additions.length,0);
 await A.rejects(()=>R.commitMigration(duplicate.storage,duplicate.locks,dp),/MIGRATION_PLAN_NOT_CLEAN/);A.equal(duplicate.runWrites(),0);
 console.log('PASS duplicate legacy source keys are ambiguous and not mapped');
 const unicodeOverLimit={payload:'中'.repeat(Math.ceil((M.MAX_RECORD_BYTES+1)/3))};
 A.ok(new TextEncoder().encode(M.canonical(unicodeOverLimit)).byteLength>M.MAX_RECORD_BYTES);
 await A.rejects(()=>M.fingerprint(unicodeOverLimit,webcrypto),/MIGRATION_RECORD_TOO_LARGE/);
 A.match(await M.fingerprint({payload:'small-utf8'},webcrypto),/^[a-f0-9]{64}$/);
 console.log('PASS migration record size limit measures UTF-8 bytes, not UTF-16 code units');
 await A.rejects(()=>M.fingerprint(null,webcrypto),/MIGRATION_RECORD_INVALID/);
 const mixedPlan=await M.plan({namespace:'m151-boundary',rows:[
  {store:'gallery',key:'valid-record',record:{payload:'small'},refs},
  {store:'gallery',key:'missing-record',refs},
  {store:'gallery',key:'oversized-record',record:{payload:'中'.repeat(Math.ceil((M.MAX_RECORD_BYTES+1)/3))},refs},
  {store:'gallery',key:'nonserializable-record',record:{bad:()=>{}},refs},
  {store:'gallery',key:'nonplain-record',record:{bad:new Date(0)},refs}
 ],existing:{version:1,entries:[]},now:Date.now(),cryptoProvider:webcrypto});
 A.equal(mixedPlan.additions.length,1);
 A.deepEqual(mixedPlan.unresolved.map(x=>x.reason).sort(),['LEGACY_RECORD_INVALID','LEGACY_RECORD_INVALID','LEGACY_RECORD_INVALID','LEGACY_RECORD_TOO_LARGE']);
 await A.rejects(()=>M.plan({namespace:'m151-boundary',rows:[{store:'gallery',key:'valid-record',record:{payload:'small'},refs}],existing:{version:1,entries:[]},now:Date.now(),cryptoProvider:{}}),/MIGRATION_SHA256_UNAVAILABLE/);
 console.log('PASS malformed and oversized legacy records are isolated; environment failures still stop the plan');

 const legacyEnvelope=fixture();const oldRow={version:1,taskId,taskCreatedAt:createdAt,engineId:'old-engine',resultId:'old-evidence',evidenceId:'old-evidence-id',assetId:'asset:sha256:'+'b'.repeat(64),sha256:'b'.repeat(64),byteLength:1234,format:'JPEG',method:'fetch-bytes-sha256-v1',width:2000,height:1500,status:'verified-large',candidateUrl:'https://legacy.example/original.jpg',finalUrl:'https://legacy.example/final.jpg',previewUrl:'https://legacy.example/preview.jpg',sourceUrl:'https://legacy.example/page',verifiedAt:Date.now(),identity:{...refs,assetId:'asset:sha256:'+'b'.repeat(64)}};
 legacyEnvelope.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[oldRow]};
 const ledger=await Q.readPhotoEvidenceLedger(legacyEnvelope.storage);
 A.equal(ledger.legacyFormat,true);A.equal(ledger.total,1);A.deepEqual(legacyEnvelope.data[Q.PHOTO_EVIDENCE_KEY],{version:1,entries:[oldRow]});
 const lp=await R.planMigration(legacyEnvelope.storage);A.ok(lp.mapped>=1);A.equal(legacyEnvelope.data[Q.PHOTO_EVIDENCE_KEY].version,1);
 console.log('PASS M151 legacy ledger envelope read-only; original rows preserved');
 // Historical asset filter was lost when the canonical evidence ledger was introduced.
 const filtered=fixture(),second=Q.photoEvidenceRecord(filtered.verified,{url:filtered.record.candidateUrl,width:filtered.record.width,height:filtered.record.height,status:filtered.record.status,byteEvidence:{...filtered.verified.originalByteEvidence,sha256:'c'.repeat(64)}},{taskId,createdAt});
 filtered.data[Q.PHOTO_EVIDENCE_KEY].records.push(second);
 const originalLedger=structuredClone(filtered.data);
 A.equal((await Q.readPhotoEvidenceLedger(filtered.storage,{assetId:filtered.record.assetId})).total,1);
 A.equal((await Q.readPhotoEvidenceLedger(filtered.storage,{taskId,assetId:second.assetId})).entries[0].evidenceId,second.evidenceId);
 A.equal((await Q.readPhotoEvidenceLedger(filtered.storage,{taskId:'foreign',assetId:second.assetId})).total,0);
 A.equal((await Q.readPhotoEvidenceLedger(filtered.storage,{assetId:'asset:sha256:'+'d'.repeat(64)})).total,0);
 await A.rejects(()=>Q.readPhotoEvidenceLedger(filtered.storage,{assetId:'sha256:bad'}),/资产/);
 A.equal((await Q.readPhotoEvidenceLedger(legacyEnvelope.storage,{assetId:oldRow.assetId})).total,1);
 A.equal((await Q.readPhotoEvidenceLedger(legacyEnvelope.storage,{assetId:filtered.record.assetId})).total,0);
 A.deepEqual(filtered.data,originalLedger);A.equal(filtered.runWrites(),0);
 console.log('PASS exact task/asset combined filter and read-only legacy envelope');
 const html=fs.readFileSync(require.resolve('../resource/hub.html'),'utf8'),hub=fs.readFileSync(require.resolve('../resource/hub.js'),'utf8');
 A.match(html,/id="photoEvidenceAssetFilter"/);
 const a=hub.indexOf('async function refreshPhotoEvidenceLedger(){'),b=hub.indexOf("if($('photoEvidenceRefresh'))",a);
 A.ok(a>=0&&b>a);
 const inputs={photoEvidenceTaskFilter:{value:taskId},photoEvidenceAssetFilter:{value:second.assetId}};let rendered;
 const refresh=new Function('$','JingSouGalleryQuality','chrome','renderPhotoEvidenceLedger',hub.slice(a,b)+';return refreshPhotoEvidenceLedger;')(id=>inputs[id],Q,{storage:{local:filtered.storage}},result=>rendered=result);
 A.equal((await refresh()).total,1);A.equal(rendered.entries[0].assetId,second.assetId);
 A.match(html,/id="photoEvidencePanel"/);A.match(html,/id="photoEvidenceMigrationPlan"/);A.match(html,/id="photoEvidenceMigrationCommit"/);
 A.match(html,/identity-migration\.js/);A.match(html,/photo-evidence-reconcile\.js/);
 A.match(hub,/JingSouPhotoEvidenceReconcile\.planMigration/);A.match(hub,/JingSouPhotoEvidenceReconcile\.commitMigration/);
 console.log('PASS Resource Hub exposes historical identity preview, explicit commit and read-only evidence view');
 for(const entry of [null,{bad:true}]){
  const storage={get:async key=>key===null?{[Q.PHOTO_EVIDENCE_KEY]:{version:1,entries:[entry]}}:{}};
  await A.rejects(()=>R.read(storage),/照片证据记录字段无效/);
 }
 console.log('PASS malformed legacy ledger cannot report a consistent empty audit');

 // Actual gallery write path, with cancellation injected at the final backup
 // read and receipt mutations injected during lock acquisition.
 for(const alias of [false,true])for(const cancelled of [false,true]){
  const f=fixture(),key='galleryTask:'+taskId;
  if(alias)f.data.extractedImages=structuredClone(f.data[key]);
  let active=true;const get=f.storage.get.bind(f.storage);
  f.storage.get=async keys=>{const result=await get(keys);if(cancelled&&Array.isArray(keys))active=false;return result;};
  const before=structuredClone(f.data);
  const result=await Q.commitGalleryEvidence(f.storage,f.locks,{taskId,createdAt,current:()=>active,acceptSnapshot:()=>true,transform:rows=>rows.map((r,i)=>i? r:{...r,sourceText:'updated'})});
  A.equal(result===null,cancelled);A.equal(f.runWrites(),cancelled?0:1);
  if(cancelled)A.deepEqual(f.data,before);
 }
 for(const changed of [false,true]){
  const f=fixture(),key='galleryTask:'+taskId;
  f.data[Q.PHOTO_EVIDENCE_KEY]={schema:1,records:[]};
  const receipt=structuredClone(f.record),expected=receipt.verifiedAt;
  let release,entered;const wait=new Promise(r=>release=r),reached=new Promise(r=>entered=r);
  const locks={request:async(_key,fn)=>{entered();await wait;return fn();}};
  const pending=Q.commitGalleryEvidence(f.storage,locks,{taskId,createdAt,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[receipt]});
  await reached;if(changed)receipt.verifiedAt=expected-1;release();
  const result=await pending;
  A.ok(result);A.equal(f.runWrites(),1);A.equal(f.data[Q.PHOTO_EVIDENCE_KEY].records[0].verifiedAt,expected);
  A.equal(f.data[key].images[0].photoEvidenceSyncStatus,'synced');
 }
 console.log('PASS final gallery backup read cancellation and receipt invocation snapshots (6 cases)');
 console.log('PASS M151 identity compatibility: 6 focused groups plus gallery write fences');
})().catch(e=>{console.error(e);process.exitCode=1;});
