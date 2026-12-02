'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Q=require('../gallery-quality.js');
const image={resultId:'result-1',engineId:'engine-a',url:'https://cdn.example/preview.jpg',sourcePage:'https://source.example/item/1',originalCandidateUrl:'https://cdn.example/original.jpg',originalUrl:'https://cdn.example/original.jpg'};
const checked={status:'verified-large',url:'https://cdn.example/original.jpg',width:2400,height:1800,byteEvidence:{byteLength:123456,format:'JPEG',sha256:'a'.repeat(64),finalUrl:'https://cdn.example/original.jpg'}};
function fixture(){
 const data={'galleryTask:task-1':{taskId:'task-1',createdAt:100,images:[image]}};
 const storage={async get(keys){const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(key=>[key,data[key]]));},async set(values){await Promise.resolve();Object.assign(data,values);}};
 let tail=Promise.resolve();const locks={request(_name,action){const run=tail.then(action);tail=run.catch(()=>{});return run;}};
 return {data,storage,locks};
}
function patchImage(){return {...image,...Q.verificationPatch(image,checked)};}
function recordFor(taskId='task-1',createdAt=100,now=200,img=image,proof=checked){return Q.photoEvidenceRecord(img,proof,{taskId,createdAt},now);}
function record(){return recordFor();}
test('photo evidence records bind actual byte length, format, SHA-256 and source identities',()=>{
 const row=record();assert.equal(row.assetId,'asset:sha256:'+'a'.repeat(64));assert.equal(row.byteLength,123456);assert.equal(row.format,'JPEG');assert.equal(row.sha256,'a'.repeat(64));assert.equal(row.sourceUrl,image.sourcePage);assert.equal(row.method,'fetch-bytes-sha256-v1');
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
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'other',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[record()]}),/不匹配/);
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY],undefined);
});
test('evidence cannot be committed unless the gallery card contains matching byte proof',async()=>{
 const f=fixture(),row=record();
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[row]}),/不一致/);
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY],undefined);
});
test('duplicate gallery identities block evidence sync',async()=>{
 const f=fixture();f.data['galleryTask:task-1'].images=[image,{...image}];
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage(),{...image}],photoEvidenceRecords:[record()]}),/身份不唯一/);
});
test('corrupt evidence ledger is not silently overwritten',async()=>{
 const f=fixture();f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[{bad:true}]};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/结构损坏|记录字段无效/);
});
test('storage write failure does not return a successful commit',async()=>{
 const f=fixture();f.storage.set=async()=>{throw Error('simulated storage failure');};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/simulated storage failure/);
});

const {webcrypto,createHash}=require('node:crypto');
function jpegBytes(){return Uint8Array.from([255,216,255,217]);}
function fakeResponse(bytes,{url='https://cdn.example/original.jpg',status=200,type='cors',length=null}={}){
 return {ok:status>=200&&status<300,status,type,url,headers:{get:name=>name==='content-length'?length:null},blob:async()=>new Blob([bytes],{type:'image/jpeg'})};
}
test('original byte reader fetches real bytes, hashes SHA-256 and decodes pixels',async()=>{
 const bytes=jpegBytes(),calls=[];
 const result=await Q.readOriginalImageBytes('https://cdn.example/original.jpg',{
  fetcher:async(url,options)=>{calls.push({url,options});return fakeResponse(bytes);},
  cryptoProvider:webcrypto,bitmapFactory:async()=>({width:2400,height:1800,close(){}})});
 assert.equal(result.byteLength,bytes.byteLength);assert.equal(result.format,'JPEG');
 assert.equal(result.sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(result.width,2400);assert.equal(calls[0].options.credentials,'omit');
 assert.equal(calls[0].options.referrerPolicy,'no-referrer');assert.equal(calls[0].options.redirect,'follow');
});
test('original byte reader rejects HTTP errors, opaque responses and unsafe redirects',async()=>{
 const bytes=jpegBytes(),base={cryptoProvider:webcrypto,bitmapFactory:async()=>({width:10,height:10,close(){}})};
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,fetcher:async()=>fakeResponse(bytes,{status:403})}),/HTTP_403/);
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,fetcher:async()=>fakeResponse(bytes,{type:'opaque'})}),/OPAQUE/);
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,fetcher:async()=>fakeResponse(bytes,{url:'http://evil.example/a.jpg'})}),/UNSAFE_REDIRECT/);
});
test('original byte reader rejects over-limit, non-image bytes and invalid pixels',async()=>{
 const base={cryptoProvider:webcrypto,bitmapFactory:async()=>({width:10,height:10,close(){}})};
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,maxBytes:1024,fetcher:async()=>fakeResponse(new Uint8Array(1025))}),/TOO_LARGE/);
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,fetcher:async()=>fakeResponse(new Uint8Array([1,2,3,4]))}),/UNSUPPORTED_IMAGE/);
 await assert.rejects(()=>Q.readOriginalImageBytes('https://cdn.example/a.jpg',{...base,fetcher:async()=>fakeResponse(jpegBytes()),bitmapFactory:async()=>({width:0,height:10,close(){}})}),/DIMENSIONS/);
});
test('photo evidence reader returns the same validated ledger to other views',async()=>{
 const f=fixture(),row=record();
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[row]});
 const all=await Q.readPhotoEvidenceLedger(f.storage);
 assert.equal(all.total,1);assert.equal(all.entries[0].assetId,row.assetId);
 const byTask=await Q.readPhotoEvidenceLedger(f.storage,{taskId:'task-1'});
 assert.equal(byTask.total,1);assert.equal(byTask.entries[0].evidenceId,row.evidenceId);
 assert.equal((await Q.readPhotoEvidenceLedger(f.storage,{taskId:'other'})).total,0);
 await assert.rejects(()=>Q.readPhotoEvidenceLedger(f.storage,{assetId:'sha256:bad'}));
});
test('pixel-only legacy records are not classified as verified original bytes',()=>{
 const legacy={...image,originalVerified:true,verifiedOriginalUrl:image.originalCandidateUrl,originalWidth:2400,originalHeight:1800};
 assert.equal(Q.verifiedOriginalMatches(legacy),false);
 const fully={...legacy,originalBytesVerified:true,originalByteLength:123456,originalFormat:'JPEG',originalSha256:'a'.repeat(64),assetId:'asset:sha256:'+'a'.repeat(64),originalBytesVerifiedUrl:image.originalCandidateUrl};
 assert.equal(Q.verifiedOriginalMatches(fully),true);
});
