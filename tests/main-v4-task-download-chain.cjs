'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../quality-core.js');
const source=fs.readFileSync('tasks.js','utf8');
const gallerySource=fs.readFileSync('gallery.js','utf8');
A.match(gallerySource,/async function rereadGalleryDownloadImages\(/,'retry actions must use the canonical gallery download evidence reader');
A.match(gallerySource,/const fresh=await rereadGalleryDownloadImages\(list\.map\(o=>o\.image\)\)/,'batch retry must re-read source evidence before submission');
A.match(gallerySource,/const \[fresh\]=await rereadGalleryDownloadImages\(\[image\]\)/,'single retry must re-read source evidence before submission');

A.match(gallerySource,/taskId:context\.taskId,taskCreatedAt:context\.createdAt,requestedQuality:selected\.quality/,'single-image download must carry the exact gallery generation');
const start=source.indexOf('function galleryDownloadChain('),end=source.indexOf('function galleryDownloadChainLabel(',start);
A.ok(start>=0&&end>start,'task recovery download-chain helper must remain extractable');
const fn=source.slice(start,end);
const galleryQuality=require('../gallery-quality.js');
const helper=new Function('JingSouQualityCore','JingSouGalleryQuality','globalThis',fn+';return galleryDownloadChain;')(core,galleryQuality,{JingSouQualityCore:core,JingSouGalleryQuality:galleryQuality});
const task={taskId:'gallery-task-1',createdAt:100};
const previewUrl='https://site.example.com/thumb.png',candidateUrl='https://cdn.example.com/original.png';
const byteEvidence={byteLength:64,finalUrl:candidateUrl,mimeType:'image/png',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)};
const image={url:previewUrl,resultId:'result-3',engineId:'google',sourcePage:'https://site.example.com/gallery',sourcePages:['https://site.example.com/gallery'],
 originalCandidateUrls:[candidateUrl],originalCandidateUrl:candidateUrl,verifiedOriginalUrl:candidateUrl,originalVerified:true,
 originalByteEvidence:byteEvidence,originalWidth:4000,originalHeight:3000,originalVerificationStatus:'verified-large',assetId:'',
 photoEvidenceId:'',photoEvidenceSyncStatus:'synced'};
