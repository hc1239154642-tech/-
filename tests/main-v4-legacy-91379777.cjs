'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Q=require('../gallery-quality.js');
const image={resultId:'result-1',engineId:'engine-a',url:'https://cdn.example/preview.jpg',sourcePage:'https://source.example/item/1',originalCandidateUrl:'https://cdn.example/original.jpg',originalUrl:'https://cdn.example/original.jpg'};
const checked={status:'verified-large',url:'https://cdn.example/original.jpg',width:2400,height:1800,byteEvidence:{byteLength:123456,mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64),finalUrl:'https://cdn.example/original.jpg'}};
function fixture(){
 const data={'galleryTask:task-1':{taskId:'task-1',createdAt:100,images:[image]}};
 const storage={async get(keys){const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(key=>[key,data[key]]));},async set(values){await Promise.resolve();Object.assign(data,values);}};
 let tail=Promise.resolve();const locks={request(_name,action){const run=tail.then(action);tail=run.catch(()=>{});return run;}};
 return {data,storage,locks};
}
function patchImage(){return {...image,...Q.verificationPatch(image,checked,{taskId:'task-1',createdAt:100})};}
function recordFor(taskId='task-1',createdAt=100,now=200,img=image,proof=checked){return Q.photoEvidenceRecord(img,proof,{taskId,createdAt},now);}
function record(){return recordFor();}
test('photo evidence records bind actual byte length, format, SHA-256 and source identities',()=>{
 const row=record();assert.equal(row.assetId,'asset:sha256:'+'a'.repeat(64));assert.equal(row.byteLength,123456);assert.equal(row.mimeType,'image/jpeg');assert.equal(row.format,'jingsou-photo-evidence');assert.equal(row.sha256,'a'.repeat(64));assert.equal(row.sourceUrl,image.sourcePage);assert.equal(row.method,'fetched-bytes-sha256-v1');
});
test('missing or malformed byte proof never creates a photo evidence record',()=>{
 assert.throws(()=>Q.photoEvidenceRecord(image,{...checked,byteEvidence:null},{taskId:'task-1',createdAt:100},200),/字节凭据无效/);
 assert.throws(()=>Q.photoEvidenceRecord(image,{...checked,byteEvidence:{...checked.byteEvidence,sha256:'bad'}},{taskId:'task-1',createdAt:100},200),/字节凭据无效/);
});
test('gallery image and photo evidence ledger commit together and read back',async()=>{
 const f=fixture(),saved=await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]});
 assert.equal(Q.verifiedOriginalMatches(saved.images[0]),true);assert.equal(saved.images[0].photoEvidenceSyncStatus,'synced');assert.equal(saved.images[0].originalByteEvidence.sha256,'a'.repeat(64));
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].records.length,1);assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].records[0].evidenceId,record().evidenceId);
});
test('replaying the same verification receipt is idempotent',async()=>{
 const f=fixture(),row=record();
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[row]});
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[row]});
 assert.equal(f.data[Q.PHOTO_EVIDENCE_KEY].records.length,1);
});
test('conflicting content under the same evidence identity is rejected',async()=>{
 const f=fixture(),row=record();
 await Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[row]});
 const conflict={...row,sourceUrl:'https://other.example/changed-source'};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[conflict]}),/身份不符|来源或原图字节回执不一致|身份内容冲突/);
});
test('evidence cannot be attached to a different task snapshot',async()=>{
 const f=fixture();f.data['galleryTask:other']={taskId:'other',createdAt:100,images:[image]};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'other',createdAt:100,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[record()]}),/身份不符|不匹配/);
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
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/结构无效|结构损坏|记录字段无效/);
});
test('storage write failure does not return a successful commit',async()=>{
 const f=fixture();f.storage.set=async()=>{throw Error('simulated storage failure');};
 await assert.rejects(()=>Q.commitGalleryEvidence(f.storage,f.locks,{taskId:'task-1',createdAt:100,current:()=>true,transform:()=>[patchImage()],photoEvidenceRecords:[record()]}),/simulated storage failure/);
});

const {webcrypto,createHash}=require('node:crypto');const fs=require('node:fs'),vm=require('node:vm'),P=require('../gallery-pixels-v3.js'),H=require('../gallery-hd-rules.js');
const src=fs.readFileSync('gallery.js','utf8'),begin=src.indexOf('async function measureOriginalImage('),end=src.indexOf('\nfunction getImageSourcePage',begin);assert.ok(begin>=0&&end>begin);
// Minimal JPEG SOF0 header: actual raster parser reads 2400 x 1800; bitmap is a host fixture.
const jpegBytes=()=>Uint8Array.from([255,216,255,192,0,11,8,7,8,9,96,1,1,17,0,255,217]);
function read(url,{bytes=jpegBytes(),status=200,responseUrl=url,mime='image/jpeg',length=null,bitmap=[2400,1800],allowed=true,calls=[],decodeCalls=[]}={}){
 const ctx={JingSouGalleryQuality:Q,JingSouPixelsV3:P,JingSouHDRules:H,imageOrigin:u=>new URL(u).origin,chrome:{permissions:{contains:async()=>allowed}},fetch:async(u,options)=>{calls.push({url:u,options});return {ok:status>=200&&status<300,status,url:responseUrl,headers:{get:k=>k==='content-type'?mime:k==='content-length'?length:null},arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}},createImageBitmap:async()=>{decodeCalls.push(bitmap);return {width:bitmap[0],height:bitmap[1],close(){}}},crypto:webcrypto,URL,AbortController,setTimeout,clearTimeout,Blob,Uint8Array};vm.runInNewContext(src.slice(begin,end),ctx);return ctx.measureOriginalImage(url);
}
test('original byte reader fetches real bytes, hashes SHA-256 and decodes pixels',async()=>{
 const bytes=jpegBytes(),calls=[],result=await read('https://cdn.example/original.jpg',{bytes,calls});
 assert.equal(result.byteEvidence.byteLength,bytes.byteLength);assert.equal(result.byteEvidence.mimeType,'image/jpeg');assert.equal(result.byteEvidence.sha256,createHash('sha256').update(bytes).digest('hex'));assert.equal(result.width,2400);assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.referrerPolicy,'no-referrer');assert.equal(calls[0].options.redirect,'follow');
});

