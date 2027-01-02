'use strict';
const webcrypto=require('node:crypto').webcrypto;
const A=require('node:assert/strict');
const fs=require('node:fs');
const Q=require('../persistent-task-queue.js');
const UploadConfirmation=require('../adapters/upload-confirmation.js');
const vm=require('node:vm');
const path=require('node:path');
async function verifyGalleryStorageRevisionCAS(){
 const source=fs.readFileSync("background.js","utf8");
 const generationStart=source.indexOf("function isGalleryRetryGeneration(");
 const generationEnd=source.indexOf("\nfunction galleryRetryGeneration",generationStart);
 const start=source.indexOf("function writeGalleryTask("),end=source.indexOf("\nfunction rollbackPendingGallery",start);
 A.ok(generationStart>=0&&generationEnd>generationStart&&start>=0&&end>start,
  "gallery writer and persisted generation validator are extractable for isolated concurrency test");
 const isGalleryRetryGeneration=new Function(source.slice(generationStart,generationEnd)+";return isGalleryRetryGeneration;")();
 const retryGenerationEnd=source.indexOf("\nfunction galleryGenerationMatches(",generationStart);
 A.ok(retryGenerationEnd>generationStart,"gallery retry generation resolver is extractable");
 const galleryRetryGeneration=new Function(source.slice(generationStart,retryGenerationEnd)+";return galleryRetryGeneration;")();
 const generationMatchStart=source.indexOf("function galleryGenerationMatches(");
 const generationMatchEnd=source.indexOf("\nasync function retryGalleryEngineOnce",generationMatchStart);
 A.ok(generationMatchStart>=0&&generationMatchEnd>generationMatchStart,"gallery generation matcher is extractable");
 const galleryGenerationMatches=new Function("isGalleryRetryGeneration",source.slice(generationMatchStart,generationMatchEnd)+";return galleryGenerationMatches;")(isGalleryRetryGeneration);
 let lockTail=Promise.resolve();
 const locks={request:async(_name,action)=>{let release;const gate=new Promise(resolve=>release=resolve),prior=lockTail;lockTail=prior.then(()=>gate);await prior;try{return await action();}finally{release();}}};
 let data={};
 const clone=value=>value===undefined?undefined:structuredClone(value);
 const storage={
  get:async keys=>{const names=Array.isArray(keys)?keys:[keys];return Object.fromEntries(names.filter(k=>Object.hasOwn(data,k)).map(k=>[k,clone(data[k])]));},
  set:async values=>{for(const [k,v] of Object.entries(values))data[k]=clone(v);},
  remove:async keys=>{for(const k of Array.isArray(keys)?keys:[keys])delete data[k];}
 };
 const chrome={storage:{local:storage}},quality={withGalleryStorage:(l,fn)=>l.request("jingsou:gallery-storage:v1",fn),preserveGalleryEvidence:s=>s};
 const makeWriter=()=>new Function("navigator","JingSouGalleryQuality","chrome","sanitizeGallerySourceProvenance","galleryStorageKey","galleryWriteQueue","isGalleryRetryGeneration","galleryGenerationMatches",
  source.slice(start,end)+";return writeGalleryTask;")({locks},quality,chrome,x=>clone(x),id=>"galleryTask:"+id,Promise.resolve(),isGalleryRetryGeneration,galleryGenerationMatches);
 const first={taskId:"gallery-task-001",createdAt:100,galleryWriteRevision:2,images:[{resultId:"a",url:"https://img.example/a.png",engineId:"google"}],updatedAt:200};
 data["galleryTask:"+first.taskId]=clone(first);data.extractedImages=clone(first);
 const writerA=makeWriter(),writerAfterRestart=makeWriter();
 const currentAlias=await writerA({...first,images:[...first.images,{resultId:"b",url:"https://img.example/b.png",engineId:"bing"}],updatedAt:201});
 A.equal(currentAlias.galleryWriteRevision,2,"writer returns the pre-write active alias for activation rollback");
 const committed=data["galleryTask:"+first.taskId];
 A.equal(committed.galleryWriteRevision,3,"successful write advances the persistent revision");
 A.ok(committed.images.some(x=>x.resultId==="b"),"first writer's new image is committed");
 const qualitySource=fs.readFileSync("gallery-quality.js","utf8");
 A.match(source,/GALLERY_ALIAS_READBACK_MISMATCH/,"active alias write must be read back");
 A.match(source,/GALLERY_WRITE_COMPENSATION_FAILED/,"partial storage write must be compensated or surfaced");
 A.match(source,/galleryWriteRevision:\(Number\.isSafeInteger\(latestPayload\.galleryWriteRevision\)\?latestPayload\.galleryWriteRevision:0\)\+1/,"one-time pagination resume claim advances revision");
 A.match(source,/verified\.extractedImages\?\.galleryWriteRevision!==claimedPayload\.galleryWriteRevision/,"pagination claim readback verifies its revision");
 A.match(source,/GALLERY_CLOSE_READBACK_FAILED/,"worker close transition is read back");
 A.match(source,/galleryWriteRevision:1/,"new multi-page collection initializes a revision");
 A.match(qualitySource,/galleryWriteRevision:\(Number\.isSafeInteger\(latest\.galleryWriteRevision\)\?latest\.galleryWriteRevision:0\)\+1/,"photo evidence commit advances shared gallery revision");
 const publishStart=source.indexOf("async function publishLiveResults("),publishEnd=source.indexOf("\n//",publishStart);
 const publish=source.slice(publishStart,publishEnd);
 A.match(publish,/\.\.\.existing,images:mergedImages/,"live publisher rebases its replacement on the latest named snapshot");
 A.match(publish,/GALLERY_WRITE_REVISION_CONFLICT/,"live publisher retries only a stale revision conflict");
 const batchSave=source.slice(source.indexOf("async function saveBatchTask("),source.indexOf("\nasync function controlBatchTask",source.indexOf("async function saveBatchTask(")));
 A.match(batchSave,/JingsouTaskDB\.put\(task\)[\s\S]*JingsouTaskDB\.get\(task\.taskId\)/,"batch task writes are read back from IndexedDB before mirror publication");
 A.match(batchSave,/BATCH_TASK_WRITE_READBACK_FAILED/,"batch task readback mismatch fails before storage mirror/notification");
 const control=source.slice(source.indexOf("async function controlBatchTask("),source.indexOf("\nasync function resumePendingBatchTasks",source.indexOf("async function controlBatchTask(")));
 A.match(control,/withBatchState\(taskId/,"task-center operations share a per-task cross-context lock");
 const recovery=source.slice(source.indexOf("async function resumeRetryCheckpoint("),source.indexOf("\nasync function retryLiveEngine",source.indexOf("async function resumeRetryCheckpoint(")));
 A.match(recovery,/writeGalleryTask\(/,"parallel recovery claims commit through the revision-fenced gallery writer");
 A.match(recovery,/if\(written===false\)throw Error\("RETRY_RECOVERY_ALREADY_CLAIMED"\)/,"losing concurrent recovery claimant fails closed");


 await A.rejects(()=>writerAfterRestart({...first,images:[...first.images,{resultId:"c",url:"https://img.example/c.png",engineId:"yandex"}],updatedAt:202}),/GALLERY_WRITE_REVISION_CONFLICT/);
 A.equal(data["galleryTask:"+first.taskId].galleryWriteRevision,3,"stale worker after MV3 restart cannot overwrite revision 3");
 A.ok(data["galleryTask:"+first.taskId].images.some(x=>x.resultId==="b"),"stale replacement cannot erase the committed image set");
 A.ok(!data["galleryTask:"+first.taskId].images.some(x=>x.resultId==="c"),"rejected stale image set never enters storage");
 data.extractedImages={...clone(data["galleryTask:"+first.taskId]),galleryWriteRevision:2};
 await A.rejects(()=>writerA({...committed,updatedAt:203}),/GALLERY_ALIAS_REVISION_MISMATCH/);
 A.equal(data["galleryTask:"+first.taskId].galleryWriteRevision,3,"named/active alias revision divergence fails closed");
 console.log("PASS gallery storage revision CAS rejects stale multi-page and post-worker-restart replacements");
}
function verifyRetryCheckpointPayloadReadbackCanonicalization(){
 const source=fs.readFileSync("background.js","utf8");
 const start=source.indexOf("function retryCheckpointPayloadReadbackMatches(");
 const end=source.indexOf("\nfunction retryStagedPayloadSnapshot(",start);
 A.ok(start>=0&&end>start,"retry checkpoint canonical readback helper exists");
 const compare=new Function(source.slice(start,end)+";return retryCheckpointPayloadReadbackMatches;")();
 const expected={version:1,engineId:"yandex-tr",count:1,byteLength:24,serialized:'[{"engineId":"yandex-tr"}]'};
 const reordered={serialized:expected.serialized,byteLength:24,count:1,engineId:"yandex-tr",version:1};
 A.equal(compare(reordered,expected),true,"storage key reordering is not a payload mutation");
 A.equal(compare({...reordered,count:2},expected),false,"actual payload changes remain rejected");
 A.equal(compare(null,undefined),true,"both absent optional payloads compare equally");
 A.equal(compare([1,2],[2,1]),false,"array order remains part of the payload contract");
 A.match(source,/!retryCheckpointPayloadReadbackMatches\(stored\?\.stagedPayload,stagedPayload\)/,
  "persistRetryCheckpoint uses canonical payload readback rather than raw object key order");
 console.log("PASS retry checkpoint readback canonicalizes object keys without relaxing payload equality");
}
verifyRetryCheckpointPayloadReadbackCanonicalization();

function verifyRetryRecoveryStatusFence(){
 const source=fs.readFileSync("background.js","utf8");
 const start=source.indexOf("function retryCheckpointStatusEligible("),end=source.indexOf("\nfunction retryUploadReceiptConfirmed",start);
 A.ok(start>=0&&end>start,"retry recovery status fence exists");
 const eligible=new Function(source.slice(start,end)+";return retryCheckpointStatusEligible;")();
 for(const status of ["interrupted","failed","partial"])
  A.equal(eligible({status}),true,status+" is eligible only as a terminal recovery state");
 for(const status of ["searching","pending","continuing","done","unknown"])
  A.equal(eligible({status}),false,status+" cannot be overwritten by stale read-only recovery");
 for(const state of ["admitting","queued","running"])
  A.equal(eligible({status:"partial",managerJob:{state}}),false,"active manager state "+state+" blocks recovery");
 A.equal(eligible(null),false,"missing status fails closed");
 const startResume=source.indexOf("async function resumeRetryCheckpoint("),endResume=source.indexOf("\nasync function retryLiveEngine",startResume);
 A.ok(startResume>=0&&endResume>startResume,"manual recovery transaction exists");
 const resume=source.slice(startResume,endResume);
 A.match(resume,/!retryCheckpointStatusEligible\(latestStatus\)/,"latest snapshot status is revalidated before constructing the write");
 A.match(resume,/!retryCheckpointStatusEligible\(currentStatus\)/,"write-lock CAS revalidates status at commit time");
 A.match(resume,/await retryCheckpointDigest\(latestCheckpoint\)!==checkpoint\.checkpointDigest/,"latest snapshot recomputes checkpoint proof instead of trusting a copied digest field");
 A.match(resume,/await retryCheckpointDigest\(cp\)!==checkpoint\.checkpointDigest/,"final write-lock CAS recomputes checkpoint proof after asynchronous reads");
 A.match(resume,/\{\.\.\.latestStatus,status:"done"/,"manual recovery preserves latest status metadata instead of stale initial metadata");
 console.log("PASS retry recovery rejects stale status transitions before and inside final-write CAS");
}
verifyRetryRecoveryStatusFence();

function verifyGalleryRetryGenerationResolution(){
 const source=fs.readFileSync("background.js","utf8");
 const start=source.indexOf("function isGalleryRetryGeneration(");
 const end=source.indexOf("\nfunction galleryGenerationMatches",start);
 A.ok(start>=0&&end>start,"retry generation validator and resolver exist");
 const resolve=new Function(source.slice(start,end)+";return galleryRetryGeneration;")();
 A.equal(resolve({taskId:"T",createdAt:1700000000000},null),1700000000000,"missing caller generation derives exact gallery generation");
 A.equal(resolve({taskId:"T",createdAt:1700000000000},1700000000000),1700000000000,"matching caller generation is preserved");
 A.throws(()=>resolve({taskId:"T",createdAt:1700000000000},1699999999999),/SEARCH_TASK_CHANGED/,"stale caller generation is rejected");
 A.throws(()=>resolve(null,null),/GALLERY_TASK_NOT_FOUND/,"missing gallery snapshot is rejected");
 console.log("PASS Gallery Retry manager group always binds to persisted gallery generation");
}
verifyGalleryRetryGenerationResolution();

function verifyInterruptedGalleryManagerState(){
 const source=fs.readFileSync("background.js","utf8");
 const validatorStart=source.indexOf("function isGalleryRetryGeneration(");
 const validatorEnd=source.indexOf("\nfunction galleryRetryGeneration",validatorStart);
 const start=source.indexOf("function interruptedGallery("),end=source.indexOf("\nasync function reconcileInterruptedLiveSearch",start);
 A.ok(validatorStart>=0&&validatorEnd>validatorStart&&start>=0&&end>start,
  "interrupted gallery reconciliation helper and generation validator exist");
 const validator=source.slice(validatorStart,validatorEnd);
 const interrupted=source.slice(start,end);
 const recover=new Function(validator+"\n"+interrupted+";return interruptedGallery;")();
 const createdAt=1700000000000,now=1700000009000;
 const managerJob={version:1,managerTaskId:"gallery-retry-group:12345678-abcd",managerGeneration:createdAt,
  galleryTaskId:"gallery-task-001",galleryGeneration:createdAt,engineId:"google-lens",state:"running",updatedAt:createdAt+10};
 const base={taskId:"gallery-task-001",createdAt,running:false,initialSearchRunning:false,images:[{resultId:"saved",engineId:"google-lens"}],
  engineStatuses:{"google-lens":{status:"searching",managerJob,recoveryCheckpoint:null}}};
 const recovered=recover(base,now);
 A.equal(recovered.running,false,"worker restart closes running task state");
 A.equal(recovered.engineStatuses["google-lens"].status,"interrupted","active manager job becomes manually recoverable");
 A.equal(recovered.engineStatuses["google-lens"].managerJob.state,"interrupted","manager job lifecycle persisted as interrupted");
 A.equal(recovered.engineStatuses["google-lens"].managerJob.recoveredAt,now,"manager recovery timestamp is recorded");
 A.equal(recovered.images[0].resultId,"saved","committed gallery images are preserved");
 const stale=recover({...base,createdAt:createdAt+1,engineStatuses:{"google-lens":{status:"done",managerJob}}},now);
 A.equal(stale,null,"stale gallery generation cannot inherit manager job");
 const terminal=recover({...base,engineStatuses:{"google-lens":{status:"done",managerJob:{...managerJob,state:"done"}}}},now);
 A.equal(terminal,null,"completed manager job does not reopen gallery");
 console.log("PASS MV3 restart converts only current queued/running manager jobs into manual recovery");
}
verifyInterruptedGalleryManagerState();

function verifyGalleryRecoveryCenterDetail(){
 const source=fs.readFileSync("tasks.js","utf8");
 const helperStart=source.indexOf("const GALLERY_ENGINE_RUN_STATE_LABELS="),helperEnd=source.indexOf("async function refreshDownloadDiskEvidence(",helperStart);
 A.ok(helperStart>=0&&helperEnd>helperStart,"task center runtime labels and identity/recovery helpers exist");
 const phaseLabelStart=source.indexOf("const GALLERY_RECOVERY_PHASE_LABELS=");
 const phaseLabelEnd=source.indexOf("const GALLERY_ENGINE_RUN_STATE_LABELS=",phaseLabelStart);
 A.ok(phaseLabelStart>=0&&phaseLabelEnd>phaseLabelStart,"recovery phase labels are extracted from production source");
  A.ok(helperStart>=phaseLabelEnd,"gallery helper slice starts after the injected phase label declaration");
 const phaseLabels=new Function(source.slice(phaseLabelStart,phaseLabelEnd)+";return GALLERY_RECOVERY_PHASE_LABELS;")();
 const helper=new Function("GALLERY_RECOVERY_PHASE_LABELS",source.slice(helperStart,helperEnd)+";return galleryRecoveryDetail;")(phaseLabels);
 const base={taskId:"gallery-task-001",createdAt:1700000000000,running:false,images:[],engineStatuses:{
  "google-lens":{status:"interrupted",recoveryCheckpoint:{taskId:"gallery-task-001",taskCreatedAt:1700000000000,engineId:"google-lens",phase:"upload-handoff-pending",page:1,requiresUserAction:true,replaySafe:false,pageUrl:"https://private.example/search?q=secret"}},
  "bing-visual":{status:"interrupted",recoveryCheckpoint:{taskId:"gallery-task-001",taskCreatedAt:1700000000000,engineId:"bing-visual",phase:"navigation-pending",page:2,requiresUserAction:true,replaySafe:false,nextUrl:"https://private.example/?token=secret"}}
 }};
 const valid=helper(base);
 A.ok(valid.includes("google-lens：上传交接前")&&valid.includes("bing-visual：下一页导航前 · 第2页"),"matching engine and generation expose whitelisted stage");
 A.ok(!valid.includes("private.example")&&!valid.includes("secret")&&!valid.includes("token"),"recovery summary never exposes page URL or query/token");
 const stale=helper({...base,createdAt:1700000000001});
 A.ok(stale.includes("阶段未知")&&!stale.includes("上传交接前"),"stale gallery generation cannot borrow prior phase");
 const wrongEngine=helper({...base,engineStatuses:{"google-lens":{status:"interrupted",recoveryCheckpoint:{...base.engineStatuses["google-lens"].recoveryCheckpoint,engineId:"bing-visual"}}}});
 A.ok(wrongEngine.includes("阶段未知"),"cross-engine checkpoint rejected");
 const unknown=helper({...base,engineStatuses:{"google-lens":{status:"interrupted",recoveryCheckpoint:{...base.engineStatuses["google-lens"].recoveryCheckpoint,phase:"untrusted-phase"}}}});
 A.ok(unknown.includes("阶段未知")&&!unknown.includes("untrusted-phase"),"unknown phase fails closed");
 const privateEngine=helper({...base,engineStatuses:{"https://account.example/search?q=private":{status:"interrupted",recoveryCheckpoint:{...base.engineStatuses["google-lens"].recoveryCheckpoint,engineId:"https://account.example/search?q=private"}}}});
 A.ok(!privateEngine.includes("account.example")&&!privateEngine.includes("private"),"untrusted engine key is not rendered");
 const empty=helper({...base,engineStatuses:{"google-lens":{status:"done"}}});
 A.equal(empty,"已保存结果 · 可打开查看","completed gallery is not mislabeled as recoverable");
 const running=helper({taskId:"t",createdAt:1,running:true,engineStatuses:{}});
 A.equal(running,"任务状态待核对 · 不会自动重放","running snapshot without phase stays manual");
 const manager=helper({taskId:"gallery-task-001",createdAt:1700000000000,running:false,engineStatuses:{"google-lens":{status:"interrupted",managerJob:{version:1,managerTaskId:"gallery-retry-group:12345678-abcd",managerGeneration:1700000000000,galleryTaskId:"gallery-task-001",galleryGeneration:1700000000000,engineId:"google-lens",state:"interrupted"}}}});
 A.ok(manager.includes("google-lens：管理器重启中断"),"persisted manager lifecycle is visible after worker restart");
 console.log("PASS gallery recovery center shows generation-bound stage guidance without private URL payloads");
}
verifyGalleryRecoveryCenterDetail();

function verifyGalleryRecoveryIndex(){
 const base={taskId:"gallery-task-001",createdAt:1700000000000,updatedAt:1700000000100,running:false,
  engineStatuses:{engineA:{status:"interrupted",recoveryCheckpoint:{version:1,phase:"upload-handoff-pending",taskId:"gallery-task-001",taskCreatedAt:1700000000000,engineId:"engineA",tabId:7,page:1,pageUrl:"https://private.example/search?q=secret",nextUrl:"",documentId:"doc-1",updatedAt:1700000000090,requiresUserAction:true,replaySafe:false}}}};
 const row=Q.galleryInput(base);
 A.equal(row.status,"interrupted");A.equal(row.requiresUserAction,true);
 A.equal(row.lastError,"GALLERY_INTERRUPTED:UPLOAD_HANDOFF_PENDING");
 A.equal(row.lastError.includes("secret"),false);
 const unknown=Q.galleryInput({...base,engineStatuses:{engineA:{status:"interrupted",recoveryCheckpoint:{phase:"untrusted-phase",taskId:"gallery-task-001",taskCreatedAt:1700000000000,engineId:"engineA",requiresUserAction:true,replaySafe:false,updatedAt:1700000000090}}}});
 A.equal(unknown.lastError,"GALLERY_INTERRUPTED:UNKNOWN");
 const stale=Q.galleryInput({...base,engineStatuses:{engineA:{status:"interrupted",recoveryCheckpoint:{phase:"navigation-pending",taskId:"other-task",taskCreatedAt:1700000000000,engineId:"engineA",requiresUserAction:true,replaySafe:false,updatedAt:1700000000090}}}});
 A.equal(stale.lastError,"GALLERY_INTERRUPTED:UNKNOWN");
 const completed=Q.galleryInput({...base,running:false,engineStatuses:{engineA:{status:"done",recoveryCheckpoint:null}}});
 A.equal(completed.status,"done");A.equal(completed.requiresUserAction,false);A.equal(completed.lastError,"");
 console.log("PASS gallery recovery index exposes only whitelisted phase and no URL/query payload");
}
verifyGalleryRecoveryIndex();
async function verifyGalleryRecoveryIndexTerminalReopen(){
 const now=1700000000200,createdAt=1700000000000;let data=null;
 const storage={get:async key=>({[key]:data===null?undefined:structuredClone(data)}),set:async values=>{data=structuredClone(values[Q.KEY]);}};
 const locks={request:async(_name,fn)=>fn()};
 const completed=Q.galleryInput({taskId:"gallery-task-reopen",createdAt,updatedAt:now-20,running:false,engineStatuses:{engineA:{status:"done"}}});
 await Q.upsert(storage,locks,completed,"worker-1",{now:now-10});
 const interrupted=Q.galleryInput({taskId:"gallery-task-reopen",createdAt,updatedAt:now,running:false,engineStatuses:{engineA:{status:"interrupted",
  recoveryCheckpoint:{taskId:"gallery-task-reopen",taskCreatedAt:createdAt,engineId:"engineA",phase:"page-committed",requiresUserAction:true,replaySafe:false,updatedAt:now}}}});
 A.equal(interrupted.status,"interrupted","worker restart after retry converts completed gallery to manual recovery");
 await A.rejects(()=>Q.upsert(storage,locks,interrupted,"worker-2",{now}),/PERSISTENT_QUEUE_TRANSITION_REJECTED/,"default transition remains closed");
 await Q.upsert(storage,locks,interrupted,"worker-2",{now,explicitGalleryRecovery:true});
 const row=(await Q.list(storage,{now})).entries.find(x=>x.id==="gallery:gallery-task-reopen");
 A.equal(row.status,"interrupted");A.equal(row.workerId,null);A.equal(row.requiresUserAction,true);
 A.equal(row.lastError,"GALLERY_INTERRUPTED:PAGE_COMMITTED");
 const batchDone={id:"batch:batch-reopen",kind:"batch",ownerId:"batch-reopen",status:"done",createdAt,updatedAt:now-20,
  progress:{completed:1,total:1},workerId:null,requiresUserAction:false,lastError:"",checkpoint:1};
 let batchData={version:1,entries:[batchDone]};
 const batchStorage={get:async key=>({[key]:batchData}),set:async values=>{batchData=structuredClone(values[Q.KEY]);}};
 await A.rejects(()=>Q.upsert(batchStorage,locks,{...batchDone,status:"interrupted",updatedAt:now,requiresUserAction:true,lastError:"BATCH_INTERRUPTED"},"worker-2",{now,explicitGalleryRecovery:true}),
  /PERSISTENT_QUEUE_TRANSITION_REJECTED/,"gallery-only override cannot reopen a batch");
 A.equal(batchData.entries[0].status,"done");
 console.log("PASS explicit gallery terminal reopen is narrow and does not weaken batch terminal transitions");
}
verifyGalleryRecoveryIndexTerminalReopen().catch(error=>{console.error(error);process.exitCode=1;});

async function exercise(src,gallerySrc=""){
 const cancelStart=src.indexOf('if(message.type==="cancelGalleryEngineRetry"){'),cancelEnd=src.indexOf('if (message.type === "retryLiveEngine")',cancelStart);
 if(cancelStart<0||cancelEnd<=cancelStart)throw Error("gallery retry cancel handler missing");
 if(!src.includes("globalSearchManager.openTaskGroup")||!src.includes("globalSearchManager.addTaskGroupJob")||!src.includes("globalSearchManager.closeTaskGroup")||!src.includes("globalSearchManager.cancelEngine"))throw Error("Gallery Retry is not fully bound to the global manager task-group lifecycle");
 if(!src.includes('retryGalleryEngineOnce(engine,match.taskId,input,null,match.createdAt,"standalone")'))throw Error("standalone popup retry must explicitly seal its one-shot manager group");
 if(!src.includes("pausedGalleryRetryGroups")||!src.includes("pauseGalleryRetryGroup")||!src.includes("resumeGalleryRetryGroup"))throw Error("Gallery Retry group pause intent is not preserved across startup");
 const groupControlStart=src.indexOf('if(message.type==="closeGalleryRetryGroup"||message.type==="pauseGalleryRetryGroup"||message.type==="resumeGalleryRetryGroup")'),groupControlEnd=src.indexOf('if(message.type==="cancelGalleryEngineRetry")',groupControlStart),groupControl=src.slice(groupControlStart,groupControlEnd);
 if(groupControlStart<0||groupControlEnd<=groupControlStart||!groupControl.includes("const key=galleryRetryGroupKey(taskId,createdAt)")||!groupControl.includes("pausedGalleryRetryGroups.add(key)")||!groupControl.includes("pausedGalleryRetryGroups.delete(key)"))throw Error("pause/resume must bind to the exact task-generation group key");
 if(!src.includes("chrome.tabs.onRemoved.addListener")||!src.includes("globalSearchManager.cancel(group.taskId,group.generation)")||!src.includes("globalSearchManager.closeTaskGroup(group.taskId,group.generation)")||!src.includes("galleryRetryManagerGroups.delete(groupKey)")||!src.includes("tabId!==excludedTabId"))throw Error("closing a gallery tab must cancel and seal its retry group without cancelling sibling gallery tabs");
 if(!src.includes("cancelGalleryRetryGroupsForTask(previousTaskId,tabId)")||!src.includes('if(typeof galleryTaskId==="string")cancelGalleryRetryGroupsForTask(galleryTaskId,tabId)'))throw Error("gallery route reuse and tab removal must retire the old retry task group");
 const cleanupStart=src.indexOf("function cancelGalleryRetryGroupsForTask("),cleanupEnd=src.indexOf("\n}",cleanupStart)+2;
 if(cleanupStart<0||cleanupEnd<=cleanupStart)throw Error("gallery retry task cleanup helper missing");
 const cleanupGroupKey=JSON.stringify(["T",7]),cleanupGroups=new Map([[cleanupGroupKey,{taskId:"manager-T",generation:7}]]),cleanupReservations=new Map([[JSON.stringify(["T",7,"E"]),"manager-T"]]),cleanupFences=new Set(),cleanupPaused=new Set([cleanupGroupKey,JSON.stringify(["T",8])]),cleanupCalls=[];
 const cleanupGroupIds=new Map([[cleanupGroupKey,"manager-T"]]);
 const cleanupTabs=new Map([[10,"T"],[11,"T"]]);
 const cleanup=new Function("galleryTabs","galleryRetryManagerTasks","cancelledGalleryRetryKeys","galleryRetryManagerGroups","galleryRetryManagerGroupIds","pausedGalleryRetryGroups","globalSearchManager",src.slice(cleanupStart,cleanupEnd)+";return cancelGalleryRetryGroupsForTask;")(cleanupTabs,cleanupReservations,cleanupFences,cleanupGroups,cleanupGroupIds,cleanupPaused,{cancel:(id,g)=>cleanupCalls.push(["cancel",id,g]),closeTaskGroup:(id,g)=>{cleanupCalls.push(["close",id,g]);return {taskPromise:Promise.resolve()};}});
 A.equal(cleanup("T",10).sharedTab,true,"one gallery tab must not cancel a task still used by a sibling tab");A.equal(cleanupFences.size,0);A.deepEqual(cleanupCalls,[]);cleanupTabs.delete(11);cleanup("T",10);A.equal(cleanupFences.has(JSON.stringify(["T",7,"E"])),true);A.deepEqual(cleanupCalls,[["cancel","manager-T",7],["close","manager-T",7]]);
 await Promise.resolve();await Promise.resolve();A.equal(cleanupGroups.size,0);A.equal(cleanupGroupIds.size,0);A.equal(cleanupPaused.size,0);
 console.log("PASS gallery task navigation/removal cancels manager groups and clears active plus pre-open pause intent");
 const closeStart=src.indexOf("function closeGalleryRetryManagerGroup("),closeEnd=src.indexOf("\n}",closeStart)+2;
 if(closeStart<0||closeEnd<=closeStart)throw Error("gallery manager group close helper missing");
 const groupKeyFn=(id,generation)=>JSON.stringify([String(id),Number(generation)||0]),groups=new Map([[groupKeyFn("T",7),{taskId:"manager-group",generation:7}]]),reservations=new Map([["active-retry","manager-group"]]),pausedGroups=new Set([groupKeyFn("T",7)]);
 let closeCalls=0;
 const closeGroupIds=new Map([[groupKeyFn("T",7),"manager-group"]]);
 const closeHelper=new Function("galleryRetryGroupKey","galleryRetryManagerGroups","galleryRetryManagerGroupIds","galleryRetryManagerTasks","globalSearchManager","pausedGalleryRetryGroups",src.slice(closeStart,closeEnd)+";return closeGalleryRetryManagerGroup;")(groupKeyFn,groups,closeGroupIds,reservations,{closeTaskGroup:()=>{closeCalls++;return {accepted:true,taskPromise:Promise.resolve()};}},pausedGroups);
 A.equal(closeHelper("T",7).busy,true,"an idle notification must not seal a group with a newly reserved retry");
 A.equal(closeCalls,0);
 reservations.clear();A.equal(closeHelper("T",7).accepted,true);
 A.equal(closeHelper("T",7).closing,true,"a second close cannot race the pending close promise");
 await Promise.resolve();await Promise.resolve();
 A.equal(closeCalls,1);A.equal(groups.size,0);A.equal(closeGroupIds.size,0);A.equal(pausedGroups.size,0);
 const rejectedKey=groupKeyFn("T",9),rejectedGroups=new Map([[rejectedKey,{taskId:"manager-reject",generation:9}]]),rejectedIds=new Map([[rejectedKey,"manager-reject"]]),rejectedPaused=new Set([rejectedKey]);
 const rejectedClose=new Function("galleryRetryGroupKey","galleryRetryManagerGroups","galleryRetryManagerGroupIds","galleryRetryManagerTasks","globalSearchManager","pausedGalleryRetryGroups",src.slice(closeStart,closeEnd)+";return closeGalleryRetryManagerGroup;")(groupKeyFn,rejectedGroups,rejectedIds,new Map(),{closeTaskGroup:()=>({accepted:true,taskPromise:Promise.reject(Error("close rejected"))})},rejectedPaused);
 const rejectedResult=rejectedClose("T",9);await rejectedResult.taskPromise.catch(()=>{});
 A.equal(rejectedGroups.size,0,"a rejected close promise still releases the exact group");A.equal(rejectedIds.size,0);A.equal(rejectedPaused.size,0);
 const preOpenPaused=new Set([groupKeyFn("T",8)]),preOpenIds=new Map([[groupKeyFn("T",8),"not-yet-open"]]),preOpenReservations=new Map();
 const closePreOpen=new Function("galleryRetryGroupKey","galleryRetryManagerGroups","galleryRetryManagerGroupIds","galleryRetryManagerTasks","globalSearchManager","pausedGalleryRetryGroups",src.slice(closeStart,closeEnd)+";return closeGalleryRetryManagerGroup;")(groupKeyFn,new Map(),preOpenIds,preOpenReservations,{closeTaskGroup:()=>{throw Error("no manager task should be sealed");}},preOpenPaused);
 A.equal(closePreOpen("T",8).accepted,false);A.equal(preOpenPaused.size,0);A.equal(preOpenIds.size,0);
 console.log("PASS manager group close waits for retry reservations and releases its generation after sealing");
 console.log("PASS closing an unopened paused gallery group clears stale pause intent");


 const cancelHandler=src.slice(cancelStart,cancelEnd),helperStart=src.indexOf("function markGalleryRetryCancelled("),helperEnd=src.indexOf("\n",helperStart),reserveStart=src.indexOf("function reserveGalleryRetry("),reserveEnd=src.indexOf("\n",reserveStart);
 if(helperStart<0||helperEnd<=helperStart||reserveStart<0||reserveEnd<=reserveStart||!cancelHandler.includes("markGalleryRetryCancelled(retryKey)")||!cancelHandler.includes("starting:true")||!cancelHandler.includes("starting:managed.accepted!==true")||cancelHandler.includes('RETRY_NOT_ACTIVE'))throw Error("cancel-before-manager-registration race is not fenced");
 const retryStart=src.indexOf("async function retryGalleryEngineOnce("),retryEnd=src.indexOf("// Recover the browser",retryStart),retryFunction=src.slice(retryStart,retryEnd);
 if(retryFunction.indexOf("reserveGalleryRetry(retryKey,managerTaskId)")<0||retryFunction.indexOf("reserveGalleryRetry(retryKey,managerTaskId)")>retryFunction.indexOf("await recoveryStartup"))throw Error("retry reservation must precede startup awaits");
 if(!retryFunction.includes("galleryRetryManagerGroupIds.get(groupKey)")||!retryFunction.includes("serialKey:\"gallery-retry:\"+retryKey"))throw Error("concurrent gallery retry reservations share one manager group and per-engine FIFO serial lane");
 if(!retryFunction.includes('if(outcome.outcome==="cancelled")throw Object.assign(Error("TASK_CANCELLED"),{code:"TASK_CANCELLED"})')||!src.includes('code: typeof error?.code === "string" ? error.code : ""')||!gallerySrc.includes("code:retry?.code||\"\""))throw Error("manager cancellation identity must survive background response and reach the gallery queue");
 const cancelledGalleryRetryKeys=new Set(),galleryRetryManagerTasks=new Map();
 const reserve=new Function("galleryRetryManagerTasks",src.slice(reserveStart,reserveEnd)+";return reserveGalleryRetry;")(galleryRetryManagerTasks);
 const mark=new Function("cancelledGalleryRetryKeys","galleryRetryManagerTasks",src.slice(helperStart,helperEnd)+";return markGalleryRetryCancelled;")(cancelledGalleryRetryKeys,galleryRetryManagerTasks);
 const retryKey="task|7|engine";
 if(mark(retryKey)!==null||cancelledGalleryRetryKeys.has(retryKey))throw Error("cancel with no reserved manager must not leave a stale cancellation fence");
 if(!reserve(retryKey,"manager-1"))throw Error("first retry reservation was rejected");
 if(reserve(retryKey,"manager-duplicate"))throw Error("duplicate concurrent retry reservation was accepted");
 if(galleryRetryManagerTasks.get(retryKey)!=="manager-1")throw Error("duplicate reservation replaced the active manager identity");
 if(mark(retryKey)!=="manager-1"||!cancelledGalleryRetryKeys.has(retryKey))throw Error("registered manager cancellation lost its fence");
 console.log("PASS cancellation without a reserved manager leaves no stale fence; registered retry cancellation is fenced");
 console.log("PASS duplicate retry admission is rejected before startup awaits without replacing the active manager identity");
 const keywordCategoryStart=src.indexOf("function isKeywordSearchCategory(category){"),keywordCategoryEnd=src.indexOf("\nasync function getSettings",keywordCategoryStart),keywordCategoryHelper=src.slice(keywordCategoryStart,keywordCategoryEnd);
 const retryFunctionStart=src.indexOf("async function retryGalleryEngineOnce("),retryFunctionEnd=src.indexOf("// Recover the browser",retryFunctionStart),retryCode=src.slice(retryFunctionStart,retryFunctionEnd);
 const contextHelperStart=src.indexOf("function normalizeEngineRunContext("),contextHelperEnd=src.indexOf("function galleryRetryManifestEvidenceRefs(",contextHelperStart);
 const manifestHelperEnd=src.indexOf("\nfunction appendEngineImageBatch(",contextHelperEnd);
 if(contextHelperStart<0||contextHelperEnd<=contextHelperStart||manifestHelperEnd<=contextHelperEnd)throw Error("Engine Run context/manifest helper boundary missing");
 const engineRunContextHelpers=keywordCategoryHelper+"\n"+src.slice(contextHelperStart,manifestHelperEnd);
 const engineRunContextFromManager=new Function("JingSouTaskRuntime",engineRunContextHelpers+";return engineRunContextFromManager;")(require("../multi-engine-task-runtime.js"));
 const galleryRetryManifestEvidenceRefs=new Function(engineRunContextHelpers+";return galleryRetryManifestEvidenceRefs;")();
 let releaseStartup;const startup=new Promise(resolve=>{releaseStartup=resolve;}),retryMap=new Map(),retryFences=new Set(),retryReserve=new Function("galleryRetryManagerTasks",src.slice(reserveStart,reserveEnd)+";return reserveGalleryRetry;")(retryMap);
 const generationStart=src.indexOf("function isGalleryRetryGeneration("),generationEnd=src.indexOf("\nasync function retryGalleryEngineOnce",generationStart);
 if(generationStart<0||generationEnd<=generationStart)throw Error("gallery retry generation helpers are missing");
 const generationHelpers=new Function(src.slice(generationStart,generationEnd)+";return {isGalleryRetryGeneration,galleryRetryGeneration,galleryGenerationMatches};")();
 const retryEntry=new Function("JingSouTaskRuntime","JingSouIdentity","recoveryStartup","globalManagerSettingsReady","reserveGalleryRetry","galleryRetryKey","crypto","filterNewSearchEngines","isCustomReverseEngine","cancelledGalleryRetryKeys","galleryRetryManagerTasks","galleryRetryManagerGroups","galleryRetryManagerGroupIds","pausedGalleryRetryGroups","galleryRetryGroupKey","galleryRetryGeneration","galleryGenerationMatches","readGalleryTask","chrome",engineRunContextHelpers+"\n"+retryCode+";return retryGalleryEngineOnce;")(
  require("../multi-engine-task-runtime.js"),require("../resource/identity.js"),startup,Promise.resolve(),retryReserve,(taskId,createdAt,engineId)=>[String(taskId),String(Number(createdAt)||0),String(engineId)].join("|"),{randomUUID:(()=>{let n=0;return()=>String(++n);})(),subtle:webcrypto.subtle},
  async()=>[],()=>false,retryFences,retryMap,new Map(),new Map(),new Set(),(id,generation)=>JSON.stringify([String(id),Number(generation)||0]),
  generationHelpers.galleryRetryGeneration,generationHelpers.galleryGenerationMatches,async id=>({taskId:id,createdAt:7}),{tabs:{get:async()=>({id:1,url:"https://example.test/",status:"complete",groupId:1}),remove:async()=>{},update:async()=>{}},tabGroups:{update:async()=>{}}});
 const firstRetry=retryEntry({id:"E"},"T","value",null,7).then(()=>"",error=>String(error?.message||error));
 if(retryMap.get("T|7|E")!=="gallery-retry-group:1")throw Error("retry identity must be reserved synchronously before startup wait");
 const duplicateRetry=await retryEntry({id:"E"},"T","value",null,7).then(()=>"",error=>String(error?.message||error));
 if(duplicateRetry!=="GALLERY_RETRY_ALREADY_ACTIVE")throw Error("a concurrent same-engine retry must fail closed");
 if(retryMap.get("T|7|E")!=="gallery-retry-group:1")throw Error("duplicate must not replace first retry manager identity");
 releaseStartup();
 if(await firstRetry!=="引擎已隐藏或删除")throw Error("first retry exits through the controlled preflight failure");
 if(retryMap.has("T|7|E"))throw Error("failed startup/preflight must release the retry reservation");
 if(retryFences.has("T|7|E"))throw Error("failed startup/preflight must clear cancellation state");

 console.log("PASS production retry entry reserves once before awaits, rejects duplicate invocation and releases reservation on failure");
 const safeRetryStart=src.indexOf("async function retryGalleryEngineOnce("),safeRetryEnd=src.indexOf("// Recover the browser",safeRetryStart),safeRetryCode=src.slice(safeRetryStart,safeRetryEnd);
 const safeRetryHarness=async(groupMode="shared",closeReject=false)=>{
  const generationStart=src.indexOf("function isGalleryRetryGeneration("),generationEnd=src.indexOf("\nasync function retryGalleryEngineOnce(",generationStart);
  A.ok(generationStart>=0&&generationEnd>generationStart,"safe retry generation helper boundary");
  const generationHelpers=new Function(src.slice(generationStart,generationEnd)+";return {galleryRetryGeneration,galleryGenerationMatches};")();
  const map=new Map(),fences=new Set();let admitted=0,executed=0,random=0,closeCount=0,pausedCheckpoint=null,resumeCheckpoint=null;
  const reserveFn=new Function("galleryRetryManagerTasks",src.slice(reserveStart,reserveEnd)+";return reserveGalleryRetry;")(map);
  const manager={
   openTaskGroup:()=>({accepted:true}),
   closeTaskGroup:()=>{closeCount++;return {accepted:true,taskPromise:closeReject?Promise.reject(Error("MANAGER_CLOSE_REJECTED")):Promise.resolve()};},
   addTaskGroupJob:(_taskId,_generation,job)=>{
    const admittedBefore=admitted,executedBefore=executed;
    return {accepted:true,jobPromise:(async()=>{
    let pauseError=null;
    try{await job.run({isCancelled:()=>false,checkpoint:null,safePoint:checkpoint=>{pausedCheckpoint=checkpoint;throw Object.assign(Error("MANAGER_SAFE_CHECKPOINT"),{code:"MANAGER_SAFE_CHECKPOINT",checkpoint});}});}
    catch(error){pauseError=error;}
    if(pauseError?.code!=="MANAGER_SAFE_CHECKPOINT")throw Error("adapter did not park at its safe pre-network boundary");
    if(admitted!==admittedBefore||executed!==executedBefore)throw Error("network side effects began before safePoint");
    const resumed=await job.run({isCancelled:()=>false,checkpoint:pauseError.checkpoint,safePoint:checkpoint=>{resumeCheckpoint=checkpoint;return false;}});
    return {outcome:resumed?.outcome||"positive",error:""};
   })()};
  }
  };
  const recovery={run:async(_taskId,_kind,fn)=>fn({current:()=>true})};

   let storedTask={taskId:"T",createdAt:7,images:[],engineStatuses:{},galleryWriteRevision:0};
   const readTask=async()=>structuredClone(storedTask);
   const writeTask=async(snapshot,_activate,canWrite,options={})=>{
    if(typeof canWrite==="function"&&!await canWrite(storedTask))return false;
    storedTask={...structuredClone(snapshot),galleryWriteRevision:(storedTask.galleryWriteRevision||0)+1};
    return options?.returnReadback===true?structuredClone(storedTask):storedTask;
   };
   const retryEngine=async(engine,taskId,_value,_lease,_rotation,createdAt)=>{
    const job=storedTask.engineStatuses?.[engine.id]?.managerJob;
    if(!job)throw Error("retry fixture manager run missing");
    const context=engineRunContextFromManager(job,taskId,Number(createdAt),engine.id,null);
    const images=Array.from({length:2},(_,index)=>({resultId:engine.id+":"+index,engineId:engine.id,
     url:"https://example.com/"+index+".jpg",sourcePage:"https://example.com/results",engineRunContexts:[context]}));
    const status={...storedTask.engineStatuses[engine.id],name:engine.name,status:"done",count:2,manualRecovery:true,recoveryCheckpoint:null};
    await writeTask({...storedTask,images:[...(storedTask.images||[]).filter(row=>row.engineId!==engine.id),...images],
     engineStatuses:{...storedTask.engineStatuses,[engine.id]:status}},false,()=>true,{returnReadback:true});
    executed++;return {count:2,total:2};
   };
   const digest=async(engineId,images,context,kind)=>{
    const count=(images||[]).filter(row=>row.engineId===engineId&&Array.isArray(row.engineRunContexts)&&
     row.engineRunContexts.some(item=>JSON.stringify(item)===JSON.stringify(context))).length;
    return {kind,count,sha256:"a".repeat(64)};
   };  const run=new Function("JingSouTaskRuntime","JingSouIdentity","recoveryStartup","globalManagerSettingsReady","reserveGalleryRetry","galleryRetryKey","crypto","filterNewSearchEngines","isCustomReverseEngine","cancelledGalleryRetryKeys","galleryRetryManagerTasks","galleryRetryManagerGroups","galleryRetryManagerGroupIds","pausedGalleryRetryGroups","galleryRetryGroupKey","galleryRetryGeneration","galleryGenerationMatches","globalSearchManager","recoveryGuard","admitSearchNetwork","assertDispatchSnapshot","readGalleryTask","livePublishQueue","writeGalleryTask","retryLiveEngine","galleryTabs","withUploadTabFocus","digestEngineResultManifest","engineRunContextFromManager",
   engineRunContextHelpers+"\n"+safeRetryCode+";return retryGalleryEngineOnce;")(
    require("../multi-engine-task-runtime.js"),require("../resource/identity.js"),Promise.resolve(),Promise.resolve(),reserveFn,(id,generation,engine)=>[String(id),String(Number(generation)||0),String(engine)].join("|"),
    {randomUUID:()=>String(++random),subtle:webcrypto.subtle},async engines=>engines,()=>false,fences,map,new Map(),new Map(),new Set(),(id,generation)=>JSON.stringify([String(id),Number(generation)||0]),
    generationHelpers.galleryRetryGeneration,generationHelpers.galleryGenerationMatches,manager,recovery,
    async(_owner,action)=>{admitted++;return action();},async()=>{},readTask,Promise.resolve(),writeTask,
     retryEngine,new Map(),async(_tab,_gallery,action)=>action(),digest,engineRunContextFromManager
  );
  let result,closeError=null;try{result=await run({id:"E",name:"Engine",home:"https://example.com/"}, "T","reference",null,7,groupMode);}catch(error){closeError=error?.message||String(error);}
  if(closeReject)A.equal(closeError,"MANAGER_CLOSE_REJECTED","standalone close rejection is reported after cleanup");else A.deepEqual(result,{count:2,total:2});
  A.equal(admitted,1,"network admission occurs exactly once after resume");
  A.equal(executed,1,"engine retry executes exactly once after resume");
  A.deepEqual(pausedCheckpoint,{stage:"before-network"},"safePoint receives the adapter checkpoint");
  A.deepEqual(resumeCheckpoint,pausedCheckpoint,"manager passes the parked checkpoint back on resume");
  A.equal(map.size,0,"retry manager reservation is released after resumed completion");
  A.equal(fences.size,0,"retry cancellation fence is released after completion or close rejection");
  A.equal(closeCount,groupMode==="standalone"?1:0,"standalone group is sealed after the one-shot retry");
   if(groupMode==="shared"&&!closeReject){
    const firstRun=storedTask.engineStatuses.E.managerJob.runtime;
    A.equal(firstRun.state,"succeeded","first retry persists a succeeded engine run");
    A.equal(storedTask.images.filter(row=>row.engineId==="E").length,2,"committed gallery readback contains two engine results");
    A.ok(firstRun.evidenceRefs.some(row=>row.kind==="committed-image-set"&&row.count===2),
     "committed manifest evidence is attached only after exact image readback");
    const second=await run({id:"E",name:"Engine",home:"https://example.com/"},"T","reference",null,7,"shared");
    A.deepEqual(second,{count:2,total:2});
    const history=storedTask.engineStatuses.E.engineRunHistory;
    A.equal(history.length,1,"second retry archives the prior attempt without losing its evidence");
    A.equal(history[0].state,"succeeded");
    A.ok(history[0].evidenceRefs.some(row=>row.kind==="committed-image-set"&&row.count===2),
     "archived attempt retains its committed result evidence");
    A.equal(storedTask.engineStatuses.E.managerJob.runtime.state,"succeeded");
    A.equal(executed,2,"two explicit retries execute exactly once each");
   }
 };
 await safeRetryHarness();
 await safeRetryHarness("standalone");
 await safeRetryHarness("standalone",true);
 const cancelReservations=new Map(),cancelGroups=new Map(),cancelGroupIds=new Map(),cancelFences=new Set();
 const cancelReserve=new Function("galleryRetryManagerTasks",src.slice(reserveStart,reserveEnd)+";return reserveGalleryRetry;")(cancelReservations);
 const cancelManager={openTaskGroup:()=>({accepted:true}),addTaskGroupJob:()=>({accepted:true,jobPromise:Promise.resolve({outcome:"cancelled",error:""})})};
 const cancelRun=new Function("JingSouTaskRuntime","JingSouIdentity","recoveryStartup","globalManagerSettingsReady","reserveGalleryRetry","galleryRetryKey","crypto","filterNewSearchEngines","isCustomReverseEngine","cancelledGalleryRetryKeys","galleryRetryManagerTasks","galleryRetryManagerGroups","galleryRetryManagerGroupIds","pausedGalleryRetryGroups","galleryRetryGroupKey","galleryRetryGeneration","galleryGenerationMatches","globalSearchManager","recoveryGuard","admitSearchNetwork","assertDispatchSnapshot","readGalleryTask","livePublishQueue","writeGalleryTask","retryLiveEngine","galleryTabs","withUploadTabFocus","digestEngineResultManifest","engineRunContextFromManager",
  engineRunContextHelpers+"\n"+retryCode+";return retryGalleryEngineOnce;")(
  require("../multi-engine-task-runtime.js"),require("../resource/identity.js"),Promise.resolve(),Promise.resolve(),cancelReserve,(id,generation,engine)=>JSON.stringify([String(id),Number(generation)||0,String(engine)]),
  {randomUUID:()=>"cancel-one",subtle:webcrypto.subtle},async engines=>engines,()=>false,cancelFences,cancelReservations,cancelGroups,cancelGroupIds,new Set(),
  (id,generation)=>JSON.stringify([String(id),Number(generation)||0]),generationHelpers.galleryRetryGeneration,generationHelpers.galleryGenerationMatches,cancelManager,{run:async()=>{throw Error("cancelled job must not enter network recovery");}},
  async()=>{throw Error("cancelled job must not enter network admission");},async()=>{},async id=>({taskId:id,createdAt:7,engineStatuses:{}}),Promise.resolve(),async snapshot=>snapshot,async()=>({count:1,total:1}),new Map(),async(_tab,_gallery,fn)=>fn(),
  async()=>({kind:"committed-image-set",count:0,sha256:"a".repeat(64)}),engineRunContextFromManager
 );
 const cancelError=await cancelRun({id:"CANCELLED",name:"Cancelled",home:"https://cancel.example/"},"T","value",null,7).then(()=>null,error=>error);
 A.equal(cancelError?.code,"TASK_CANCELLED","manager cancellation must retain the cooperative cancellation code");
 A.equal(cancelReservations.size,0,"cancelled retry must release its manager reservation");
 console.log("PASS manager cancellation retains TASK_CANCELLED through the retry adapter");
 const concurrentReservations=new Map(),concurrentGroups=new Map(),concurrentGroupIds=new Map(),concurrentFences=new Set(),opened=[],added=[];
 const concurrentManager={
  openTaskGroup:({taskId,generation})=>{opened.push({taskId,generation});return {accepted:true};},
  addTaskGroupJob:(taskId,generation,row)=>{added.push({taskId,generation,serialKey:row.serialKey,engineId:row.engine.id});return {accepted:true,jobPromise:(async()=>{const value=await row.run({isCancelled:()=>false,safePoint:()=>false,checkpoint:null});return {outcome:value?.outcome||"positive",error:""};})()};},
  closeTaskGroup:()=>({accepted:true,taskPromise:Promise.resolve()})
 };
 const concurrentReserve=new Function("galleryRetryManagerTasks",src.slice(reserveStart,reserveEnd)+";return reserveGalleryRetry;")(concurrentReservations);
 const concurrentRun=new Function("JingSouTaskRuntime","JingSouIdentity","recoveryStartup","globalManagerSettingsReady","reserveGalleryRetry","galleryRetryKey","crypto","filterNewSearchEngines","isCustomReverseEngine","cancelledGalleryRetryKeys","galleryRetryManagerTasks","galleryRetryManagerGroups","galleryRetryManagerGroupIds","pausedGalleryRetryGroups","galleryRetryGroupKey","galleryRetryGeneration","galleryGenerationMatches","globalSearchManager","recoveryGuard","admitSearchNetwork","assertDispatchSnapshot","readGalleryTask","livePublishQueue","writeGalleryTask","retryLiveEngine","galleryTabs","withUploadTabFocus","digestEngineResultManifest","engineRunContextFromManager",
  engineRunContextHelpers+"\n"+retryCode+";return retryGalleryEngineOnce;")(
  require("../multi-engine-task-runtime.js"),require("../resource/identity.js"),Promise.resolve(),Promise.resolve(),concurrentReserve,(id,generation,engine)=>JSON.stringify([String(id),Number(generation)||0,String(engine)]),
  {randomUUID:(()=>{let n=0;return()=>String(++n);})(),subtle:webcrypto.subtle},async engines=>engines,()=>false,concurrentFences,concurrentReservations,concurrentGroups,concurrentGroupIds,new Set(),
  (id,generation)=>JSON.stringify([String(id),Number(generation)||0]),generationHelpers.galleryRetryGeneration,generationHelpers.galleryGenerationMatches,concurrentManager,
  {run:async(_id,_kind,fn)=>fn({current:()=>true})},async(_owner,fn)=>fn(),async()=>{},async id=>({taskId:id,createdAt:7,engineStatuses:{}}),Promise.resolve(),async snapshot=>snapshot,
  async()=>({count:1,total:1}),new Map(),async(_tab,_gallery,fn)=>fn(),async(_engineId,images,_context,kind)=>({kind,count:images.length,sha256:"a".repeat(64)}),
  async()=>({kind:"committed-image-set",count:0,sha256:"a".repeat(64)}),engineRunContextFromManager
 );
 await Promise.all([
  concurrentRun({id:"E1",name:"Engine 1",home:"https://one.example/"}, "T","ref-1",null,7),
  concurrentRun({id:"E2",name:"Engine 2",home:"https://two.example/"}, "T","ref-2",null,7)
 ]);
 A.equal(opened.length,1,"simultaneous gallery retries must open exactly one shared manager task group");
 A.equal(added.length,2,"both pending engines must be submitted immediately to the shared manager");
 A.equal(added[0].taskId,added[1].taskId,"all engines in one gallery generation share manager task identity");
 A.ok(added[0].serialKey!==added[1].serialKey,"different engines in one gallery generation use independent FIFO serial lanes");
 A.equal(concurrentReservations.size,0,"concurrent manager reservations are released after both jobs finish");
 A.equal(concurrentGroupIds.size,1,"open group identity remains stable until the gallery idle seal");
 console.log("PASS concurrent gallery retries share one manager group with independent per-engine FIFO serial lanes");
 console.log("PASS Gallery Retry adapter parks before network admission, releases lease, and resumes with checkpoint");
 console.log("PASS standalone popup retry opens and seals its one-shot manager group");
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const code=["let galleryWriteQueue=Promise.resolve();",
   cut("function shouldAutoUploadLocalImage(","function asLocalUploadEngine("),
   cut("function isGalleryRetryGeneration(","async function retryGalleryEngineOnce("),
   cut("async function readGalleryTask(","let galleryWriteQueue"),
   cut("function writeGalleryTask(","function rollbackPendingGallery("),
   cut("function sanitizeGallerySourceProvenance(","function galleryStorageKey("),
   cut("function isActualPublisherPage(","\n// P1: preserve per-engine result cards."),
   cut("function imageVariants(","function isActualPublisherPage("),
   cut("function isKeywordSearchCategory(category){","\nasync function getSettings"),
   cut("function normalizeEngineRunContext(","function applyContinuationProvenance("),
   cut("function shouldAutoUploadLocalImage(","function asLocalUploadEngine("),
   cut("async function retryCheckpointDigest(","async function retryLiveEngine("),
   cut("async function retryLiveEngine(","// Explicit snapshot of a committed batch row."),
   "return retryLiveEngine;"].join("\n");
 for(const mode of ["stable","initial-generation","initial-lease","staged-generation","staged-lease","commit-generation","commit-lease","failure-generation","failure-lease","normal-failure","commit-document","commit-pending"]){
  let result,err;
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),key="galleryTask:T",engine={id:"E",name:"Engine",category:"reverse",mode:"direct"};
   const old={taskId:"T",createdAt:1,running:false,initialSearchRunning:false,images:[{resultId:"old",engineId:"E",url:"old"},{resultId:"other",engineId:"F",url:"other"}],engineTabs:{},engineStatuses:{E:{status:"done",count:1},F:{status:"done",count:1}}};
   const Runtime=require("../multi-engine-task-runtime.js");
   const runIdentity={taskId:"T",taskCreatedAt:1,itemIndex:null,engineId:"E",region:null,attemptId:"attempt-T-E",
     managerTaskId:"manager-T-E",managerGeneration:1,engineRunId:"engine-run-T-E"};
   let priorRun=Runtime.createEngineRun(runIdentity,1);
   for(const [state,now,phase] of [["preparing",2,"prepare"],["uploading",3,"upload-handoff"],["waiting-result",4,"upload-result-confirmed"],["collecting",5,"collect"],["succeeded",6,"committed"]])
     priorRun=Runtime.transitionRun(priorRun,state,{now,phase});
   old.engineStatuses.E.managerJob={version:1,managerTaskId:runIdentity.managerTaskId,managerGeneration:runIdentity.managerGeneration,
     galleryTaskId:"T",galleryGeneration:1,engineId:"E",itemIndex:null,state:"done",attemptId:runIdentity.attemptId,
     engineRunId:runIdentity.engineRunId,region:null,runtimeVersion:2,runtime:priorRun,updatedAt:6};
   const data={[key]:clone(old),extractedImages:clone(old)},replacement={...old,createdAt:2,images:[{resultId:"replacement",engineId:"F"}]};
   let active=true,locks=0,writes=0,opens=0,closes=0,bindings=0,pending=false;
   const phase=mode.split("-")[0],fault=mode.split("-")[1],at={initial:1,staged:2,commit:3,failure:2}[phase];
   const lease={current:()=>active,bind(){},mutate:fn=>fn()};
   const tab={id:8,groupId:9,windowId:10,url:"https://example.com/results"};
   const env={JingSouTaskRuntime:require("../multi-engine-task-runtime.js"),galleryStorageKey:id=>"galleryTask:"+id,isGalleryRetryGeneration:generationHelpers.isGalleryRetryGeneration,galleryGenerationMatches:generationHelpers.galleryGenerationMatches,crypto:require("node:crypto").webcrypto,TextEncoder,navigator:{locks:{}},collectorWindows:new Map(),collectorGroups:new Map(),confirmedGalleryTabs:async()=>({}),asLocalUploadEngine:e=>e,recordBugTraceBatch:async()=>{},safeRotationMetrics:()=>null,
    assertDispatchSnapshot:async()=>{},JingSouEngineCapabilities:{preflight:()=>({ok:true}),describe:e=>({kind:e?.id==="yandex-kz"?"manual":"reverse"})},withCollectorGroup:async(_id,fn)=>fn(),recoverCollectorGroup:async()=>({groupId:9,windowId:10}),createRetryCollectorTab:async()=>{opens++;return {tab,groupId:9,windowId:10}},buildEngineUrl:()=>tab.url,traceCollectorTab(){return true;},waitForTabReady:async()=>{},ensureKeywordResultRoute:async()=>{},readinessWithYandexTrRetry:async()=>({session:null,readiness:{}}),
    JingSouUploadResultSession:{wrap:x=>x},JingSouSearchContinuation:{
     identity:image=>String(image?.resultId||""),isPartialStop:()=>false,
     collect:async(_tabId,_engine,_api,options)=>{if(mode.startsWith("failure")||mode==="normal-failure")throw Error("fixture collector failure");await options.onPage({page:1,maxPages:5,parsed:1,
       newImages:[{resultId:"new",url:"https://example.test/new.jpg"}],updatedImages:[],
       pageUrl:tab.url,documentId:"doc-1",mode:"same-document-read-only",intermediate:false});
       return {visitedPages:1,stoppedReason:"NO_NEXT_PAGE"};}
    },createSearchPageAPI:()=>({}),appendUnmergedResult:(m,x)=>{m.set(x.resultId,x);return true;},galleryPageReceipt:()=>mode.startsWith("commit-")&&["document","pending"].includes(fault)?{tabId:8,url:tab.url,documentId:"doc-1"}:null,bindSearchPage:async()=>{const call=++bindings;if(fault==="document"&&call===4)throw Error("RESULT_CONTEXT_CHANGED");if(fault==="pending"&&call===2)pending=true;return "doc-1";},recordEngineDiagnostic:async()=>{},JingSouUploadConfirmation:{classify:()=>"UNKNOWN"},traceCollectorClose(){},confirmedGalleryTab:async()=>null,
    chrome:{runtime:{getURL:path=>"chrome-extension://test/"+path},tabs:{get:async()=>({...tab,...(pending?{pendingUrl:tab.url+"?new",status:"loading"}:{status:"complete"})}),query:async()=>[{id:99,url:"chrome-extension://test/gallery.html?task=T",windowId:10,active:true}],remove:async()=>{closes++}},tabGroups:{update:async()=>{}},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(data[k])])),set:async values=>{writes++;Object.assign(data,clone(values));}}}},
    JingSouGalleryQuality:{withGalleryStorage:async(_l,fn)=>{locks++;if(locks===at){if(fault==="generation"){data[key]=clone(replacement);data.extractedImages=clone(replacement);}if(fault==="lease")active=false;}return fn();},preserveGalleryEvidence:x=>x}};
   const run=new Function(...Object.keys(env),code)(...Object.values(env));
   try{result=await run(engine,"T","https://example.com/ref.png",lease,null,1)}catch(e){err=e.message}
   if(mode==="stable"){eq({count:result?.count,total:result?.total},{count:1,total:1});eq(result?.evidence?.version,1);eq(result?.evidence?.taskId,"T");eq(result?.evidence?.taskCreatedAt,1);eq(result?.evidence?.engineId,"E");eq(result?.evidence?.phase,"page-committed");eq(/^[a-f0-9]{64}$/.test(result?.evidence?.checkpointDigest||""),true);eq(result?.evidence?.committedImages?.count,1);eq(result?.evidence?.stagedImages?.count,1);eq(result?.evidence?.tabId,8);eq(result?.evidence?.documentId,"doc-1");eq(data[key].images.map(x=>x.resultId),["other","new"]);eq(writes,6); /* durable retry checkpoints plus terminal gallery write */}
   else if(["commit-document","commit-pending"].includes(mode)){eq(Boolean(err),true);eq(bindings,4);eq(data[key].images,old.images);eq(data[key].engineStatuses.E.status,"failed");}
   else if(mode==="normal-failure"){eq(Boolean(err),true);eq(data[key].images,old.images);eq(data[key].engineStatuses.E.status,"failed");eq(writes,5); /* durable checkpoints retained when collection fails */}
   else {eq(Boolean(err),true);eq(writes,at-1);if(fault==="generation"){eq(data[key],replacement);eq(data.extractedImages,replacement);}else {eq(data[key].images,old.images);eq(data[key].engineStatuses.E.status,at===1?"done":"searching");}if(at===1)eq(opens,0);}
   eq(closes,0);
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)+"; cause="+String(err||"")})}
 }
 return rows;
}
function verifyRetryUploadReceiptEvidence(){
 const source=fs.readFileSync("background.js","utf8");
 const start=source.indexOf("function retryCheckpointReadOnlyRecoveryEligible("),end=source.indexOf("\nasync function retryLiveEngine",start);
 A.ok(start>=0&&end>start,"strict retry recovery proof helpers exist");
 const helpers=new Function(source.slice(start,end)+";return {retryCheckpointReadOnlyRecoveryEligible,retryUploadReceiptConfirmed,retryStagedPayloadSnapshot};")();
 const validate=helpers.retryUploadReceiptConfirmed;
 const recovery=helpers.retryCheckpointReadOnlyRecoveryEligible;
 const snapshot=helpers.retryStagedPayloadSnapshot;
 const durableRows=[{engineId:"google-lens",url:"https://img.example/a.jpg",resultId:"google-lens:0",sourcePages:["https://example.test/search"]}];
 const payload=snapshot(durableRows,"google-lens");
 A.ok(payload&&payload.version===1&&payload.count===1&&payload.byteLength===payload.serialized.length,
  "staged result records are serialized into a bounded durable payload");
 A.deepEqual(JSON.parse(payload.serialized),durableRows,"durable payload preserves the exact staged image records");
 const unicodePayload=snapshot([{...durableRows[0],title:"高清图片"}],"google-lens");
 A.equal(unicodePayload.byteLength,Buffer.byteLength(unicodePayload.serialized,"utf8"),"durable payload byte limit counts UTF-8 bytes, not UTF-16 code units");
 A.equal(snapshot(durableRows,"bing-visual"),null,"staged records cannot be rebound to another engine");
 A.equal(snapshot([{...durableRows[0],engineId:""}],"google-lens"),null,"unbound staged record is rejected");
 A.equal(snapshot([{...durableRows[0],url:""}],"google-lens"),null,"empty image URL is rejected");
 A.equal(snapshot(Array.from({length:301},(_,i)=>({...durableRows[0],resultId:String(i)})),"google-lens"),null,
  "staged payload count is bounded");
 A.equal(snapshot([{engineId:"google-lens",url:"x",get secret(){throw Error("getter")}}],"google-lens"),null,
  "non-serializable staged payload fails closed");
 A.equal(validate(true,null),false,"local upload without a durable receipt is never recovery eligible");
 A.equal(validate(true,{handoffMayHaveOccurred:true,writeAttemptEvidence:true,resultEvidenceConfirmed:true,resultRouteObserved:true,validUniqueImages:1}),true,"fully confirmed upload receipt is eligible");
 for(const patch of [
  {handoffMayHaveOccurred:false},{writeAttemptEvidence:false},{resultEvidenceConfirmed:false},
  {resultRouteObserved:false},{validUniqueImages:0},{validUniqueImages:1.5}
 ]){
  const receipt={handoffMayHaveOccurred:true,writeAttemptEvidence:true,resultEvidenceConfirmed:true,resultRouteObserved:true,validUniqueImages:1,...patch};
  A.equal(validate(true,receipt),false,"incomplete or malformed upload receipt cannot prove idempotent recovery");
 }
 A.equal(validate(false,null),true,"non-upload search requires no upload receipt");
 A.equal(validate(false,{}),false,"unexpected upload receipt cannot be ignored for non-upload path");
 const cursor={page:2,pageUrl:"https://example.test/results?page=2",nextUrl:"",documentId:"doc-current",mode:"same-document-read-only",engineId:"google-lens",collectionComplete:true,tabId:17,windowId:3,groupId:9};
 const tab={tabId:17,windowId:3,groupId:9,documentId:"doc-current",documentBound:true,urlMatchesPage:true,
  observedUrl:cursor.pageUrl,pending:false,complete:true};
 const committed={count:2,sha256:"a".repeat(64)};
 const stagedEvidence={count:1,sha256:"c".repeat(64)};
 const stagedPayload=snapshot(durableRows,"google-lens");
 A.equal(recovery("page-committed",{...cursor,collectionComplete:false},tab,true,committed,stagedEvidence,stagedPayload),false,"a page callback alone cannot prove collection completion");
 A.equal(recovery("page-committed",cursor,tab,true,committed,stagedEvidence,{...stagedPayload,engineId:"bing-visual"}),false,"durable payload cannot cross engine identity");
 A.equal(recovery("page-committed",cursor,tab,true,committed,stagedEvidence,{...stagedPayload,serialized:"not-json"}),false,"malformed durable payload is rejected");
 A.equal(recovery("page-committed",cursor,tab,true,committed,stagedEvidence,{...stagedPayload,byteLength:stagedPayload.byteLength-1}),false,"durable payload byteLength must match its actual UTF-8 bytes");
 A.equal(recovery("page-committed",cursor,tab,true,committed,stagedEvidence,{...stagedPayload,serialized:stagedPayload.serialized+" "}),false,"durable payload serialization must remain canonical");
 A.equal(recovery("page-committed",cursor,tab,true,committed,{count:2,sha256:"c".repeat(64)},stagedPayload),false,"payload and staged image count mismatch is rejected");
 A.equal(recovery("page-committed",cursor,tab,true,committed,stagedEvidence,stagedPayload),true,
  "only an unchanged current Document with a terminal read-only cursor and durable staged payload is eligible");
 A.equal(recovery("page-committed",{...cursor,groupId:-1},{...tab,groupId:-1},true,committed,stagedEvidence,stagedPayload),true,"Chrome ungrouped-tab sentinel -1 remains a valid exact group identity");
 A.equal(recovery("page-committed",{...cursor,groupId:-2},{...tab,groupId:-2},true,committed,stagedEvidence,stagedPayload),false,"invalid negative tab group identities are rejected");
 A.equal(recovery("navigation-pending",cursor,tab,true,committed,stagedEvidence,stagedPayload),false,"navigation-pending is never replayable");
 A.equal(recovery("page-committed",{...cursor,mode:"next-link",nextUrl:"https://example.test/results?page=3"},tab,true,committed,stagedEvidence,stagedPayload),false,"next-page navigation is never replayed by recovery");
 A.equal(recovery("page-committed",{...cursor,nextUrl:"https://evil.example/steal"},tab,true,committed,stagedEvidence,stagedPayload),false,"cross-origin cursor is rejected");
 A.equal(recovery("page-committed",cursor,{...tab,documentId:"replacement-doc"},true,committed,stagedEvidence,stagedPayload),false,"replacement Document is rejected");
 A.equal(recovery("page-committed",{...cursor,groupId:8},tab,true,committed,stagedEvidence,stagedPayload),false,"collector group identity mismatch is rejected");
 A.equal(recovery("page-committed",cursor,{...tab,pending:true},true,committed,stagedEvidence,stagedPayload),false,"pending navigation is rejected");
 A.equal(recovery("page-committed",cursor,tab,false,committed,stagedEvidence,stagedPayload),false,"unconfirmed upload receipt is rejected");
 A.equal(recovery("page-committed",cursor,tab,true,committed,{count:2,sha256:"d".repeat(64)},stagedPayload),false,"volatile staged images cannot be treated as durable recovery data");
 A.equal(recovery("page-committed",{...cursor,pageUrl:"javascript:alert(1)"},tab,true,committed,stagedEvidence,stagedPayload),false,"unsafe page URL is rejected");
 const background=fs.readFileSync("background.js","utf8");
 A.ok(background.includes('message?.type==="resumeRetryCheckpoint"'),"explicit retry recovery message exists");
 A.ok(background.includes('chrome.runtime.getURL("tasks.html")'),"retry recovery is restricted to the task center sender");
 A.ok(background.includes("RETRY_COMMITTED_IMAGE_SET_CHANGED")&&background.includes("RETRY_STAGED_PAYLOAD_DIGEST_MISMATCH"),
  "manual recovery rechecks committed and staged image digests");
 A.ok(background.includes("initial.initialSearchRunning===true")&&background.includes('["admitting","queued","running"].includes(status.managerJob.state)'),
  "manual recovery refuses active initial searches and manager jobs");
 A.ok(background.includes("recoveryState:\"committed\""),"manual recovery persists one-time commit state");
 const taskCenter=fs.readFileSync("tasks.js","utf8");
 A.ok(taskCenter.includes('type:"resumeRetryCheckpoint"')&&taskCenter.includes('只读提交已验证结果'),"task center exposes a user-click-only read-only recovery action");
 console.log("PASS retry recovery is limited to a proven same-document read-only checkpoint"); 
 console.log("PASS retry checkpoint requires complete durable upload handoff and result receipt");
}
verifyRetryUploadReceiptEvidence();
async function verifyRetryCheckpointDigestBinding(){
 const source=fs.readFileSync("background.js","utf8");
 const start=source.indexOf("async function retryCheckpointDigest("),end=source.indexOf("\nasync function retryImageSetEvidence",start);
 A.ok(start>=0&&end>start,"checkpoint digest helper exists");
 const digest=new Function("crypto","TextEncoder",source.slice(start,end)+";return retryCheckpointDigest;")(require("node:crypto").webcrypto,TextEncoder);
 const base={version:2,phase:"page-committed",taskId:"gallery-task-001",taskCreatedAt:1700000000000,
  engineId:"google-lens",tabId:17,tabIdentity:{tabId:17,windowId:3,groupId:9,documentId:"doc-1"},
  cursor:{page:2,pageUrl:"https://example.test/results?page=2",nextUrl:"",documentId:"doc-1",mode:"same-document-read-only"},
  page:2,pageUrl:"https://example.test/results?page=2",nextUrl:"",documentId:"doc-1",mode:"same-document-read-only",
  uploadReceipt:null,committedImages:{count:0,sha256:"a".repeat(64)},stagedImages:{count:1,sha256:"b".repeat(64)},
  stagedPayload:{version:1,engineId:"google-lens",count:1,byteLength:2,serialized:"[]"},
  localImage:false,recoveryProofEligible:true,requiresUserAction:true,replaySafe:false};
 const original=await digest(base);
 for(const [field,value] of [["phase","navigation-pending"],["version",1],["tabId",18],
  ["page",3],["pageUrl","https://evil.example/"],["nextUrl","https://example.test/next"],
  ["documentId","replacement"],["mode","next-link"],["requiresUserAction",false],["replaySafe",true]]){
  const altered={...base,[field]:value};
  A.notEqual(await digest(altered),original,"checkpoint digest binds "+field);
 }
 A.equal(await digest({...base}),original,"unchanged checkpoint metadata preserves digest");
 console.log("PASS retry checkpoint digest binds phase, version, navigation and user-action control metadata");
}
function verifyBackgroundImportComposition(){
 const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
 const background=fs.readFileSync(manifest.background.service_worker,"utf8");
 const importCalls=[...background.matchAll(/\bimportScripts\s*\(([^)]*)\)\s*;?/g)];
 A.ok(importCalls.length>0,"MV3 service worker declares explicit importScripts dependencies");
 const imports=[];
 for(const call of importCalls){
  const args=call[1],paths=[...args.matchAll(/(["'])([^"']+)\1/g)].map(m=>m[2]);
  const residue=args.replace(/(["'])([^"']+)\1/g,"").replace(/[\s,]/g,"");
  A.equal(residue,"","worker imports must use literal paths only");
  A.ok(paths.length>0,"each importScripts call has at least one literal dependency");
  imports.push(...paths);
 }
 A.equal(new Set(imports).size,imports.length,"worker import list must not load the same source twice");
 const compileChain=(label,paths)=>{
  A.ok(paths.length>0,label+" has at least one production script");
  A.equal(new Set(paths).size,paths.length,label+" must not load the same script twice");
  const sources=paths.map(name=>{
   const normalized=path.posix.normalize(name);
   A.ok(!normalized.startsWith("../")&&!path.posix.isAbsolute(normalized),label+" script remains inside extension root: "+name);
   A.ok(fs.existsSync(normalized),label+" script exists: "+normalized);
   const source=fs.readFileSync(normalized,"utf8");
   new vm.Script(source,{filename:normalized});
   return source;
  });
  new vm.Script(sources.join("\n;\n"),{filename:label+"-composition.js"});
  return sources.length;
 };
 const backgroundCount=compileChain("mv3-background-imports",imports);
 new vm.Script(background,{filename:"background-entry.js"});
 const workerSources=imports.map(name=>fs.readFileSync(path.posix.normalize(name),"utf8"));
 new vm.Script([...workerSources,background].join("\n;\n"),{filename:"mv3-background-composition.js"});
 let pageChains=0,pageScripts=0,pageInlineScripts=0;
 for(const html of fs.readdirSync(".").filter(name=>name.endsWith(".html")).sort()){
  const markup=fs.readFileSync(html,"utf8"),ordered=[],seen=new Set();
  const tags=[...markup.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  for(let n=0;n<tags.length;n++){
   const attrs=tags[n][1],body=tags[n][2],src=/\bsrc=["']([^"']+)["']/i.exec(attrs)?.[1];
   const type=(/\btype=["']([^"']+)["']/i.exec(attrs)?.[1]||"").toLowerCase();
   if(type==="module")throw Error("page-"+html+" uses an unverified module-script composition");
   if(src){
    const normalized=path.posix.normalize(src);
    A.ok(!normalized.startsWith("../")&&!path.posix.isAbsolute(normalized),"page-"+html+" script remains inside extension root: "+src);
    A.ok(!seen.has(normalized),"page-"+html+" must not load the same script twice: "+src);seen.add(normalized);
    A.ok(fs.existsSync(normalized),"page-"+html+" script exists: "+normalized);
    const source=fs.readFileSync(normalized,"utf8");
    new vm.Script(source,{filename:normalized});ordered.push(source);pageScripts++;
   }else if(body.trim()&&!/^(?:application\/json|application\/ld\+json|importmap|speculationrules)$/i.test(type)){
    new vm.Script(body,{filename:html+"#inline-"+n});ordered.push(body);pageInlineScripts++;
   }
  }
  if(ordered.length){new vm.Script(ordered.join("\n;\n"),{filename:"page-"+html+"-composition.js"});pageChains++;}
 }
 let contentChains=0,contentScripts=0;
 for(let i=0;i<(manifest.content_scripts||[]).length;i++){
  const scripts=manifest.content_scripts[i].js||[];
  if(scripts.length){contentScripts+=compileChain("content-script-"+i,scripts);contentChains++;}
 }
 console.log("PASS production script composition: worker imports "+backgroundCount+", worker entry joined, "+pageChains+" HTML chains / "+pageScripts+" external + "+pageInlineScripts+" inline scripts, "+contentChains+" content-script chains / "+contentScripts+" scripts");
}

async function verifyFailedGalleryEngineCanBeReselected(){
 const Queue=require('../gallery-retry-queue.js');
 const events=[],queue=Queue.create({onChange:event=>events.push(event)});
 const first=queue.enqueue({taskId:'gallery-reselect-fixture',generation:1,engineId:'bing-visual',
  engineName:'Bing Visual',isCurrent:()=>true,run:async()=>{throw Error('expected first-attempt failure');}});
 A.equal(first.accepted,true);
 await queue.waitForIdle('gallery-reselect-fixture',1);
 const second=queue.enqueue({taskId:'gallery-reselect-fixture',generation:1,engineId:'bing-visual',
  engineName:'Bing Visual',isCurrent:()=>true,run:async()=>({ok:true})});
 A.equal(second.accepted,true,'failed engine must be enqueueable again after its attempt settles');
 A.equal(second.duplicate,false);
 await queue.waitForIdle('gallery-reselect-fixture',1);
 A.ok(events.some(event=>event.phase==='failed'&&event.engineId==='bing-visual'));
 A.ok(events.some(event=>event.phase==='succeeded'&&event.engineId==='bing-visual'));
 A.equal(UploadConfirmation.classify(Error('RETRY_CHECKPOINT_READBACK_MISMATCH')),'RETRY_CHECKPOINT_READBACK_MISMATCH',
  'checkpoint readback failure must remain specific in the engine retry diagnostic');
 console.log('PASS failed single engine can be reselected and retried without a new gallery task');
}

verifyBackgroundImportComposition();

verifyFailedGalleryEngineCanBeReselected().catch(error=>{console.error(error);process.exitCode=1;});
verifyRetryCheckpointDigestBinding().catch(error=>{console.error(error);process.exitCode=1;});
verifyGalleryStorageRevisionCAS().catch(error=>{console.error(error);process.exitCode=1;});
exercise(fs.readFileSync('background.js','utf8'),fs.readFileSync('gallery.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
