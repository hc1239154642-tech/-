'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const Q=require('../gallery-quality.js');
const UploadConfirmation=require('../adapters/upload-confirmation');
const TaskRuntime=require('../multi-engine-task-runtime');

const source=fs.readFileSync('background.js','utf8');
const gallerySource=fs.readFileSync('gallery.js','utf8');
const tasksSource=fs.readFileSync('tasks.js','utf8');
const start=source.indexOf('function isGalleryRetryGeneration(');
const end=source.indexOf('\nasync function retryGalleryEngineOnce(',start);
A.ok(start>=0&&end>start,'gallery retry generation helpers must remain extractable');
const resolve=new Function(source.slice(start,end)+'\nreturn {isGalleryRetryGeneration,galleryRetryGeneration,galleryGenerationMatches};')();
const valid=(createdAt,requested=null)=>resolve.galleryRetryGeneration({taskId:'gallery-task',createdAt},requested);

A.equal(valid(123),123);
A.equal(valid(0),0,'zero is a valid safe-integer identity when explicitly persisted');
A.equal(valid('123'),123,'canonical numeric strings remain compatible');
A.equal(valid(123,'123'),123);
A.equal(valid(123,null),123);
A.equal(valid(123,undefined),123);
A.throws(()=>valid(123,124),/SEARCH_TASK_CHANGED/);
A.throws(()=>resolve.galleryRetryGeneration({},null),/GALLERY_TASK_NOT_FOUND/);

for(const value of [undefined,null,'',' ','true',true,false,NaN,Infinity,-Infinity,1.5,-1,Number.MAX_SAFE_INTEGER+1,'01','123.0','1e3','+123',' 123 ','123 ','-0']){
 A.equal(resolve.isGalleryRetryGeneration(value),false,'invalid generation must not coerce to zero: '+String(value));
 A.throws(()=>valid(value),/GALLERY_TASK_GENERATION_INVALID/);
}
for(const value of ['', ' ', true, false, NaN, Infinity, 1.5, -1, '-1', Number.MAX_SAFE_INTEGER+1, '01','123.0','1e3','+123',' 123 ','123 ','-0']){
 A.throws(()=>valid(123,value),/GALLERY_TASK_GENERATION_INVALID/,'invalid requested generation must fail closed');
}
A.ok(source.includes('else createdAt=galleryRetryGeneration({taskId,createdAt},createdAt);'),
 'explicit retry generations must use the same strict validator as snapshot-derived generations');

A.throws(()=>resolve.galleryRetryGeneration({},0),/GALLERY_TASK_NOT_FOUND/);

A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:0},'gallery-task',0),true,
 'an explicitly persisted generation zero remains valid');
A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:'123'},'gallery-task',123),true,
 'numeric-string persisted generations remain compatible');
for(const value of [undefined,null,'',' ',true,false,NaN,Infinity,1.5,-1,Number.MAX_SAFE_INTEGER+1,'01','123.0','1e3','+123',' 123 ','123 ','-0']){
 A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:value},'gallery-task',0),false,
  'malformed persisted generation must never alias generation zero: '+String(value));
}
A.equal(resolve.galleryGenerationMatches({taskId:'other-task',createdAt:0},'gallery-task',0),false,
 'task ID remains part of the generation identity');

A.ok(source.includes('const initial=await readGalleryTask(taskId),generation=galleryRetryGeneration(initial,createdAt);'),
 'checkpoint recovery validates the persisted task generation before reading its proof');
A.ok(source.includes('if(!galleryGenerationMatches(latest,taskId,generation)||latest.running===true'),
 'checkpoint recovery revalidates generation after asynchronous reads');
A.ok(source.includes('if(!galleryGenerationMatches(current,taskId,generation)||current.running===true'),
 'checkpoint final CAS revalidates generation inside the write lock');
A.ok(source.includes('const persistedGeneration=galleryRetryGeneration(gallerySnapshot,createdAt);'),
 'single-engine retry validates the second persisted snapshot after startup');
A.ok(source.includes('!isGalleryRetryGeneration(data.createdAt)'),
 'retry execution rejects a missing persisted generation instead of coercing it to zero');
A.ok(source.includes('if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");'),
 'gallery storage writes require an explicit generation');
A.ok(source.includes('const generationValid=isGalleryRetryGeneration(snapshot.createdAt)'),
 'MV3 restart reconciliation does not infer generation zero from a missing identity');
