'use strict';
const A=require('node:assert/strict'),Q=require('../gallery-quality'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const bytes={sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:'https://cdn.example.com/full.png',method:'fetched-bytes-sha256-v1'};
const image={resultId:'r1',engineId:'bing',url:'https://cdn.example.com/preview.png',sourcePage:'https://site.example.com/item/1',sourcePages:['https://site.example.com/item/1'],originalUrl:'https://cdn.example.com/full.png',originalCandidateUrls:['https://cdn.example.com/full.png'],width:400,height:300};
const checked={status:'verified-large',url:image.originalUrl,width:2400,height:1800,reason:'actual decoded bytes',byteEvidence:bytes},context={taskId:'task-1',createdAt:100},now=Date.now();
const record=Q.photoEvidenceRecord(image,checked,context,now);
const gallerySource=fs.readFileSync('gallery.js','utf8');
const measureStart=gallerySource.indexOf('async function measureOriginalImage('),measureEnd=gallerySource.indexOf('\nfunction getImageSourcePage',measureStart);
A.ok(measureStart>=0&&measureEnd>measureStart,'production byte acquisition function must remain extractable');
let n=0;const pass=name=>console.log('PASS',++n,name);
function byteReader(chunks){
 let index=0,cancelled=false;
 return {getReader:()=>({read:async()=>index<chunks.length?{done:false,value:chunks[index++]}:{done:true},cancel:async()=>{cancelled=true;}}),wasCancelled:()=>cancelled};
}
function makeResponse({url='https://cdn.example.com/full.png',mime='image/png',contentLength='5',chunks=[new Uint8Array([1,2,3]),new Uint8Array([4,5])],ok=true,status=200}={}){
 const body=byteReader(chunks);
 return {ok,status,url,headers:{get:name=>name==='content-type'?mime:name==='content-length'?contentLength:null},body:body.getReader?{getReader:body.getReader}:null,_body:body};
}
function makeMeasureContext(options={}){
 const calls=[],permissions={allowed:options.allowed!==false,contains:async({origins})=>permissions.allowed&&origins.includes('https://cdn.example.com')};
 const ctx={JingSouGalleryQuality:Q,JingSouPixelsV3:{rasterSize:()=>[2400,1800],rasterMime:()=> 'image/png'},JingSouHDRules:{validDimensions:()=>true},
  imageOrigin:url=>new URL(url).origin,chrome:{permissions},fetch:async(url,init)=>{calls.push({url,init});return (options.response||makeResponse)();},
  createImageBitmap:async()=>({width:options.bitmapWidth||2400,height:options.bitmapHeight||1800,close(){ctx.bitmapClosed=true;}}),
  Blob,AbortController,setTimeout,clearTimeout,crypto:webcrypto,Uint8Array,URL};
 vm.runInNewContext(gallerySource.slice(measureStart,measureEnd),ctx);
 return {ctx,calls,permissions};
}
async function testActualByteAcquisition(){
 const {ctx,calls}=makeMeasureContext(),result=await ctx.measureOriginalImage('https://cdn.example.com/full.png');
 const expected=createHash('sha256').update(Buffer.from([1,2,3,4,5])).digest('hex');
 A.equal(result.width,2400);A.equal(result.height,1800);A.equal(result.byteEvidence.sha256,expected);A.equal(result.byteEvidence.byteLength,5);A.equal(result.byteEvidence.finalUrl,'https://cdn.example.com/full.png');A.equal(result.byteEvidence.method,'fetched-bytes-sha256-v1');
 A.equal(calls.length,1);A.equal(calls[0].init.credentials,'omit');A.equal(calls[0].init.referrerPolicy,'no-referrer');A.equal(calls[0].init.redirect,'follow');A.equal(calls[0].init.cache,'no-store');A.equal(ctx.bitmapClosed,true);pass('production byte acquisition hashes the exact fetched stream and verifies decoded dimensions');
 const partial=makeMeasureContext({response:()=>makeResponse({status:206})});await A.rejects(()=>partial.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/ORIGINAL_RESPONSE_NOT_COMPLETE/);A.equal(partial.calls.length,1);pass('HTTP 206 partial content cannot be promoted into complete original-image SHA-256 evidence');
 const noContent=makeMeasureContext({response:()=>makeResponse({status:204,ok:true})});await A.rejects(()=>noContent.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/ORIGINAL_RESPONSE_NOT_COMPLETE/);pass('HTTP 204 empty success cannot create original-image evidence');
 const mismatchedMime=makeMeasureContext({response:()=>makeResponse({mime:'image/jpeg'})});await A.rejects(()=>mismatchedMime.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/ORIGINAL_MIME_SIGNATURE_MISMATCH/);pass('PNG bytes paired with image/jpeg response MIME are rejected before byte evidence creation');
 const badMime=makeMeasureContext({response:()=>makeResponse({mime:'text/html'})});await A.rejects(()=>badMime.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/NOT_RASTER_IMAGE/);pass('HTML masquerading as an original image is rejected');
 const denied=makeMeasureContext({allowed:false});await A.rejects(()=>denied.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/REDIRECT_ORIGIN_PERMISSION_MISSING/);pass('final redirect origin without host permission is rejected');
 const badRedirect=makeMeasureContext({response:()=>makeResponse({url:'http://127.0.0.1/private.png'})});await A.rejects(()=>badRedirect.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/UNSAFE_ORIGINAL_REDIRECT/);pass('unsafe final redirect cannot produce byte evidence');
 const oversized=makeMeasureContext({response:()=>makeResponse({contentLength:String(17*1024*1024)})});await A.rejects(()=>oversized.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/TOO_LARGE/);pass('oversized original response is rejected before evidence creation');
 const mismatch=makeMeasureContext({bitmapWidth:2399});await A.rejects(()=>mismatch.ctx.measureOriginalImage('https://cdn.example.com/full.png'),/DECODED_DIMENSIONS_MISMATCH/);A.equal(mismatch.ctx.bitmapClosed,true);pass('decoded dimensions must match raster-header dimensions and bitmap is closed');
}
async function main(){
 A.equal(Q.validOriginalByteEvidence(bytes).sha256,bytes.sha256);pass('strict original byte evidence accepted');
 for(const bad of [null,{...bytes,sha256:'url-only'},{...bytes,byteLength:0},{...bytes,byteLength:17*1024*1024},{...bytes,finalUrl:'http://cdn.example.com/full.png'},{...bytes,mimeType:'image/svg+xml'},{...bytes,method:'image-element-only'}])A.equal(Q.validOriginalByteEvidence(bad),null);
 A.deepEqual(Q.verificationPatch(image,{...checked,byteEvidence:null}),{});pass('URL and dimensions alone never authorize original verification');
 const patch=Q.verificationPatch(image,checked,context);A.equal(patch.originalVerified,true);A.equal(patch.photoEvidenceSyncStatus,'pending');A.equal(patch.photoEvidenceId,record.evidenceId);A.equal(Q.verifiedOriginalMatches({...image,...patch}),true);pass('verified patch waits for photo evidence persistence');
 A.equal(Q.validPhotoEvidenceRecord(record),true);
 A.equal(Q.validPhotoEvidenceRecord({...record,sourcePages:[...record.sourcePages,record.sourcePages[0]]}),false,'duplicate source-page provenance must be rejected');
 A.equal(Q.validPhotoEvidenceRecord({...record,sourcePages:[]}),false,'primary source page must be present in sourcePages');
 const sourceLess=Q.photoEvidenceRecord({...image,sourcePage:'',sourcePages:['https://other.example/page/1']},{...checked,byteEvidence:bytes},context);
 A.deepEqual(sourceLess.sourcePages,['https://other.example/page/1'],'empty sourcePage must not poison otherwise valid secondary provenance');
 A.equal(Q.validPhotoEvidenceRecord(sourceLess),true);
 pass('historical provenance uniqueness and primary source membership, with secondary-only evidence');
A.equal(record.version,2);A.equal(record.searchTaskId,context.taskId);A.equal(record.galleryId,context.taskId);A.equal(record.galleryItemId,record.identity);A.equal(record.engineRunId,JSON.stringify([context.taskId,image.engineId]));A.equal(record.assetId,'asset:sha256:'+bytes.sha256);A.equal(record.verificationId,'verification:'+record.evidenceId);A.equal(record.sourceUrl,image.sourcePage);A.ok(record.sourceId);const legacy={...record,version:1};for(const key of ['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','verificationId','sourceId','sourceUrl'])delete legacy[key];A.equal(Q.validPhotoEvidenceRecord(legacy),true);const legacyStorage={get:async key=>({[key]:{schema:1,records:[legacy]}})},legacyLocks={request:async(_key,fn)=>fn()};const migrated=await Q.readPhotoEvidence(legacyStorage,legacyLocks,{taskId:context.taskId,createdAt:context.createdAt});A.equal(migrated[0].version,2);A.equal(migrated[0].assetId,record.assetId);A.equal(migrated[0].galleryItemId,record.galleryItemId);pass('cross-module identities validate and legacy evidence upgrades without identity loss');
 const key='galleryTask:task-1',snap={taskId:context.taskId,createdAt:context.createdAt,images:[{...image,...patch}]};
 let data={[key]:structuredClone(snap),extractedImages:structuredClone(snap)},writes=0,drop=false;
 const storage={get:async keys=>{const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])]));},set:async o=>{writes++;if(!drop)Object.assign(data,structuredClone(o));},remove:async keys=>{for(const k of (Array.isArray(keys)?keys:[keys]))delete data[k];}},locks={request:async(k,fn)=>fn()};
 const commit=(records=[record],current=()=>true)=>Q.commitGalleryEvidence(storage,locks,{taskId:context.taskId,createdAt:context.createdAt,current,transform:rows=>rows,photoEvidenceRecords:records});
 const saved=await commit();A.equal(saved.galleryWriteRevision,1,'photo evidence commits advance the shared gallery revision');A.equal(saved.images[0].photoEvidenceSyncStatus,'synced');A.equal(saved.images[0].assetId,record.assetId);A.equal(saved.images[0].galleryItemId,record.galleryItemId);A.equal(saved.images[0].verificationId,record.verificationId);A.equal(saved.images[0].searchTaskId,context.taskId);A.equal(data[Q.PHOTO_EVIDENCE_KEY].records.length,1);A.deepEqual(data.extractedImages,data[key]);A.deepEqual(await Q.readPhotoEvidence(storage,locks,context),[record]);pass('gallery and photo evidence commit and readback together');
 const syncedImage=saved.images[0];
 A.equal(Q.photoEvidenceMatchesImage(syncedImage,record,context),true,'download certification requires exact persisted source receipt');
 A.equal(Q.photoEvidenceMatchesImage({...syncedImage,sourcePage:'https://site.example.com/other'},record,context),false,'source page drift invalidates the persisted receipt');
 A.equal(Q.photoEvidenceMatchesImage({...syncedImage,sourceId:'wrong-source'},record,context),false,'canonical source identity drift invalidates the persisted receipt');
 A.equal(Q.photoEvidenceMatchesImage({...syncedImage,originalVerificationStatus:'verified-below-threshold'},record,context),false,'verification decision drift invalidates the persisted receipt');
 A.equal(Q.photoEvidenceMatchesImage(syncedImage,{...record,createdAt:101},context),false,'gallery generation drift invalidates the persisted receipt');
 const downloadEvidence=await Q.readGalleryDownloadEvidence(storage,locks,{...context,current:()=>true});
 A.equal(downloadEvidence.snapshot.createdAt,context.createdAt);A.deepEqual(downloadEvidence.photoEvidence,[record]);
 A.equal(await Q.readGalleryDownloadEvidence(storage,locks,{...context,current:()=>false}),null,'stale task cannot read download evidence');
 pass('download evidence snapshot joins gallery generation and canonical source receipt under the gallery lock');
 const preserved=Q.preserveGalleryEvidence({...context,images:[image]},saved).images[0];
 const identityFields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'];
 for(const k of identityFields)A.deepEqual(preserved[k],record[k]);A.equal(preserved.photoEvidenceSyncStatus,'synced');
 const incomplete={...saved.images[0]};delete incomplete.verificationId;
 const incompleteRefresh=Q.preserveGalleryEvidence({...context,images:[image]},{...saved,images:[incomplete]}).images[0];A.equal(incompleteRefresh.photoEvidenceSyncStatus,'pending');A.equal(incompleteRefresh.verificationId,undefined);
 const wrong={...saved.images[0],verificationId:'wrong'};const wrongRefresh=Q.preserveGalleryEvidence({...context,images:[image]},{...saved,images:[wrong]}).images[0];A.equal(wrongRefresh.photoEvidenceSyncStatus,'pending');A.equal(wrongRefresh.verificationId,undefined);
 const other=Q.retainAudit(image,saved.images[0],{...context,createdAt:101});A.equal(other.photoEvidenceId,'');A.equal(other.photoEvidenceSyncStatus,'pending');
 pass('progressive publication retains the exact synced canonical receipt and never inherits incomplete or foreign approval');

 const before=writes;await commit();A.equal(writes,before);A.equal(data[Q.PHOTO_EVIDENCE_KEY].records.length,1);pass('duplicate verification is idempotent');
 const savedBeforeIdentityConflict=structuredClone(data);data[key].images[0].galleryItemId='wrong-gallery-item';await A.rejects(()=>commit([record]),/跨模块身份/);data=savedBeforeIdentityConflict;pass('conflicting asset identity cannot be silently rebound');
 const changedBytes={...bytes,sha256:'b'.repeat(64)};
 const changedChecked={...checked,byteEvidence:changedBytes};
 const changedRecord=Q.photoEvidenceRecord(image,changedChecked,context,now);
 const changedPatch=Q.verificationPatch(image,changedChecked,context);
 data[key]={...data[key],images:[{...data[key].images[0],...changedPatch}]};
 const second=await commit([changedRecord]);A.equal(second.galleryWriteRevision,2,'each changed evidence transaction advances the shared gallery revision exactly once');A.equal(second.images[0].photoEvidenceSyncStatus,'synced');A.equal(data[Q.PHOTO_EVIDENCE_KEY].records.length,2);pass('changed image bytes append a traceable evidence version');
 await A.rejects(()=>commit([{...record,taskId:'other'}]),/身份不符/);pass('cross-task evidence is rejected');
 const original=structuredClone(data);A.equal(await commit([changedRecord],()=>false),null);A.deepEqual(data,original);pass('stale task cannot update photo evidence');
 const changedAgain={...changedBytes,sha256:'c'.repeat(64)};
 const thirdChecked={...checked,byteEvidence:changedAgain};
 const thirdRecord=Q.photoEvidenceRecord(image,thirdChecked,context,now);
 const thirdPatch=Q.verificationPatch(image,thirdChecked,context);
 data[key]={...data[key],images:[{...data[key].images[0],...thirdPatch}]};
 const beforeFailedWrite=structuredClone(data);
 drop=true;await A.rejects(commit([thirdRecord]),/未确认/);drop=false;A.deepEqual(data,beforeFailedWrite);pass('failed storage readback is not reported as success');
 const partialBefore=structuredClone(data);let failAfterFirstWrite=true;
 const partialStorage={get:async keys=>{const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])]));},
  set:async values=>{if(failAfterFirstWrite){failAfterFirstWrite=false;const first=Object.keys(values)[0];data[first]=structuredClone(values[first]);throw Error('SIMULATED_PARTIAL_WRITE');}Object.assign(data,structuredClone(values));},
  remove:async keys=>{for(const k of (Array.isArray(keys)?keys:[keys]))delete data[k];}};
 await A.rejects(()=>Q.commitGalleryEvidence(partialStorage,locks,{taskId:context.taskId,createdAt:context.createdAt,current:()=>true,transform:rows=>rows,photoEvidenceRecords:[thirdRecord]}),/SIMULATED_PARTIAL_WRITE/);
 A.deepEqual(data,partialBefore);pass('partial multi-key commit is compensated back to the exact pre-commit snapshot');
 const tampered={...record,sha256:'c'.repeat(64)};A.equal(Q.validPhotoEvidenceRecord(tampered),false);pass('tampered SHA-256 is rejected');
 data[key]={...snap,images:[{...image,...patch,originalWidth:2401}]};await A.rejects(commit(),/不一致/);pass('photo evidence cannot attach to changed dimensions');
 await testActualByteAcquisition();
 console.log('TOTAL',n,'PASS');
}
main().catch(error=>{console.error(error);process.exitCode=1;});