const checked={url:candidateUrl,width:4000,height:3000,status:'verified-large',byteEvidence};
const photoRecord=galleryQuality.photoEvidenceRecord(image,checked,task,Date.now());
image.photoEvidenceId=photoRecord.evidenceId;image.assetId=photoRecord.assetId;
const snapshot={...task,images:[image]};
const row=(id,patch={})=>({id,taskId:task.taskId,taskCreatedAt:task.createdAt,resultId:'result-'+id,sourceEngine:'google',status:'completed',updatedAt:id,bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1,reportedMime:'image/png',previewWidth:10,previewHeight:10,quality:'preview-only',...patch});
const verified=row(1);
const check={...core.checkFile({format:'PNG',width:10,height:10,size:10,sha256:''},verified),downloadId:1};
const rows=[verified,row(2,{quality:'verified-original'}),row(3,{quality:'verified-original',photoEvidenceId:photoRecord.evidenceId,verifiedOriginalSha256:photoRecord.sha256,verifiedOriginalByteLength:photoRecord.byteLength,verifiedOriginalWidth:photoRecord.width,verifiedOriginalHeight:photoRecord.height}),row(4,{fileExists:false}),row(5,{fileExists:undefined}),row(6,{taskCreatedAt:101}),row(7,{quality:'verified-original',photoEvidenceId:photoRecord.evidenceId,verifiedOriginalSha256:'b'.repeat(64),verifiedOriginalByteLength:photoRecord.byteLength,verifiedOriginalWidth:photoRecord.width,verifiedOriginalHeight:photoRecord.height})];
const ledgerSnapshot={rows,checks:[check]};
const result=helper(snapshot,ledgerSnapshot,[photoRecord]);
A.deepEqual(result,{attempts:6,completed:6,diskConfirmed:4,diskMissing:1,diskUnknown:1,verified:1,sourceEvidenceBound:1,sourceEvidenceMissing:2,sourceEvidenceUnverified:1,sourceEvidenceAvailable:true});
A.equal(helper({...snapshot,createdAt:101},ledgerSnapshot,[photoRecord]).attempts,1,'only the exact task generation may be joined');
A.equal(helper({...snapshot,createdAt:0},ledgerSnapshot,[photoRecord]),null,'invalid generation must fail closed');
A.equal(helper(snapshot,ledgerSnapshot,[]).sourceEvidenceBound,0,'an ID without its persisted evidence record is not bound');
A.equal(helper(snapshot,ledgerSnapshot,[]).sourceEvidenceUnverified,1,'an orphan evidence ID is reported as unverified');
A.equal(helper(snapshot,ledgerSnapshot,[],false).sourceEvidenceAvailable,false,'unreadable evidence store must not be reported as an empty valid store');
A.equal(helper(snapshot,ledgerSnapshot,[{...photoRecord,sourcePage:'https://site.example.com/other'}]).sourceEvidenceBound,0,'a source-page mismatch invalidates the evidence binding');
A.equal(helper(snapshot,{rows:[row(9,{quality:'verified-original',photoEvidenceId:photoRecord.evidenceId,verifiedOriginalSha256:photoRecord.sha256,verifiedOriginalByteLength:photoRecord.byteLength,verifiedOriginalWidth:photoRecord.width+1,verifiedOriginalHeight:photoRecord.height})],checks:[]},[photoRecord]).sourceEvidenceBound,0,'verified download dimensions must match the canonical source receipt');
A.equal(helper(snapshot,{rows:[row(11,{quality:'verified-original',photoEvidenceId:photoRecord.evidenceId,verifiedOriginalSha256:photoRecord.sha256,verifiedOriginalByteLength:photoRecord.byteLength-1,verifiedOriginalWidth:photoRecord.width,verifiedOriginalHeight:photoRecord.height})],checks:[]},[photoRecord]).sourceEvidenceBound,0,'verified download byte length must match the canonical source receipt');
A.equal(helper(snapshot,{rows:[row(10,{quality:'preview-only',photoEvidenceId:photoRecord.evidenceId,verifiedOriginalSha256:photoRecord.sha256,verifiedOriginalByteLength:photoRecord.byteLength,verifiedOriginalWidth:photoRecord.width,verifiedOriginalHeight:photoRecord.height})],checks:[]},[photoRecord]).sourceEvidenceBound,0,'preview-only attempts cannot claim original source evidence');
const longImage={...image,resultId:'R'.repeat(180),photoEvidenceId:'',assetId:''};
const longRecord=galleryQuality.photoEvidenceRecord(longImage,checked,task,Date.now());
longImage.photoEvidenceId=longRecord.evidenceId;longImage.assetId=longRecord.assetId;
const longSnapshot={...task,images:[longImage]};
const longRow={...row(8,{resultId:longImage.resultId.slice(0,140),quality:'verified-original',photoEvidenceId:longRecord.evidenceId,verifiedOriginalSha256:longRecord.sha256,verifiedOriginalByteLength:longRecord.byteLength,verifiedOriginalWidth:longRecord.width,verifiedOriginalHeight:longRecord.height})};
A.equal(helper(longSnapshot,{rows:[longRow],checks:[]},[longRecord]).sourceEvidenceBound,1,'bounded ledger resultId remains joined to its full canonical gallery identity');
const stored={['galleryTask:'+task.taskId]:snapshot,extractedImages:snapshot,[galleryQuality.PHOTO_EVIDENCE_KEY]:{schema:1,records:[photoRecord]}};
const storage={get:async keys=>Object.fromEntries(keys.map(key=>[key,stored[key]]))};
const locks={request:async(_name,fn)=>fn()};
(async()=>{
 const read=await galleryQuality.readGalleryDownloadEvidence(storage,locks,{taskId:task.taskId,createdAt:task.createdAt,current:()=>true});
 A.equal(read.photoEvidence.length,1);A.equal(read.photoEvidence[0].evidenceId,photoRecord.evidenceId);
 A.equal(await galleryQuality.readGalleryDownloadEvidence(storage,locks,{taskId:task.taskId,createdAt:101,current:()=>true}),null,'stale generation cannot read the prior gallery evidence');
 console.log('PASS task recovery counts only persisted photo evidence bound to exact gallery generation, source, bytes and result');
})().catch(error=>{console.error(error);process.exitCode=1;});