A.ok(source.includes('const taskId=message.taskId,rawCreatedAt=message.createdAt;'),
 'gallery control message handlers validate raw generation values before numeric conversion');
A.ok(source.includes('if(!galleryGenerationMatches(current,taskId,galleryGeneration))throw Error("SEARCH_TASK_CHANGED");'),
 'manager state persistence is fenced by the same strict generation contract');
const uiGenerationStart=gallerySource.indexOf('function galleryGenerationValue(');
const uiGenerationEnd=gallerySource.indexOf('\nfunction captureGalleryGeneration(',uiGenerationStart);
A.ok(uiGenerationStart>=0&&uiGenerationEnd>uiGenerationStart,'gallery UI generation parser remains extractable');
const parseUiGeneration=new Function(gallerySource.slice(uiGenerationStart,uiGenerationEnd)+';return galleryGenerationValue;')();
A.equal(parseUiGeneration('123'),123,'canonical UI generation strings remain compatible');
A.equal(parseUiGeneration('0'),0,'canonical zero generation string remains compatible');
for(const value of ['01','123.0','1e3','+123',' 123 ','123 ','-0',-1]){
 A.equal(parseUiGeneration(value),null,'gallery UI must reject noncanonical generation alias '+String(value));
}
A.ok(gallerySource.includes('function galleryGenerationValue(value){'),
 'gallery UI uses a shared strict generation parser rather than Number(value)||0');
A.ok(gallerySource.includes('const taskCurrent=()=>generation!==null&&state.taskId===taskId&&galleryGenerationValue(state.taskCreatedAt)===generation;'),
 'card actions fail closed when the UI task generation is missing or malformed');
A.ok(gallerySource.includes('const current=()=>createdAt!==null&&state.taskId===taskId&&galleryGenerationValue(state.taskCreatedAt)===createdAt;'),
 'batch download actions require a valid UI generation');
A.ok(gallerySource.includes('Q.readGalleryDownloadEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current})'),
 'batch downloads use the durable generation-fenced photo-evidence read API');
A.ok(gallerySource.includes('galleryGenerationValue(saved.createdAt)!==galleryGenerationValue(generation)'),
 'batch re-search commit fences reject malformed persisted generations');




// The task recovery hub exposes the versioned per-engine runtime without leaking
// attempt tokens, URLs, document IDs or evidence digests into visible summaries.
A.ok(tasksSource.includes('const GALLERY_ENGINE_RUN_STATE_LABELS=Object.freeze({'),'task hub maps granular engine runtime states');
A.ok(tasksSource.includes('runtime.taskId===snapshot.taskId&&runtime.taskCreatedAt===snapshot.createdAt&&runtime.engineId===engineId'),'task hub validates task generation and engine ownership before showing runtime details');
A.ok(tasksSource.includes('runtime.attemptId===manager.attemptId&&runtime.managerTaskId===manager.managerTaskId')&&tasksSource.includes('runtime.managerGeneration===manager.managerGeneration'),'task hub binds recovery display to the exact manager attempt');
A.ok(tasksSource.includes('runtime.evidenceRefs.filter(row=>row&&'),'task hub only counts whitelisted hash-backed evidence references');
A.ok(tasksSource.includes('const liveManagerIdentity=')&&tasksSource.includes('const customManagerIdentity='),'task hub accepts exact live and custom engine manager scopes');
const recoveryStart=tasksSource.indexOf('const GALLERY_RECOVERY_PHASE_LABELS=');
const recoveryEnd=tasksSource.indexOf('\nasync function refreshDownloadDiskEvidence',recoveryStart);
A.ok(recoveryStart>=0&&recoveryEnd>recoveryStart,'task hub recovery summary remains extractable');
const recoveryDetail=new Function(tasksSource.slice(recoveryStart,recoveryEnd)+'\nreturn galleryRecoveryDetail;')();
const runtimeSnapshot={taskId:'gallery-task-1',createdAt:1700000000000,images:[],engineStatuses:{'google-lens':{status:'done',managerJob:{version:1,galleryTaskId:'gallery-task-1',galleryGeneration:1700000000000,engineId:'google-lens',itemIndex:null,engineRunId:'gallery-task-1:google-lens',managerTaskId:'gallery-retry-group:manager-1',managerGeneration:1700000000000,state:'done',attemptId:'attempt-1',region:'en-GB',runtimeVersion:2,runtime:{version:2,taskId:'gallery-task-1',taskCreatedAt:1700000000000,engineId:'google-lens',itemIndex:null,engineRunId:'gallery-task-1:google-lens',attemptId:'attempt-1',managerTaskId:'gallery-retry-group:manager-1',managerGeneration:1700000000000,region:'en-GB',state:'succeeded',evidenceRefs:[{kind:'source-input',sha256:'a'.repeat(64)}],tabId:12,documentId:'private-document-token'}}}}};
const runtimeSummary=recoveryDetail(runtimeSnapshot);
A.ok(runtimeSummary.includes('已完成')&&runtimeSummary.includes('证据链 1 项 [')&&runtimeSummary.includes('页面身份已绑定'),'completed engine run shows state, evidence kind/digest and page binding');
A.equal(runtimeSummary.includes('a'.repeat(64)),false,'visible task summary never exposes evidence digest');
A.equal(runtimeSummary.includes('private-document-token'),false,'visible task summary never exposes document token');
const mismatchedRuntimeSnapshot=structuredClone(runtimeSnapshot);
mismatchedRuntimeSnapshot.engineStatuses['google-lens'].managerJob.runtime.engineRunId='foreign-run';
const mismatchedRuntimeSummary=recoveryDetail(mismatchedRuntimeSnapshot);
A.ok(mismatchedRuntimeSummary.includes('需人工核对')&&mismatchedRuntimeSummary.includes('身份不匹配')&&!mismatchedRuntimeSummary.includes('已保存结果'),
 'mismatched v2 Engine Run is surfaced for manual review, not reported as saved');