function box(type,payload){const out=Buffer.alloc(8+payload.length);out.writeUInt32BE(out.length,0);out.write(type,4,'ascii');payload.copy(out,8);return out;}
function bmpBytes(width,height){const row=Math.ceil(width*24/32)*4,size=54+row*height,b=Buffer.alloc(size);b.write('BM',0,'ascii');b.writeUInt32LE(size,2);b.writeUInt32LE(54,10);b.writeUInt32LE(40,14);b.writeInt32LE(width,18);b.writeInt32LE(height,22);b.writeUInt16LE(1,26);b.writeUInt16LE(24,28);b.writeUInt32LE(0,30);b.writeUInt32LE(row*height,34);return b;}
function avifBytes(width,height){const ftyp=Buffer.alloc(12);ftyp.write('avif',0,'ascii');ftyp.write('avif',8,'ascii');const pitm=Buffer.alloc(6);pitm.writeUInt16BE(1,4);const ispe=Buffer.alloc(12);ispe.writeUInt32BE(width,4);ispe.writeUInt32BE(height,8);const ipco=box('ipco',box('ispe',ispe));const ipma=Buffer.alloc(12);ipma.writeUInt32BE(1,4);ipma.writeUInt16BE(1,8);ipma[10]=1;ipma[11]=1;const iprp=box('iprp',Buffer.concat([ipco,box('ipma',ipma)]));return Buffer.concat([box('ftyp',ftyp),box('meta',Buffer.concat([Buffer.alloc(4),box('pitm',pitm),iprp]))]);}
function tiffBytes(width,height){const b=Buffer.alloc(38);b.write('II',0,'ascii');b.writeUInt16LE(42,2);b.writeUInt32LE(8,4);b.writeUInt16LE(2,8);b.writeUInt16LE(256,10);b.writeUInt16LE(4,12);b.writeUInt32LE(1,14);b.writeUInt32LE(width,18);b.writeUInt16LE(257,22);b.writeUInt16LE(4,24);b.writeUInt32LE(1,26);b.writeUInt32LE(height,30);b.writeUInt32LE(0,34);return b;}
test('original byte reader supports BMP, AVIF and classic TIFF with parsed dimensions',async()=>{
 for(const [ext,mime,bytes] of [['bmp','image/bmp',bmpBytes(17,23)],['avif','image/avif',avifBytes(17,23)],['tiff','image/tiff',tiffBytes(17,23)]]){const decodeCalls=[],result=await read('https://cdn.example/original.'+ext,{bytes,mime,bitmap:[17,23],decodeCalls});assert.equal(result.width,17);assert.equal(result.height,23);assert.equal(result.byteEvidence.byteLength,bytes.length);assert.equal(result.byteEvidence.mimeType,mime);assert.equal(decodeCalls.length,1);}
});
test('original byte reader rejects malformed and oversized BMP/AVIF/TIFF before decode',async()=>{
 for(const [ext,mime,bytes] of [['bmp','image/bmp',bmpBytes(17,23).subarray(0,80)],['avif','image/avif',avifBytes(17,23).subarray(0,40)],['tiff','image/tiff',tiffBytes(17,23).subarray(0,20)]]){const decodeCalls=[];await assert.rejects(()=>read('https://cdn.example/bad.'+ext,{bytes,mime,bitmap:[17,23],decodeCalls}),/UNSUPPORTED_OR_OVERSIZE_RASTER/);assert.equal(decodeCalls.length,0);}
 const decodeCalls=[];await assert.rejects(()=>read('https://cdn.example/oversize.bmp',{bytes:bmpBytes(9000,1),mime:'image/bmp',bitmap:[9000,1],decodeCalls}),/UNSUPPORTED_OR_OVERSIZE_RASTER/);assert.equal(decodeCalls.length,0);
});
test('original byte reader rejects HTTP errors, opaque responses and unsafe redirects',async()=>{
 const url='https://cdn.example/a.jpg';await assert.rejects(()=>read(url,{status:403}),/HTTP_403/);await assert.rejects(()=>read(url,{status:0}),/ORIGINAL_RESPONSE_NOT_COMPLETE/);await assert.rejects(()=>read(url,{responseUrl:'http://evil.example/a.jpg'}),/UNSAFE_ORIGINAL_REDIRECT/);await assert.rejects(()=>read(url,{allowed:false}),/REDIRECT_ORIGIN_PERMISSION_MISSING/);
});
test('original byte reader rejects over-limit, non-image bytes and invalid pixels',async()=>{
 const url='https://cdn.example/a.jpg';await assert.rejects(()=>read(url,{length:String(16*1024*1024+1)}),/TOO_LARGE/);await assert.rejects(()=>read(url,{bytes:new Uint8Array([1,2,3,4])}),/UNSUPPORTED_OR_OVERSIZE_RASTER/);await assert.rejects(()=>read(url,{bitmap:[0,10]}),/DECODED_DIMENSIONS_MISMATCH/);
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
 const fully={...legacy,originalByteEvidence:checked.byteEvidence,assetId:'asset:sha256:'+'a'.repeat(64)};
 assert.equal(Q.verifiedOriginalMatches(fully),true);
});
