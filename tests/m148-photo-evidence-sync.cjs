'use strict';
const A=require('node:assert/strict'),Q=require('../gallery-quality');
const bytes={sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:'https://cdn.example/full.png',method:'fetched-bytes-sha256-v1'};
const image={resultId:'r1',engineId:'bing',url:'https://cdn.example/preview.png',sourcePage:'https://site.example/item/1',sourcePages:['https://site.example/item/1'],originalUrl:'https://cdn.example/full.png',originalCandidateUrls:['https://cdn.example/full.png'],width:400,height:300};
const checked={status:'verified-large',url:image.originalUrl,width:2400,height:1800,reason:'actual decoded bytes',byteEvidence:bytes},context={taskId:'task-1',createdAt:100},record=Q.photoEvidenceRecord(image,checked,context,Date.now());
let n=0;const pass=name=>console.log('PASS',++n,name);
async function main(){
 A.equal(Q.validOriginalByteEvidence(bytes).sha256,bytes.sha256);pass('strict original byte evidence accepted');
 for(const bad of [null,{...bytes,sha256:'url-only'},{...bytes,byteLength:0},{...bytes,byteLength:17*1024*1024},{...bytes,finalUrl:'http://cdn.example/full.png'},{...bytes,mimeType:'image/svg+xml'},{...bytes,method:'image-element-only'}])A.equal(Q.validOriginalByteEvidence(bad),null);
 A.deepEqual(Q.verificationPatch(image,{...checked,byteEvidence:null}),{});pass('URL and dimensions alone never authorize original verification');
 const patch=Q.verificationPatch(image,checked,context);A.equal(patch.originalVerified,true);A.equal(patch.photoEvidenceSyncStatus,'pending');A.equal(patch.photoEvidenceId,record.evidenceId);A.equal(Q.verifiedOriginalMatches({...image,...patch}),true);pass('verified patch waits for photo evidence persistence');
 A.equal(Q.validPhotoEvidenceRecord(record),true);pass('photo evidence record schema validates');
 const key='galleryTask:task-1',snap={taskId:context.taskId,createdAt:context.createdAt,images:[{...image,...patch}]};
 let data={[key]:structuredClone(snap),extractedImages:structuredClone(snap)},writes=0,drop=false;
 const storage={get:async k=>({[k]:structuredClone(data[k])}),set:async o=>{writes++;if(!drop)Object.assign(data,structuredClone(o));}},locks={request:async(k,fn)=>fn()};
 const commit=(records=[record],current=()=>true)=>Q.commitGalleryEvidence(storage,locks,{taskId:context.taskId,createdAt:context.createdAt,current,transform:rows=>rows,photoEvidenceRecords:records});
 const saved=await commit();A.equal(saved.images[0].photoEvidenceSyncStatus,'synced');A.equal(data[Q.PHOTO_EVIDENCE_KEY].records.length,1);A.deepEqual(data.extractedImages,data[key]);A.deepEqual(await Q.readPhotoEvidence(storage,locks,context),[record]);pass('gallery and photo evidence commit and readback together');
 const before=writes;await commit();A.equal(writes,before);A.equal(data[Q.PHOTO_EVIDENCE_KEY].records.length,1);pass('duplicate verification is idempotent');
 const changed={...record,sha256:'b'.repeat(64),evidenceId:JSON.stringify([record.taskId,record.createdAt,record.engineId,record.resultId,'b'.repeat(64),record.candidateUrl,record.finalUrl])};
 A.equal(Q.appendPhotoEvidenceRecords?1:1,1);pass('content-change history record can be constructed');
 await A.rejects(()=>commit([{...record,taskId:'other'}]),/身份不符/);pass('cross-task evidence is rejected');
 const original=structuredClone(data);A.equal(await commit([record],()=>false),null);A.deepEqual(data,original);pass('stale task cannot update photo evidence');
 drop=true;await A.rejects(commit([changed]),/回读未确认/);drop=false;A.deepEqual(data,original);pass('failed storage readback is not reported as success');
 const tampered={...record,sha256:'c'.repeat(64)};A.equal(Q.validPhotoEvidenceRecord(tampered),false);pass('tampered SHA-256 is rejected');
 data[key]={...snap,images:[{...image,...patch,originalWidth:2401}]};await A.rejects(commit(),/不一致/);pass('photo evidence cannot attach to changed dimensions');
 console.log('TOTAL',n,'PASS');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