const batchTaskSnapshot=structuredClone(runtimeSnapshot);
const batchManagerId='batch-engine:12345678-1234-1234-1234-123456789012';
const batchRuntime=TaskRuntime.transitionRun(TaskRuntime.createEngineRun({
 taskId:'gallery-task-1',taskCreatedAt:1700000000000,itemIndex:0,engineId:'google-lens',attemptId:'batch-attempt-1',
 engineRunId:'gallery-task-1:google-lens',managerTaskId:batchManagerId,managerGeneration:1700000000123,region:'en-GB',
 evidenceRefs:[{kind:'source-input',sha256:'a'.repeat(64)}]
},1700000000123),'uploading',{now:1700000000124,phase:'upload-handoff-pending',pageContext:{tabId:12,documentId:'batch-document-token'}});
batchTaskSnapshot.engineStatuses['google-lens']={status:'searching',managerJob:{
 version:1,managerTaskId:batchManagerId,managerGeneration:1700000000123,batchTaskId:'gallery-task-1',
 batchGeneration:1700000000000,itemIndex:0,engineId:'google-lens',region:'en-GB',attemptId:'batch-attempt-1',
 engineRunId:'gallery-task-1:google-lens',state:'running',runtimeVersion:2,runtime:batchRuntime
}};
const batchSummary=recoveryDetail(batchTaskSnapshot);
A.ok(batchSummary.includes('上传中')&&batchSummary.includes('证据链 1 项')&&batchSummary.includes('页面身份已绑定'),
 'batch-engine runtime identity is visible in task hub without exposing private page token');
