'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Q=require('../gallery-quality.js');
const R=require('../resource/photo-evidence-reconcile.js');
const image={resultId:'result-1',engineId:'engine-a',url:'https://cdn.example/preview.jpg',sourcePage:'https://source.example/item/1',originalCandidateUrl:'https://cdn.example/original.jpg',originalUrl:'https://cdn.example/original.jpg'};
const checked={status:'verified-large',url:'https://cdn.example/original.jpg',width:2400,height:1800,byteEvidence:{byteLength:123456,format:'JPEG',sha256:'a'.repeat(64),finalUrl:'https://cdn.example/original.jpg'}};
function fixture(){const data={'galleryTask:task-1':{taskId:'task-1',createdAt:100,images:[{...image,...Q.verificationPatch(image,checked)}]}};const storage={async get(keys){if(keys===null)return {...data};const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(k=>[k,data[k]]));},async set(values){Object.assign(data,values);}};return {data,storage};}
function record(proof=checked){return Q.photoEvidenceRecord(image,proof,{taskId:'task-1',createdAt:100},200);}
test('dual-read confirms the gallery and authoritative ledger carry the same byte proof',async()=>{
 const f=fixture();f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[record()]};
 const before=JSON.stringify(f.data),out=await R.read(f.storage);
 assert.equal(out.consistent,true);assert.equal(out.galleryVerified,1);assert.equal(out.ledgerEntries,1);
 assert.equal(out.matched,1);assert.equal(out.galleryOnly,0);assert.equal(out.ledgerOnly,0);
 assert.equal(JSON.stringify(f.data),before,'audit must be read-only');
});
test('legacy verified gallery proof without ledger evidence is reported as gallery-only',async()=>{
 const f=fixture(),out=await R.read(f.storage);
 assert.equal(out.galleryVerified,1);assert.equal(out.ledgerEntries,0);assert.equal(out.galleryOnly,1);assert.equal(out.consistent,false);
});
test('canonical evidence without a retained gallery snapshot is reported as ledger-only',async()=>{
 const f=fixture();delete f.data['galleryTask:task-1'];f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[record()]};
 const out=await R.read(f.storage);assert.equal(out.galleryVerified,0);assert.equal(out.ledgerOnly,1);assert.equal(out.consistent,false);
});
test('same gallery item with changed SHA or dimensions is a hard dual-read conflict',async()=>{
 const f=fixture(),changed={...checked,byteEvidence:{...checked.byteEvidence,sha256:'b'.repeat(64)}};
 f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[record(changed)]};
 const out=await R.read(f.storage);assert.equal(out.consistent,false);assert.equal(out.conflicts,1);
});
test('legacy alias of the same task is not double-counted',async()=>{
 const f=fixture();f.data.extractedImages={...f.data['galleryTask:task-1']};
 const out=await R.read(f.storage);assert.equal(out.galleryVerified,1);assert.equal(out.galleryOnly,1);
});
test('pixel-only legacy marker is excluded from byte-verified identity reconciliation',async()=>{
 const f=fixture(),old=f.data['galleryTask:task-1'].images[0];
 f.data['galleryTask:task-1'].images=[{...old,originalBytesVerified:false,originalByteLength:0,originalSha256:'',assetId:''}];
 const out=await R.read(f.storage);assert.equal(out.galleryVerified,0);assert.equal(out.ledgerEntries,0);
});
test('corrupt ledger fails closed and the audit never repairs or overwrites it',async()=>{
 const f=fixture();f.data[Q.PHOTO_EVIDENCE_KEY]={version:1,entries:[{bad:true}]};
 const before=JSON.stringify(f.data);await assert.rejects(()=>R.read(f.storage),/照片证据库结构损坏|照片证据记录字段无效/);
 assert.equal(JSON.stringify(f.data),before);
});
console.log('M151 photo evidence dual-read tests registered');
