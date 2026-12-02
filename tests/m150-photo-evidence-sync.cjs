'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Q=require('../gallery-quality.js');
const image={resultId:'result-1',engineId:'engine-a',url:'https://cdn.example/preview.jpg',sourcePage:'https://source.example/item/1',originalCandidateUrl:'https://cdn.example/original.jpg',originalUrl:'https://cdn.example/original.jpg'};
const checked={status:'verified-large',url:'https://cdn.example/original.jpg',width:2400,height:1800,byteEvidence:{byteLength:123456,format:'JPEG',sha256:'a'.repeat(64),finalUrl:'https://cdn.example/original.jpg'}};
function fixture(){
 const data={'galleryTask:task-1':{taskId:'task-1',createdAt:100,images:[image]}};
 const storage={async get(keys){const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(key=>[key,data[key]]));},async set(values){Object.assign(data,values);}};
 const locks={async request(_name,action){return action();}};
 return {data,storage,locks};
}
function patchImage(){return {...image,...Q.verificationPatch(image,checked)};}
function record(){return Q.photoEvidenceRecord(image,checked,{taskId:'task-1',createdAt:100},200);}
test('photo evidence records bind actual byte length, format, SHA-256 and source identities',()=>{
 const row=record();assert.equal(row.assetId,'sha256:'+'a'.repeat(64));assert.equal(row.byteLength,123456);assert.equal(row.format,'JPEG');assert.equal(row.sha256,'a'.repeat(64));assert.equal(row.sourceUrl,image.sourcePage);assert.equal(row.method,'fetch-bytes-sha256-v1');
});
test('missing or malformed byte proof never creates a photo evidence record',()=>{
 assert.equal(Q.photoEvidenceRecord(image,{...checked,byteEvidence:null},{taskId:'task-1',createdAt:100},200),null);
 assert.equal(Q.photoEvidenceRecord(image,{...checked,byteEvidence:{...checked.byteEvidence,sha256:'bad'}},{taskId:'task-1',createdAt:100},200),null);
});
test('gallery image and photo evidence ledger commit together and read back',async()=>{
 const f=fixture(),saved=await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]});
 assert.equal(saved.images[0].originalBytesVerified,true);assert.equal(saved.images[0].originalSha256,'a'.repeat(64));
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].entries.length,1);assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].entries[0].evidenceId,record().evidenceId);
});
test('replaying the same verification receipt is idempotent',async()=>{
 const f=fixture(),row=record();
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[row]});
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[row]});
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].entries.length,1);
});
test('conflicting content under the same evidence identity is rejected',async()=>{
 const f=fixture(),row=record();
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[row]});
 const conflict={...row,sourceUrl:'https://other.example/changed-source'};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[conflict]}),/身份内容冲突/);
});
test('evidence cannot be attached to a different task snapshot',async()=>{
 const f=fixture();f.data['galleryTask:other']={taskId:'other',createdAt:100,images:[image]};
 const result=await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'other',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[record()]});
 assert.equal(result,null);assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY],undefined);
});
test('evidence cannot be committed unless the gallery card contains matching byte proof',async()=>{
 const f=fixture(),row=record();
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[row]}),/不一致/);
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY],undefined);
});
test('duplicate gallery identities block evidence sync',async()=>{
 const f=fixture();f.data['galleryTask:task-1'].images=[image,{...image}];
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage(),{...image}],photoEvidenceRecords:[record()]}),/不匹配/);
});
test('corrupt evidence ledger is not silently overwritten',async()=>{
 const f=fixture();f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[{bad:true}]};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/结构损坏|记录字段无效/);
});
test('storage write failure does not return a successful commit',async()=>{
 const f=fixture();f.storage.set=async()=>{throw Error('simulated storage failure');};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/simulated storage failure/);
});