A.equal(batchSummary.includes('batch-document-token'),false,'batch runtime document token is redacted');
function makeLiveManagerSnapshot(managerTaskId,attemptId,terminalState,now){
 const engineRunId='gallery-task-1:google-lens:'+attemptId;
 let runtime=TaskRuntime.createEngineRun({taskId:'gallery-task-1',taskCreatedAt:1700000000000,itemIndex:null,
  engineId:'google-lens',region:'en-GB',attemptId,engineRunId,managerTaskId,managerGeneration:1700000000000,
  evidenceRefs:[{kind:'source-input',sha256:'a'.repeat(64)}]},now);
 runtime=TaskRuntime.transitionRun(runtime,'preparing',{now:now+1,phase:'preparing'});
 runtime=TaskRuntime.transitionRun(runtime,'uploading',{now:now+2,phase:'uploading',pageContext:{tabId:12,documentId:'live-document-token'}});
 if(terminalState==='collecting'){runtime=TaskRuntime.transitionRun(runtime,'waiting-result',{now:now+3,phase:'result-readiness-confirmed',pageContext:{tabId:12,documentId:'live-document-token'}});runtime=TaskRuntime.transitionRun(runtime,'collecting',{now:now+4,phase:'collecting',pageContext:{tabId:12,documentId:'live-document-token'}});}
 return {taskId:'gallery-task-1',createdAt:1700000000000,images:[],engineStatuses:{'google-lens':{status:'searching',managerJob:{
  version:1,galleryTaskId:'gallery-task-1',galleryGeneration:1700000000000,engineId:'google-lens',managerTaskId,
  managerGeneration:1700000000000,state:'running',attemptId,engineRunId,region:'en-GB',runtimeVersion:2,runtime
 }}}};
}
const liveRuntimeSnapshot=makeLiveManagerSnapshot('gallery-task-1','live-attempt-1','uploading',1700000000100);
const liveSummary=recoveryDetail(liveRuntimeSnapshot);
A.ok(liveSummary.includes('上传中')&&liveSummary.includes('证据链 1 项'),'initial live-search runtime is visible in task hub');
const customRuntimeSnapshot=makeLiveManagerSnapshot('custom-search:gallery-task-1:manager-1','custom-attempt-1','collecting',1700000000110);
const customSummary=recoveryDetail(customRuntimeSnapshot);
A.ok(customSummary.includes('采集中')&&customSummary.includes('证据链 1 项'),'custom-engine runtime is visible in task hub');

const interruptedStart=source.indexOf('function interruptedGallery(');
const interruptedEnd=source.indexOf('\nasync function reconcileInterruptedLiveSearch',interruptedStart);
A.ok(interruptedStart>=0&&interruptedEnd>interruptedStart,'startup interruption reconciler remains extractable');
const interruptGallery=new Function('JingSouTaskRuntime','isGalleryRetryGeneration',
 source.slice(interruptedStart,interruptedEnd)+'\nreturn interruptedGallery;')(TaskRuntime,resolve.isGalleryRetryGeneration);
const restarted=interruptGallery(batchTaskSnapshot,1700000000200);
const restartedManager=restarted.engineStatuses['google-lens'].managerJob;
A.equal(restarted.engineStatuses['google-lens'].status,'interrupted','batch task is marked interrupted after worker restart');
A.equal(restartedManager.state,'interrupted','batch manager lease is marked interrupted');
A.equal(restartedManager.runtime.state,'interrupted','batch runtime state is reconciled with outer task state');
A.equal(restartedManager.runtime.events.at(-1).code,'BROWSER_RESTART_INTERRUPTED','restart transition has explicit event evidence');
A.deepEqual(restartedManager.runtime.evidenceRefs,batchRuntime.evidenceRefs,'restart preserves prior evidence references');
const liveRestarted=interruptGallery(liveRuntimeSnapshot,1700000000201);
A.equal(liveRestarted.engineStatuses['google-lens'].managerJob.runtime.state,'interrupted',
 'initial live-search worker restart transitions its exact attempt to interrupted');
const customRestarted=interruptGallery(customRuntimeSnapshot,1700000000202);
A.equal(customRestarted.engineStatuses['google-lens'].managerJob.runtime.state,'interrupted',
 'custom-engine worker restart transitions its exact attempt to interrupted');

const mismatched=structuredClone(runtimeSnapshot);mismatched.engineStatuses['google-lens'].managerJob.runtime.engineId='bing-visual';
const mismatchSummary=recoveryDetail(mismatched);
A.ok(mismatchSummary.includes('需人工核对')&&mismatchSummary.includes('身份不匹配')&&!mismatchSummary.includes('已保存结果'),
 'cross-engine runtime identity mismatch raises task-level manual review and cannot be reported as saved');
const uncertain=structuredClone(runtimeSnapshot);uncertain.engineStatuses['google-lens'].status='searching';uncertain.engineStatuses['google-lens'].managerJob.state='running';uncertain.engineStatuses['google-lens'].managerJob.runtime.state='handoff-uncertain';
A.ok(recoveryDetail(uncertain).includes('上传回执待核验'),'uncertain upload handoff is surfaced for manual recovery');
const terminalButUnresolved=structuredClone(runtimeSnapshot);
terminalButUnresolved.engineStatuses['google-lens'].managerJob.runtime.state='partial';
const terminalPartialSummary=recoveryDetail(terminalButUnresolved);
A.ok(terminalPartialSummary.includes('需人工核对')&&!terminalPartialSummary.includes('已保存结果'),
 'a terminal manager row cannot hide a partial Engine Run from task-level manual review');
