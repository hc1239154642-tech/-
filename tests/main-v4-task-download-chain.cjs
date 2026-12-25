'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../quality-core.js');
const diskEvidence=require('../download-disk-evidence.js');
const tasksHtml=fs.readFileSync('tasks.html','utf8');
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
const row=(id,patch={})=>({id,taskId:task.taskId,taskCreatedAt:task.createdAt,resultId:'result-'+id,sourceEngine:'google',status:'completed',updatedAt:id,bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1,diskEvidenceFresh:true,reportedMime:'image/png',previewWidth:10,previewHeight:10,quality:'preview-only',...patch});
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
 const distinctOrphans={rows:[
  row(31,{quality:'verified-original',photoEvidenceId:'orphan-a'}),
  row(32,{quality:'verified-original',photoEvidenceId:'orphan-a'}),
  row(33,{quality:'preview-only',photoEvidenceId:'orphan-b'})
 ],checks:[]};
 A.equal(helper(snapshot,distinctOrphans,[]).sourceEvidenceUnverified,2,
  'repeated attempts sharing one orphan receipt count once, while a second distinct orphan receipt counts separately');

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
 A.ok(tasksHtml.includes('<script src="download-ledger.js"></script><script src="download-disk-evidence.js"></script>'),'task center must load the shared disk reader before its controller');
 A.ok(source.includes('reader.refresh'),'task recovery must delegate to the shared durable disk reader');
 const diskRefresh=new Function('globalThis',source.slice(source.indexOf('async function refreshDownloadDiskEvidence('),source.indexOf('function galleryDownloadChain('))+';return refreshDownloadDiskEvidence;')({JingSouDownloadDiskEvidence:diskEvidence});
 const diskRows=[row(1),row(2),row(3,{status:'interrupted',fileExists:true}),row(4,{status:'downloading',fileExists:true})];
 const diskPersisted=new Map(diskRows.map(r=>[r.id,{...r}]));
 const diskLedger={async withLock(fn){return fn();},async get(id){return diskPersisted.get(id);},async put(value){diskPersisted.set(value.id,{...value});},async snapshot(){return {rows:[...diskPersisted.values()],checks:[]};}};
 const diskItems=new Map([[1,{id:1,state:'complete',exists:true}],[2,{id:2,state:'complete',exists:false}],[3,{id:3,state:'interrupted',exists:false}],[4,{id:4,state:'in_progress',exists:false}]]);
 const live=await diskRefresh({rows:diskRows,checks:[]},{downloads:{async search({id}){return diskItems.has(id)?[diskItems.get(id)]:[];}},ledger:diskLedger,now:()=>999});
 A.equal(live.rows[0].diskEvidenceFresh,true);A.equal(live.rows[0].fileExists,true);
 A.equal(live.rows[1].diskEvidenceFresh,true);A.equal(live.rows[1].fileExists,false);
 A.equal(live.rows[2].diskEvidenceFresh,false);A.equal(live.rows[2].fileExists,null,'non-complete browser items must not reuse stale existence flags');
 A.equal(live.rows[3].diskEvidenceFresh,false);A.equal(live.rows[3].fileExists,null,'active transfers are not completed disk receipts');
 A.equal(diskPersisted.get(1).fileExists,true);A.equal(diskPersisted.get(2).fileExists,false);
 A.equal(helper(snapshot,{rows:[row(1,{diskEvidenceFresh:false,fileExists:true})],checks:[]},[photoRecord]).diskUnknown,1);
 const staleRow=row(5,{updatedAt:1,fileExists:true,diskCheckedAt:1});
 const staleStore=new Map([[5,{...staleRow}]]);
 const staleLedger={async withLock(fn){return fn();},async get(id){return staleStore.get(id);},async put(value){staleStore.set(value.id,{...value});},async snapshot(){return {rows:[...staleStore.values()],checks:[]};}};
 const staleResult=await diskRefresh({rows:[staleRow],checks:[]},{ledger:staleLedger,now:()=>1000,downloads:{async search({id}){
  await staleLedger.withLock(async()=>{const current=await staleLedger.get(id);await staleLedger.put({...current,status:'interrupted',updatedAt:2});});
  return [{id,state:'complete',exists:true}];
 }}});
 A.equal(staleResult.rows[0].status,'interrupted','task summary must use the latest durable status after a concurrent event');
 A.equal(staleResult.rows[0].diskEvidenceFresh,false,'a stale disk probe cannot confirm a changed attempt');
 A.equal(staleResult.rows[0].fileExists,null,'a changed attempt must be shown as unknown on disk');
 A.equal(staleStore.get(5).diskProbeId,undefined,'superseded disk probe lease must be cleared');

 const read=await galleryQuality.readGalleryDownloadEvidence(storage,locks,{taskId:task.taskId,createdAt:task.createdAt,current:()=>true});
 A.equal(read.photoEvidence.length,1);A.equal(read.photoEvidence[0].evidenceId,photoRecord.evidenceId);
 A.equal(await galleryQuality.readGalleryDownloadEvidence(storage,locks,{taskId:task.taskId,createdAt:101,current:()=>true}),null);
 console.log('PASS task recovery uses shared durable disk evidence, bounded to 50 recent completed attempts, latest-ledger reread and exact source receipt binding');
})().catch(error=>{console.error(error);process.exitCode=1;});

