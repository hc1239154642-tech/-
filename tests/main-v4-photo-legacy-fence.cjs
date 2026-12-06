'use strict';
const A=require('node:assert/strict'),Q=require('../gallery-quality.js');
const context={taskId:'legacy-gallery-1',createdAt:100};
const original={resultId:'r1',engineId:'bing',url:'https://cdn.example.com/preview.png',sourcePage:'https://site.example.com/item/1',sourcePages:['https://site.example.com/item/1'],originalUrl:'https://cdn.example.com/full.png',width:400,height:300};
const bytes={sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:'https://cdn.example.com/full.png',method:'fetched-bytes-sha256-v1'};
const checked={status:'verified-large',url:original.originalUrl,width:2400,height:1800,byteEvidence:bytes};
const record=Q.photoEvidenceRecord(original,checked,context);
const patch=Q.verificationPatch(original,checked,context);
const legacy={...record,version:1};
for(const field of ['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','verificationId','sourceId','sourceUrl'])delete legacy[field];
A.equal(Q.validPhotoEvidenceRecord(legacy),true);
const key='galleryTask:'+context.taskId;
function fixture(card,prior){
 const snapshot={...context,images:[card]},data={[key]:structuredClone(snapshot),extractedImages:structuredClone(snapshot)};
 if(prior)data[Q.PHOTO_EVIDENCE_KEY]=structuredClone(prior);
 let writes=0;
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])])),set:async values=>{writes++;Object.assign(data,structuredClone(values));},remove:async keys=>{for(const k of (Array.isArray(keys)?keys:[keys]))delete data[k];}};
 const locks={request:async(_key,fn)=>fn()};
 return {data,storage,locks,writes:()=>writes,commit:r=>Q.commitGalleryEvidence(storage,locks,{...context,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[r]})};
}
const card={...original,...patch};
async function main(){
 const cases=[['changed byte length',{...card,originalByteEvidence:{...bytes,byteLength:2049}}],['changed final URL',{...card,originalByteEvidence:{...bytes,finalUrl:'https://cdn.example.com/other.png'}}],['changed MIME',{...card,originalByteEvidence:{...bytes,mimeType:'image/jpeg'}}],['changed source page',{...card,sourcePage:'https://site.example.com/item/2'}],['changed source membership',{...card,sourcePages:[...card.sourcePages,'https://site.example.com/item/3']}],['changed preferred original',{...card,originalCandidateUrl:'https://cdn.example.com/new.png'}],['conflicting asset identity',{...card,assetId:'asset:sha256:'+'b'.repeat(64)}],['conflicting verification identity',{...card,verificationId:'other'}]];
 let failures=[];
 for(const [name,current] of cases){const f=fixture(current),before=structuredClone(f.data);try{await A.rejects(()=>f.commit(record));A.deepEqual(f.data,before);A.equal(f.writes(),0);console.log('PASS reject',name);}catch(e){failures.push(name);console.error('FAIL',name,e.message);}}
 for(const [name,prior] of [['new legacy receipt',undefined],['already persisted legacy receipt',{schema:1,records:[legacy]}]]){
  const oldCard={...card};for(const k of ['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'])delete oldCard[k];
  const f=fixture(oldCard,prior);try{const saved=await f.commit(legacy);const row=saved.images[0];A.equal(row.photoEvidenceSyncStatus,'synced');for(const k of ['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'])A.deepEqual(row[k],record[k],k);A.deepEqual(await Q.readPhotoEvidence(f.storage,f.locks,context),[record]);const count=f.writes();await f.commit(record);A.equal(f.writes(),count);console.log('PASS',name);}catch(e){failures.push(name);console.error('FAIL',name,e.message);}
 }
 A.equal(failures.length,0,failures.join('; '));
 console.log('PASS 10 compatibility and evidence-fence cases');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