const terminalHandoff=structuredClone(runtimeSnapshot);
terminalHandoff.engineStatuses['google-lens'].managerJob.runtime.state='handoff-uncertain';
const terminalHandoffSummary=recoveryDetail(terminalHandoff);
A.ok(terminalHandoffSummary.includes('需人工核对')&&terminalHandoffSummary.includes('上传回执待核验')&&!terminalHandoffSummary.includes('已保存结果'),
 'a terminal manager row cannot hide an unresolved upload handoff from task-level manual review');
const terminalFailure=structuredClone(runtimeSnapshot);
terminalFailure.engineStatuses['google-lens'].managerJob.runtime.state='failed';
const terminalFailureSummary=recoveryDetail(terminalFailure);
A.ok(terminalFailureSummary.includes('需人工核对')&&terminalFailureSummary.includes('失败')&&!terminalFailureSummary.includes('已保存结果'),
 'a terminal manager row cannot hide a failed Engine Run from task-level manual review');
const activeManager=structuredClone(runtimeSnapshot);
activeManager.engineStatuses['google-lens'].managerJob.state='running';
activeManager.engineStatuses['google-lens'].managerJob.runtime.state='collecting';
const activeManagerSummary=recoveryDetail(activeManager);
A.ok(activeManagerSummary.includes('需人工核对')&&activeManagerSummary.includes('采集中')&&!activeManagerSummary.includes('已保存结果'),
 'an active manager state cannot be hidden by a stale outer done status at task level');
const staleDoneManager=structuredClone(runtimeSnapshot);
staleDoneManager.engineStatuses['google-lens'].managerJob.runtime.state='collecting';
const staleDoneSummary=recoveryDetail(staleDoneManager);
A.ok(staleDoneSummary.includes('需人工核对')&&staleDoneSummary.includes('采集中')&&!staleDoneSummary.includes('已保存结果'),
 'a done manager cannot hide a nonterminal Engine Run v2 state at task level');