A.ok(source.includes('function galleryEngineRunIdentityMatches('),'task center validates Engine Run identity as one binding');
const uiIdentityStart=source.indexOf('function galleryEngineRunIdentityMatches('),uiIdentityEnd=source.indexOf('function galleryRecoveryDetail(',uiIdentityStart);
A.ok(uiIdentityStart>=0&&uiIdentityEnd>uiIdentityStart,'task center Engine Run identity helper is extractable');
const uiIdentity=new Function(source.slice(uiIdentityStart,uiIdentityEnd)+';return galleryEngineRunIdentityMatches;')();
const uiSnapshot={taskId:'task-ui',createdAt:100};
const uiManager={runtimeVersion:2,engineId:'google',itemIndex:null,attemptId:'attempt-ui',managerTaskId:'manager-ui',managerGeneration:100,region:null,engineRunId:'run-ui'};
const uiRuntime={version:2,taskId:'task-ui',taskCreatedAt:100,engineId:'google',itemIndex:null,attemptId:'attempt-ui',managerTaskId:'manager-ui',managerGeneration:100,region:null,engineRunId:'run-ui'};
A.equal(uiIdentity(uiManager,uiRuntime,uiSnapshot,'google',true),true,'matching Engine Run manager identity is accepted');
A.equal(uiIdentity({...uiManager,engineRunId:'foreign-run'},uiRuntime,uiSnapshot,'google',true),false,'foreign Engine Run ID is rejected in task UI');
A.equal(uiIdentity({...uiManager,itemIndex:0},uiRuntime,uiSnapshot,'google',true),false,'foreign item index is rejected in task UI');
A.ok(source.includes('runtimeIdentityMismatch||runtimeNeedsAttention')&&source.includes('runtimeIdentityMismatchFound||runtimeAttentionFound')&&source.includes('managerAttentionFound'),'runtime identity, runtime attention and active manager states all propagate to task-level manual review');
A.ok(source.includes('row.kind+":"+row.sha256.slice(0,8)'),'task center exposes evidence kind and digest prefix');


// Runtime summary must distinguish terminal failures from work awaiting manual review.
const runtimeSummaryStart=gallerySource.indexOf('function engineRuntimeSummaryModel(');
const runtimeSummaryEnd=gallerySource.indexOf('\\nfunction renderEngineRuntimeSummary(',runtimeSummaryStart);
A.ok(runtimeSummaryStart>=0&&runtimeSummaryEnd>runtimeSummaryStart,'multi-engine runtime summary model remains independently testable');
const runtimeSummaryModel=new Function(gallerySource.slice(runtimeSummaryStart,runtimeSummaryEnd)+'\\nreturn engineRuntimeSummaryModel;')();
const failedRuns=Array.from({length:10},(_,index)=>({
 engineId:'engine-'+(index+1),state:'failed',errorCode:'UPLOAD_TARGET_HOST_MISMATCH',
 evidenceRefs:Array.from({length:index<7?3:2},(_,evidenceIndex)=>({kind:'source-input',sha256:String(index+1).padStart(2,'0').repeat(32)}))
}));
const failedStatuses=Object.fromEntries(failedRuns.map((run,index)=>[run.engineId,{
 errorCode:run.errorCode,engineRunHistory:Array.from({length:index<4?1:0},()=>({state:'failed'}))
}]));
const failedSummary=runtimeSummaryModel(failedRuns,failedStatuses);
A.match(failedSummary.text,/失败 10/,'all failed engines are reported as failures, not generic pending work');
A.match(failedSummary.text,/部分完成 0/);
A.match(failedSummary.text,/待核验 0/);
A.match(failedSummary.text,/历史尝试 14/,'current runs plus retained attempt history are counted exactly');
A.match(failedSummary.text,/证据 27 项/,'only current run evidence references are counted');
A.doesNotMatch(failedSummary.text,/待处理 10/,'failed count is no longer mislabeled as pending');
A.match(failedSummary.failureDetails,/engine-1=UPLOAD_TARGET_HOST_MISMATCH/,'failure codes are available without exposing raw error text');
A.doesNotMatch(failedSummary.failureDetails,/https?:|data:image|document-token/i,'failure details never expose URLs, image data or document tokens');
const mixedRuntimeSummary=runtimeSummaryModel([
 {engineId:'failed',state:'failed',evidenceRefs:[]},
 {engineId:'partial',state:'partial',evidenceRefs:[]},
 {engineId:'uncertain',state:'handoff-uncertain',evidenceRefs:[]},
 {engineId:'timeout',state:'result-timeout',evidenceRefs:[]},
 {engineId:'paused',state:'paused',evidenceRefs:[]},
 {engineId:'interrupted',state:'interrupted',evidenceRefs:[]},
 {engineId:'queued',state:'queued',evidenceRefs:[]},
 {engineId:'active',state:'preparing',evidenceRefs:[]},
 {engineId:'success',state:'succeeded',evidenceRefs:[]},
 {engineId:'cancelled',state:'cancelled',evidenceRefs:[]}
],{});
A.match(mixedRuntimeSummary.text,/失败 1 · 部分完成 1 · 待核验 4/,'failure, partial and manual-review states remain disjoint');