async function candidateIdentityCases(Q){
 const preview='https://cdn.example.com/preview.png',original='https://cdn.example.com/full.png',base={url:preview,resultId:'r',engineId:'bing',width:400,height:300};
 const bytes={byteLength:2048,sha256:'a'.repeat(64),mimeType:'image/png',method:'fetched-bytes-sha256-v1',finalUrl:original};
 const checked={status:'verified-large',url:original,width:2400,height:1800,byteEvidence:bytes};
 const img={...base,originalCandidateUrl:original};
 const cases=[
 ['preview uppercase/default-port alias',()=>Q.candidates({...base,originalCandidateUrl:'https://CDN.example.com:443/preview.png'}).length===0],
 ['preview fragment alias',()=>Q.candidates({...base,originalCandidateUrl:preview+'#fragment'}).length===0],
 ['candidate aliases deduplicated',()=>JSON.stringify(Q.candidates({...img,originalCandidateUrls:['https://CDN.example.com:443/full.png',original+'#a']}))===JSON.stringify([original])],
 ['non-string candidate rejected',()=>Q.candidates({...base,originalCandidateUrl:{toString:()=>original}}).length===0],
 ['valid original retained',()=>Q.candidates(img)[0]===original],
 ['redirected preview cannot produce verified probe',async()=>{const v=await Q.verifyCandidates(img,async()=>({width:2400,height:1800,byteEvidence:{...bytes,finalUrl:preview}}));return v.status==='unverified'&&v.attempted===1}],
 ['redirected preview cannot produce verification patch',()=>Object.keys(Q.verificationPatch(img,{...checked,byteEvidence:{...bytes,finalUrl:preview}})).length===0],
 ['stored redirected preview cannot count as verified original',()=>!Q.verifiedOriginalMatches({...img,originalVerified:true,verifiedOriginalUrl:original,originalWidth:2400,originalHeight:1800,originalByteEvidence:{...bytes,finalUrl:preview}})],
 ['valid original probe still verifies',async()=>{const v=await Q.verifyCandidates(img,async()=>({width:2400,height:1800,byteEvidence:bytes}));return v.status==='verified-large'}],
 ['redirect to distinct CDN still allowed',async()=>{const v=await Q.verifyCandidates(img,async()=>({width:2400,height:1800,byteEvidence:{...bytes,finalUrl:'https://other.example.com/full.png'}}));return v.status==='verified-large'}],
 ['preview redirect can fall through to next independent candidate',async()=>{const next='https://cdn.example.com/other.png';const v=await Q.verifyCandidates({...img,originalCandidateUrls:[next]},async url=>({width:2400,height:1800,byteEvidence:{...bytes,finalUrl:url===original?preview:next}}));return v.status==='verified-large'&&v.url===next&&v.attempted===2}]
 ];
 const out=[];for(const [name,fn] of cases){try{out.push({name,pass:!!(await fn())})}catch(e){out.push({name,pass:false,error:String(e.message||e)})}}return out;
}
candidateIdentityCases(Q).then(rows=>{for(const row of rows)console.log(row.pass?'PASS':'FAIL',row.name,row.error||'');A.ok(rows.every(row=>row.pass),'candidate URL identity regression');}).catch(e=>{console.error(e);process.exitCode=1});