async function verifyGalleryEvidenceGenerationFence(){
 const locks={request:async(_name,action)=>action()};
 const taskId='gallery-generation-zero';
 const key='galleryTask:'+taskId;
 const makeStorage=snapshot=>{
  const data={[key]:snapshot};
  return {
   get:async names=>{const keys=Array.isArray(names)?names:[names];return Object.fromEntries(keys.filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])]));},
   set:async values=>{for(const [k,v] of Object.entries(values))data[k]=structuredClone(v);},
   remove:async names=>{for(const k of Array.isArray(names)?names:[names])delete data[k];},
   data
  };
 };
 const invalid=[[undefined,0],[null,0],['',0],[' ',0],[false,0],[true,1],[NaN,0],[Infinity,0],[-Infinity,0],[1.5,0],[-1,0],[Number.MAX_SAFE_INTEGER+1,0],['01',0],['123.0',0],['1e3',0],['+123',0],[' 123 ',0],['123 ',0],['-0',0]];
 for(const [bad,expected] of invalid){
  const storage=makeStorage({taskId,createdAt:bad,images:[]});
  A.equal(await Q.readGalleryEvidence(storage,locks,{taskId,createdAt:expected,current:()=>true}),null,
   'read fence must reject malformed stored generation '+String(bad));
  A.equal(await Q.commitGalleryEvidence(storage,locks,{taskId,createdAt:expected,current:()=>true,transform:rows=>rows}),null,
   'commit fence must reject malformed stored generation '+String(bad));
 }
 for(const bad of [undefined,null,'',' ',false,true,NaN,Infinity,-Infinity,1.5,-1,Number.MAX_SAFE_INTEGER+1,'01','123.0','1e3','+123',' 123 ','123 ','-0']){
  const storage=makeStorage({taskId,createdAt:0,images:[]});
  await A.rejects(()=>Q.readGalleryEvidence(storage,locks,{taskId,createdAt:bad,current:()=>true}),/图库任务身份无效/,
   'read API must reject malformed requested generation '+String(bad));
  await A.rejects(()=>Q.commitGalleryEvidence(storage,locks,{taskId,createdAt:bad,current:()=>true,transform:rows=>rows}),/图库任务身份无效/,
   'commit API must reject malformed requested generation '+String(bad));
 }
 const valid=makeStorage({taskId,createdAt:0,images:[{resultId:'a',url:'https://img.example/a.jpg',engineId:'google'}],galleryWriteRevision:1});
 A.equal((await Q.readGalleryEvidence(valid,locks,{taskId,createdAt:0,current:()=>true})).createdAt,0,
  'explicit generation zero remains readable');
 const committed=await Q.commitGalleryEvidence(valid,locks,{taskId,createdAt:0,current:()=>true,
  transform:rows=>rows.map(row=>({...row,evidenceReviewMarker:true}))});
 A.equal(committed.createdAt,0,'explicit generation zero remains committable');
 A.equal(committed.images[0].evidenceReviewMarker,true,'valid generation zero evidence update is persisted');
 const numericString=makeStorage({taskId,createdAt:'0',images:[]});
 A.equal((await Q.readGalleryEvidence(numericString,locks,{taskId,createdAt:0,current:()=>true})).createdAt,'0',
  'persisted numeric-string generation remains compatible');
 const downloadValid=makeStorage({taskId,createdAt:123,images:[]});
 const downloadEvidence=await Q.readGalleryDownloadEvidence(downloadValid,locks,{taskId,createdAt:123,current:()=>true});
 A.equal(downloadEvidence.snapshot.createdAt,123,'download evidence accepts the current safe-integer generation');
 A.equal(downloadEvidence.photoEvidence.length,0,'download evidence returns only same-generation receipts');
 for(const bad of [undefined,null,'',' ',false,true,NaN,Infinity,-Infinity,1.5,Number.MAX_SAFE_INTEGER+1,'123']){
  const storage=makeStorage({taskId,createdAt:bad,images:[]});
  A.equal(await Q.readGalleryDownloadEvidence(storage,locks,{taskId,createdAt:123,current:()=>true}),null,
   'download evidence rejects malformed or nonnumeric persisted generation '+String(bad));
 }
 for(const bad of [undefined,null,'',' ',false,true,NaN,Infinity,-Infinity,0,1.5,Number.MAX_SAFE_INTEGER+1,'123']){
  const storage=makeStorage({taskId,createdAt:123,images:[]});
  await A.rejects(()=>Q.readGalleryDownloadEvidence(storage,locks,{taskId,createdAt:bad,current:()=>true}),/图库下载证据任务身份无效/,
   'download evidence rejects malformed requested generation '+String(bad));
 }

}
verifyGalleryEvidenceGenerationFence().then(()=>{
 console.log('PASS gallery retry generation identity and evidence fences (number, numeric string, malformed, stale and generation-zero cases)');
}).catch(error=>{console.error(error);process.exitCode=1;});


// Retry checkpoint persistence consumes the exact storage-lock readback,
// so a later write cannot retroactively invalidate this transaction.
const cmpStart=source.indexOf('function retryCheckpointPayloadReadbackMatches(');
const cmpEnd=source.indexOf('\nfunction assertRetryCheckpointReadback(',cmpStart);
A.ok(cmpStart>=0&&cmpEnd>cmpStart,'canonical checkpoint payload comparator');
const cmp=new Function(source.slice(cmpStart,cmpEnd)+'\nreturn retryCheckpointPayloadReadbackMatches;')();
const helperStart=source.indexOf('function assertRetryCheckpointReadback(');
const helperEnd=source.indexOf('\nfunction retryStagedPayloadSnapshot(',helperStart);
A.ok(helperStart>=0&&helperEnd>helperStart,'checkpoint diagnostic helper');
const assertReadback=new Function('galleryGenerationMatches','retryCheckpointPayloadReadbackMatches',source.slice(helperStart,helperEnd)+'\nreturn assertRetryCheckpointReadback;')(resolve.galleryGenerationMatches,cmp);
A.ok(source.includes('function writeGalleryTask(snapshot, activate = false, canWrite = () => true, options = {})'));
A.ok(source.includes('return options?.returnReadback===true ? readback[key] : current;'));
const wrStart=source.indexOf('const writeRetry=async snapshot=>{');
const wrEnd=source.indexOf('};',wrStart)+2;
A.ok(source.slice(wrStart,wrEnd).includes('{returnReadback:true}'));
const cpStart=source.indexOf('const persistRetryCheckpoint=async');
const cpEnd=source.indexOf('// On worker restart',cpStart);
const cp=source.slice(cpStart,cpEnd);
A.equal((cp.match(/readGalleryTask\(taskId\)/g)||[]).length,1,'unlocked post-write reread is absent');
A.ok(cp.includes('assertRetryCheckpointReadback(persisted,'));
const taskId='checkpoint-race-task',generation=123456;
const payload={version:1,engineId:'bing-visual',count:0,byteLength:2,serialized:'[]'};
const checkpoint={checkpointDigest:'a'.repeat(64),stagedPayload:payload};
const persisted={taskId,createdAt:generation,engineStatuses:{'bing-visual':{recoveryCheckpoint:checkpoint}}};
A.equal(assertReadback(persisted,taskId,generation,'bing-visual',checkpoint,payload),checkpoint);
const reordered={...persisted,engineStatuses:{'bing-visual':{recoveryCheckpoint:{checkpointDigest:checkpoint.checkpointDigest,stagedPayload:{serialized:'[]',byteLength:2,count:0,engineId:'bing-visual',version:1}}}}};
A.equal(assertReadback(reordered,taskId,generation,'bing-visual',checkpoint,payload).checkpointDigest,checkpoint.checkpointDigest);
const expectReadback=(candidate,part)=>{
 let error;try{assertReadback(candidate,taskId,generation,'bing-visual',checkpoint,payload);}catch(value){error=value;}
 A.ok(error,'readback mismatch must throw');A.equal(error.code,'RETRY_CHECKPOINT_READBACK_MISMATCH');
 A.equal(error.readbackPart,part);A.equal(UploadConfirmation.classify(error),'RETRY_CHECKPOINT_READBACK_MISMATCH');
};
expectReadback({...persisted,createdAt:generation+1},'TASK_GENERATION');
expectReadback({...persisted,engineStatuses:{'bing-visual':{recoveryCheckpoint:{...checkpoint,checkpointDigest:'b'.repeat(64)}}}},'CHECKPOINT_DIGEST');
expectReadback({...persisted,engineStatuses:{'bing-visual':{recoveryCheckpoint:{...checkpoint,stagedPayload:{...payload,serialized:'[1]'}}}}},'STAGED_PAYLOAD');
A.ok(source.includes('error.code="RETRY_CHECKPOINT_READBACK_MISMATCH"'));
A.ok(source.includes('retryCheckpointReadbackPart:error.readbackPart'));
A.ok(source.includes('metrics:{retryCheckpointReadbackPart:error.readbackPart}'));



// Execute the production writer with a second valid storage transaction
// immediately after the first lock is released. A caller must retain the
// exact readback from its own lock, not compare against a later task snapshot.
const writerStart=source.indexOf('function writeGalleryTask(');
const writerEnd=source.indexOf('\nfunction rollbackPendingGallery(',writerStart);
A.ok(writerStart>=0&&writerEnd>writerStart,'production gallery writer boundaries');
const writerSource=source.slice(writerStart,writerEnd);
function makeWriter(seed){
 const data=JSON.parse(JSON.stringify(seed));
 const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
 let nextWrite=null;
 const storage={
  data,
  get:async names=>{
   const keys=Array.isArray(names)?names:[names];
   return Object.fromEntries(keys.filter(key=>Object.hasOwn(data,key)).map(key=>[key,clone(data[key])]));
  },
  set:async values=>{
   for(const [key,value] of Object.entries(values))data[key]=clone(value);
   const queued=nextWrite;nextWrite=null;
   if(queued)queued(storage);
  },
  remove:async names=>{for(const key of Array.isArray(names)?names:[names])delete data[key];}
 };
 const chrome={storage:{local:storage}};
 const quality={withGalleryStorage:async(_locks,action)=>action(),preserveGalleryEvidence:snapshot=>snapshot};
 const write=new Function('chrome','navigator','JingSouGalleryQuality','isGalleryRetryGeneration',
  'galleryStorageKey','galleryGenerationMatches','sanitizeGallerySourceProvenance',
  'let galleryWriteQueue=Promise.resolve();\n'+writerSource+'\nreturn writeGalleryTask;')(
   chrome,{locks:{}},quality,value=>Number.isSafeInteger(value)&&value>=0,
   task=>'galleryTask:'+task,
   (row,task,generation)=>row?.taskId===task&&Number(row.createdAt)===Number(generation),
   snapshot=>snapshot
  );
 return {write,storage,queueNextWrite:fn=>{nextWrite=fn;}};
}
(async()=>{
 const key='galleryTask:'+taskId;
 const ownCheckpoint={...checkpoint};
 const initial={taskId,createdAt:generation,galleryWriteRevision:1,images:[],
  engineStatuses:{'bing-visual':{status:'searching'}}};
 const firstSnapshot={...initial,engineStatuses:{...initial.engineStatuses,'bing-visual':{status:'searching',recoveryCheckpoint:ownCheckpoint}}};
 const nextCheckpoint={...ownCheckpoint,checkpointDigest:'b'.repeat(64)};
 const secondSnapshot={...firstSnapshot,galleryWriteRevision:2,
  engineStatuses:{...firstSnapshot.engineStatuses,'bing-visual':{status:'searching',recoveryCheckpoint:nextCheckpoint}}};
 const harness=makeWriter({[key]:initial});

 // The snapshot must be immutable from the moment writeGalleryTask is called,
 // not from the later turn when its queued storage callback acquires the lock.
 const callTimeSnapshot={...initial,engineStatuses:{'bing-visual':{status:'searching',
  recoveryCheckpoint:{...checkpoint,stagedPayload:{...payload,serialized:'[]'}}}}};
 const immutableHarness=makeWriter({[key]:initial});
 const callTimeWrite=immutableHarness.write(callTimeSnapshot,false,()=>true,{returnReadback:true});
 callTimeSnapshot.engineStatuses['bing-visual'].recoveryCheckpoint.stagedPayload.serialized='[mutated-after-call]';
 callTimeSnapshot.engineStatuses['bing-visual'].recoveryCheckpoint.checkpointDigest='f'.repeat(64);
 const callTimeReadback=await callTimeWrite;
 A.equal(callTimeReadback.engineStatuses['bing-visual'].recoveryCheckpoint.stagedPayload.serialized,'[]',
  'queued writer persists the staged payload captured at call time');
 A.equal(callTimeReadback.engineStatuses['bing-visual'].recoveryCheckpoint.checkpointDigest,checkpoint.checkpointDigest,
  'queued writer persists the checkpoint digest captured at call time');

 let secondWrite=null;
 // The second real writer is queued during the first chrome.storage.local.set.
 // Both calls share the same production galleryWriteQueue closure.
 harness.queueNextWrite(()=>{secondWrite=harness.write(secondSnapshot,false,()=>true,{returnReadback:true});});
 const firstWrite=harness.write(firstSnapshot,false,()=>true,{returnReadback:true});
 const ownReadback=await firstWrite;
 A.ok(secondWrite&&typeof secondWrite.then==='function','second production writer was queued');
 A.equal(ownReadback.galleryWriteRevision,2,'first writer returns its own committed revision');
 A.equal(ownReadback.engineStatuses['bing-visual'].recoveryCheckpoint.checkpointDigest,ownCheckpoint.checkpointDigest,
  'first writer returns its own checkpoint inside the storage lock');
 A.equal(assertReadback(ownReadback,taskId,generation,'bing-visual',ownCheckpoint,payload).checkpointDigest,
  ownCheckpoint.checkpointDigest,'first transaction-local proof validates');
 const secondReadback=await secondWrite;
 A.equal(secondReadback.galleryWriteRevision,3,'second writer commits after the first');
 A.equal(secondReadback.engineStatuses['bing-visual'].recoveryCheckpoint.checkpointDigest,nextCheckpoint.checkpointDigest,
  'second writer has its own checkpoint readback');
 const later=(await harness.storage.get(key))[key];
 A.equal(later.galleryWriteRevision,3,'latest named task reflects the second writer');
 A.equal(later.engineStatuses['bing-visual'].recoveryCheckpoint.checkpointDigest,nextCheckpoint.checkpointDigest,
  'latest task state is independently visible after the two commits');
 A.throws(()=>assertReadback(later,taskId,generation,'bing-visual',ownCheckpoint,payload),
  error=>error.readbackPart==='CHECKPOINT_DIGEST',
  'a post-queue unlocked reread would falsely invalidate the first committed transaction');
 console.log('PASS retry checkpoint transaction-local readback under two queued production writers');
})().catch(error=>{console.error(error);process.exitCode=1});
