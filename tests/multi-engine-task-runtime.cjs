'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const R=require('../multi-engine-task-runtime.js');
const sha='a'.repeat(64),sha2='b'.repeat(64);
const base={taskId:'gallery-task-1',taskCreatedAt:1700000000000,itemIndex:null,engineId:'bing-visual-uk',region:'en-GB',
 attemptId:'attempt-1',evidenceRefs:[{kind:'source-input',sha256:sha}],engineRunId:'["gallery-task-1","bing-visual-uk"]',
 managerTaskId:'gallery-retry-group:manager-1',managerGeneration:1700000000000};
let run=R.createEngineRun(base,1700000000001);
const foreignBase=vm.runInNewContext('('+JSON.stringify(base)+')');
const foreignRun=R.createEngineRun(foreignBase,1700000000001);
A.equal(foreignRun.taskId,base.taskId,'cross-realm plain task context remains valid');
A.equal(R.matchesContext(run,vm.runInNewContext('('+JSON.stringify({taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:base.engineId})+')')),true,
 'cross-realm context selectors are validated without weakening task/engine identity');
A.equal(run.state,'queued');
A.equal(run.events.length,1);
A.deepEqual(run.evidenceRefs,[{kind:'source-input',sha256:sha}]);
A.ok(R.matchesContext(run,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:base.engineId,region:'en-GB',attemptId:'attempt-1'}));
A.equal(R.matchesContext(run,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:'bing-visual-au'}),false);
A.equal(R.matchesContext(run,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:base.engineId,region:'en-AU'}),false);
A.equal(R.matchesContext(run,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:base.engineId,attemptId:'attempt-2'}),false);
A.equal(R.matchesContext(run,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt+1}),false);
A.equal(R.matchesContext(run,{itemIndex:2}),false);
A.throws(()=>R.transitionRun(run,'succeeded',{now:1700000000002}),/ENGINE_RUN_TRANSITION_FORBIDDEN/);
run=R.transitionRun(run,'preparing',{now:1700000000002,phase:'manager-running'});
run=R.transitionRun(run,'uploading',{now:1700000000003,phase:'upload-handoff-pending'});
run=R.transitionRun(run,'handoff-uncertain',{now:1700000000004,code:'UPLOAD_ACK_TIMEOUT'});
run=R.transitionRun(run,'recovering',{now:1700000000005,phase:'reconcile-upload-receipt'});
run=R.transitionRun(run,'waiting-result',{now:1700000000006,phase:'result-readiness-confirmed'});
run=R.transitionRun(run,'collecting',{now:1700000000007,phase:'page-collecting'});
run=R.transitionRun(run,'succeeded',{now:1700000000008,phase:'page-committed',checkpointDigest:sha,
 pageContext:{tabId:12,documentId:'document-token-1'},evidenceRefs:[{kind:'committed-image-set',sha256:sha,count:2},{kind:'staged-image-set',sha256:sha2,count:3}]});
A.equal(run.state,'succeeded');
A.equal(run.events.length,8);
A.equal(run.pageBindings.length,1);
A.equal(run.tabId,12);
A.equal(run.documentId,'document-token-1');
A.deepEqual(run.evidenceRefs,[{kind:'source-input',sha256:sha},{kind:'committed-image-set',sha256:sha,count:2},{kind:'staged-image-set',sha256:sha2,count:3}]);
A.equal(R.matchesContext(run,{tabId:12,documentId:'document-token-1'}),true);
A.equal(R.matchesContext(run,{tabId:13,documentId:'document-token-1'}),false);
A.equal(R.matchesContext(run,{tabId:12,documentId:'document-token-2'}),false);
A.throws(()=>R.transitionRun(run,'recovering',{now:1700000000009}),/ENGINE_RUN_TRANSITION_FORBIDDEN/);
A.throws(()=>R.appendEvidence(run,[{kind:'committed-image-set',sha256:'bad',count:1}],1700000000009),/ENGINE_RUN_EVIDENCE_INVALID/);
A.throws(()=>R.createEngineRun({...base,region:'https://evil.example'},1700000000001),/ENGINE_RUN_INPUT_INVALID/);
const other=R.createEngineRun({...base,engineId:'pinterest-lens-jp',region:null,attemptId:'attempt-2',engineRunId:'["gallery-task-1","pinterest-lens-jp"]',managerTaskId:'gallery-retry-group:manager-2'},1700000000010);
const summary=R.summarizeRuns([run,other]);
A.equal(summary.state,'partial');
A.equal(summary.total,2);
A.equal(summary.done,1);
A.equal(summary.counts.queued,1);
const historyFirst=R.appendAttemptHistory([],run,8);
A.equal(historyFirst.length,1);
A.equal(historyFirst[0].runId,run.runId);
A.deepEqual(R.appendAttemptHistory(historyFirst,run,8),historyFirst,'persisting the same attempt twice is idempotent');
const retryAttempt=R.createEngineRun({...base,attemptId:'attempt-retry',managerTaskId:'gallery-retry-group:manager-retry'},1700000000012);
const historyTwo=R.appendAttemptHistory(historyFirst,retryAttempt,8);
A.equal(historyTwo.length,2);
A.equal(historyTwo[1].attemptId,'attempt-retry');
let boundedHistory=[];
for(let i=0;i<10;i++){
 const archived=R.createEngineRun({...base,attemptId:'bounded-'+i,managerTaskId:'gallery-retry-group:bounded-'+i},1700000000020+i);
 boundedHistory=R.appendAttemptHistory(boundedHistory,archived,8);
}
A.equal(boundedHistory.length,8,'attempt history is bounded per engine');
A.equal(boundedHistory[0].attemptId,'bounded-2','bounded history retains the newest eight immutable attempts');
A.throws(()=>R.appendAttemptHistory(historyTwo,other,8),/ENGINE_RUN_HISTORY_SCOPE_MISMATCH/);
const conflictingSnapshot=R.transitionRun(run,'succeeded',{now:1700000000013,phase:'changed-after-archive'});
A.throws(()=>R.appendAttemptHistory(historyFirst,conflictingSnapshot,8),/ENGINE_RUN_HISTORY_CONFLICT/);
A.throws(()=>R.summarizeRuns([run,retryAttempt]),/ENGINE_RUN_SUMMARY_DUPLICATE_ENGINE/);
const foreignTaskRun=R.createEngineRun({...base,taskId:'another-task',engineId:'yandex-kz',engineRunId:'["another-task","yandex-kz"]',attemptId:'foreign-task',managerTaskId:'gallery-retry-group:foreign-task'},1700000000014);
A.throws(()=>R.summarizeRuns([run,foreignTaskRun]),/ENGINE_RUN_SUMMARY_SCOPE_MISMATCH/);
A.throws(()=>R.transitionRun(other,'preparing',{now:1700000000009}),/ENGINE_RUN_TIME_INVALID/);
let failedRun=R.createEngineRun({...base,engineId:'yandex-kz',attemptId:'attempt-failed',engineRunId:'["gallery-task-1","yandex-kz"]',managerTaskId:'gallery-retry-group:manager-failed'},1700000000020);
failedRun=R.transitionRun(failedRun,'preparing',{now:1700000000021});
failedRun=R.transitionRun(failedRun,'failed',{now:1700000000022,code:'RESULT_READ_FAILED'});
const mixedFailureSummary=R.summarizeRuns([run,failedRun]);
A.equal(mixedFailureSummary.state,'needs-attention','a succeeded sibling cannot hide a failed engine in the aggregate state');
A.equal(mixedFailureSummary.needsAttention,1,'failed Engine Runs count as actionable attention');
A.equal(R.summarizeRuns([failedRun]).state,'failed','an all-failed task retains the explicit failed terminal state');
A.equal(R.summarizeRuns([failedRun]).needsAttention,1);
let partialRun=R.createEngineRun({...base,engineId:'pinterest-lens-jp',attemptId:'attempt-partial',engineRunId:'["gallery-task-1","pinterest-lens-jp"]',managerTaskId:'gallery-retry-group:manager-partial'},1700000000030);
partialRun=R.transitionRun(partialRun,'preparing',{now:1700000000031});
partialRun=R.transitionRun(partialRun,'uploading',{now:1700000000032});
partialRun=R.transitionRun(partialRun,'waiting-result',{now:1700000000033});
partialRun=R.transitionRun(partialRun,'collecting',{now:1700000000034});
partialRun=R.transitionRun(partialRun,'partial',{now:1700000000035});
const mixedPartialSummary=R.summarizeRuns([run,partialRun]);
A.equal(mixedPartialSummary.state,'needs-attention','a succeeded sibling cannot hide a partial engine in the aggregate state');
A.equal(mixedPartialSummary.needsAttention,1);
let uncertain=R.createEngineRun({...base,attemptId:'attempt-3',managerTaskId:'gallery-retry-group:manager-3'},1700000000011);
uncertain=R.transitionRun(uncertain,'preparing',{now:1700000000012});
uncertain=R.transitionRun(uncertain,'uploading',{now:1700000000013});
uncertain=R.transitionRun(uncertain,'handoff-uncertain',{now:1700000000014,code:'UPLOAD_ACK_TIMEOUT'});
const uncertainSummary=R.summarizeRuns([uncertain]);
A.equal(uncertainSummary.active,0);
A.equal(uncertainSummary.needsAttention,1);
A.equal(uncertainSummary.state,'needs-attention');
A.equal(R.stateFromEngineStatus({status:'pending'}),'queued');
A.equal(R.stateFromEngineStatus({status:'searching',stage:'INIT'}),'preparing');
A.equal(R.stateFromEngineStatus({status:'searching',uploadIntent:true}),'uploading');
A.equal(R.stateFromEngineStatus({status:'searching',stage:'UPLOAD_HANDOFF_RETURNED',uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain');
A.equal(R.stateFromEngineStatus({status:'searching',stage:'RESULT_READY',uploadResultEvidence:{resultEvidenceConfirmed:true}}),'waiting-result');
A.equal(R.stateFromEngineStatus({status:'searching',page:2}),'collecting');
A.equal(R.stateFromEngineStatus({status:'searching',page:2,uploadIntent:true,
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain',
 'page visibility cannot override an unconfirmed upload receipt');
A.equal(R.stateFromEngineStatus({status:'done',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain','terminal done cannot override an unconfirmed receipt');
A.equal(R.stateFromEngineStatus({status:'partial',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain','partial cannot override an unconfirmed receipt');
A.equal(R.stateFromEngineStatus({status:'done',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}}),'succeeded','confirmed receipt permits terminal success');
A.equal(R.stateFromEngineStatus({status:'done'}),'succeeded','URL search without upload intent retains terminal success');
A.equal(R.stateFromEngineStatus({status:'pending',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain','pending cannot erase a possible upload handoff');
A.equal(R.stateFromEngineStatus({status:'pending',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}}),'waiting-result','pending cannot reset a confirmed upload result');
A.equal(R.stateFromEngineStatus({status:'failed',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain',
 'provider failed after a possible upload handoff cannot be treated as safely retryable');
A.equal(R.stateFromEngineStatus({status:'site-unreachable',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain',
 'site unreachable after a possible upload handoff preserves uncertainty');
A.equal(R.stateFromEngineStatus({status:'failed',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:false,resultEvidenceConfirmed:false}}),'failed',
 'an explicit pre-handoff failure remains a normal failure');
A.equal(R.stateFromEngineStatus({status:'cancelled',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}}),'handoff-uncertain',
 'user cancellation cannot erase an external upload handoff with no result receipt');
A.equal(R.stateFromEngineStatus({status:'cancelled',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:false,resultEvidenceConfirmed:false}}),'cancelled',
 'cancellation before external handoff remains terminal and retry-safe');
let failedReceiptRun=R.createEngineRun({...base,attemptId:'failed-receipt',managerTaskId:'batch-engine:failed-receipt'},1700000000080);
failedReceiptRun=R.transitionRun(failedReceiptRun,'preparing',{now:1700000000081});
failedReceiptRun=R.transitionRun(failedReceiptRun,'uploading',{now:1700000000082});
failedReceiptRun=R.transitionFromEngineStatus(failedReceiptRun,{status:'failed',stage:'RESULT_READ_FAILED'},{now:1700000000083,code:'RESULT_READ_FAILED'});
A.equal(failedReceiptRun.state,'handoff-uncertain',
 'provider failure with omitted receipt fields cannot erase the persisted upload attempt');
A.equal(failedReceiptRun.errorCode,'RESULT_READ_FAILED',
 'the failure reason is preserved while the run remains handoff-uncertain');
let unreachableReceiptRun=R.createEngineRun({...base,attemptId:'unreachable-receipt',managerTaskId:'batch-engine:unreachable-receipt'},1700000000084);
unreachableReceiptRun=R.transitionRun(unreachableReceiptRun,'preparing',{now:1700000000085});
unreachableReceiptRun=R.transitionRun(unreachableReceiptRun,'uploading',{now:1700000000086});
unreachableReceiptRun=R.transitionFromEngineStatus(unreachableReceiptRun,{status:'site-unreachable',stage:'RESULT_ROUTE_LOST'},{now:1700000000087,code:'SITE_UNREACHABLE'});
A.equal(unreachableReceiptRun.state,'handoff-uncertain',
 'site loss after an upload attempt without receipt remains an unresolved handoff');
A.equal(unreachableReceiptRun.errorCode,'SITE_UNREACHABLE');
A.equal(R.stateFromEngineStatus({status:'searching',page:2,uploadIntent:true,
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}}),'collecting',
 'collection requires the matching engine upload receipt to be confirmed');
A.equal(R.stateFromEngineStatus({status:'partial'}),'partial');
A.equal(R.stateFromEngineStatus({status:'verification-required'}),'interrupted');
A.equal(R.stateFromEngineStatus({status:'failed'}),'failed');
A.equal(R.managerStateFromRun('partial'),'done');
A.equal(R.managerStateFromRun('handoff-uncertain'),'running');
A.equal(R.managerStateFromRun('cancelled'),'cancelled');
A.equal(R.managerStateFromRun('interrupted'),'interrupted');
let live=R.createEngineRun({...base,attemptId:'live-attempt',managerTaskId:'gallery-task-1'},1700000000020);
live=R.transitionFromEngineStatus(live,{status:'searching',stage:'UPLOAD_HANDOFF_RETURNED',
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}},{now:1700000000021});
A.equal(live.state,'handoff-uncertain');
A.deepEqual(live.events.map(event=>event.state),['queued','preparing','uploading','handoff-uncertain'],
 'uncertain handoff must pass through upload before it can be marked uncertain');
live=R.transitionFromEngineStatus(live,{status:'searching',stage:'RESULT_READY',
 uploadResultEvidence:{resultEvidenceConfirmed:true}},{now:1700000000022});
A.equal(live.state,'waiting-result');
A.ok(live.events.some(event=>event.state==='recovering'),
 'a confirmed result receipt reconciles uncertainty before waiting for results');
live=R.transitionFromEngineStatus(live,{status:'searching',page:2},{now:1700000000023});
A.equal(live.state,'collecting');
A.equal(R.matchesContext(live,{taskId:base.taskId,taskCreatedAt:base.taskCreatedAt,engineId:base.engineId,
 attemptId:'live-attempt',managerTaskId:'gallery-task-1'}),true);
let uploadRun=R.createEngineRun({...base,attemptId:'receipt-attempt',managerTaskId:'gallery-retry-group:manager-receipt'},1700000000030);
uploadRun=R.transitionRun(uploadRun,'preparing',{now:1700000000031});
uploadRun=R.transitionRun(uploadRun,'uploading',{now:1700000000032});
uploadRun=R.transitionFromEngineStatus(uploadRun,{status:'searching',page:2,uploadIntent:true,
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}},{now:1700000000033});
A.equal(uploadRun.state,'handoff-uncertain','unconfirmed handoff stays isolated from visible result pages');
A.throws(()=>R.transitionFromEngineStatus(uploadRun,{status:'partial',
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}},{now:1700000000034}),
 /ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED/,'unconfirmed upload cannot be promoted to partial success');
uploadRun=R.transitionFromEngineStatus(uploadRun,{status:'searching',page:2,uploadIntent:true,
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}},{now:1700000000035});
A.deepEqual(uploadRun.events.slice(-3).map(event=>event.state),['recovering','waiting-result','collecting'],
 'confirmed result reconciliation must pass through recovering and waiting-result before collection');
// A provider may omit receipt fields on a later status snapshot. The
// persisted attempt history must keep the upload proof requirement sticky.
let omittedReceipt=R.createEngineRun({...base,attemptId:'omitted-receipt',managerTaskId:'batch-engine:omitted-receipt'},1700000000078);
omittedReceipt=R.transitionRun(omittedReceipt,'preparing',{now:1700000000079});
omittedReceipt=R.transitionRun(omittedReceipt,'uploading',{now:1700000000080});
omittedReceipt=R.transitionRun(omittedReceipt,'handoff-uncertain',{now:1700000000081});
A.throws(()=>R.transitionFromEngineStatus(omittedReceipt,{status:'done'},{now:1700000000082}),
 /ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED/,'a terminal provider snapshot cannot omit the receipt after upload handoff');
A.throws(()=>R.transitionFromEngineStatus(omittedReceipt,{status:'partial'},{now:1700000000082}),
 /ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED/,'a partial provider snapshot cannot omit the receipt after upload handoff');
A.throws(()=>R.transitionFromEngineStatus(omittedReceipt,{status:'searching',stage:'RESULT_READY'},{now:1700000000082}),
 /ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED/,'a result-ready route cannot omit the receipt after upload handoff');
A.equal(omittedReceipt.state,'handoff-uncertain','rejected snapshots do not mutate the persisted run');
A.equal(R.transitionFromEngineStatus(omittedReceipt,{status:'cancelled'},{now:1700000000082}).state,'handoff-uncertain',
 'cancellation after a possible handoff must remain uncertain until the receipt is reconciled');
omittedReceipt=R.transitionFromEngineStatus(omittedReceipt,{status:'searching',stage:'RESULT_READY',uploadIntent:true,
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}},{now:1700000000083});
A.equal(omittedReceipt.state,'waiting-result','the same attempt may proceed after its own receipt is confirmed');
omittedReceipt=R.transitionFromEngineStatus(omittedReceipt,{status:'done'},{now:1700000000084});
A.equal(omittedReceipt.state,'succeeded','a later provider snapshot may omit receipt only after confirmation is durable');

const background=fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8');
const gallerySource=fs.readFileSync(path.join(__dirname,'..','gallery.js'),'utf8');
const testSource=fs.readFileSync(__filename,'utf8');
A.ok(testSource.indexOf("const background=fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8');")<testSource.indexOf('background.includes('),
 'background source must be loaded before its first static contract assertion');
const writerStart=background.indexOf('function writeGalleryTask(');
const writerEnd=background.indexOf('\nfunction rollbackPendingGallery',writerStart);
const writerSource=background.slice(writerStart,writerEnd);
const canonicalComparatorStart=writerSource.indexOf('function stableGalleryStorageJson(');
const canonicalComparatorEnd=writerSource.indexOf('\n  }',canonicalComparatorStart)+4;
A.ok(writerStart>=0&&writerEnd>writerStart&&canonicalComparatorStart>=0&&canonicalComparatorEnd>canonicalComparatorStart,'writer contains self-contained canonical comparator');
const stableGalleryStorageJson=new Function(writerSource.slice(canonicalComparatorStart,canonicalComparatorEnd)+';return stableGalleryStorageJson;')();
const leftEvidence=[{kind:'source-input',sha256:sha},{kind:'staged-image-set',count:2}];
const reorderedEvidence=[{sha256:sha,kind:'source-input'},{count:2,kind:'staged-image-set'}];
A.equal(stableGalleryStorageJson(leftEvidence),stableGalleryStorageJson(reorderedEvidence),'object property order does not alter evidence equality');
A.notEqual(stableGalleryStorageJson(leftEvidence),stableGalleryStorageJson([...leftEvidence].reverse()),'array order remains significant');
A.ok(background.includes('const stableReadbackJson=value=>JSON.stringify(value,(_key,row)=>row&&typeof row==="object"&&!Array.isArray(row)'),'Engine Run evidenceRefs use local canonical readback');
A.ok(background.includes('readbackMismatchFields.push("evidence-refs")'),'mismatch diagnostic names evidenceRefs');
const committedManifestStart=background.indexOf('const committedManifest=state==="done"&&!retryValue?.partial');
const committedManifestEnd=background.indexOf('"committed-image-set"',committedManifestStart);
A.ok(committedManifestStart>=0&&committedManifestEnd>committedManifestStart,
 'committed readback manifest construction remains present');
const committedManifestSource=background.slice(committedManifestStart,committedManifestEnd);
A.ok(committedManifestSource.includes('digestEngineResultManifest(engine.id,'),
 'committed manifest digest is scoped to the active engine identity');
A.ok(background.includes('const runContext={taskId,taskCreatedAt:galleryGeneration,itemIndex:null,engineId:engine.id,region,')&&
 committedManifestSource.includes('digestEngineResultManifest(engine.id,'),
 'committed manifest evidence binds the same active engine identity through the active run context');
A.equal(/\bengineId\s*:\s*engineId\b/.test(committedManifestSource),false,
 'committed manifest must not read an unbound engineId variable');


// A stale provider pending snapshot must not regress the manager card
// when the persisted attempt is already uploading. Manager state follows
// the accepted runtime transition, never the untrusted snapshot projection.
let stalePending=R.createEngineRun({...base,attemptId:'stale-pending-snapshot',managerTaskId:'batch-engine:stale-pending-snapshot'},1700000000085);
stalePending=R.transitionRun(stalePending,'preparing',{now:1700000000086});
stalePending=R.transitionRun(stalePending,'uploading',{now:1700000000087});
const stalePendingEventCount=stalePending.events.length;
stalePending=R.transitionFromEngineStatus(stalePending,{status:'pending'},{now:1700000000088});
A.equal(stalePending.state,'uploading','stale pending snapshot cannot regress the persisted runtime');
A.equal(stalePending.events.length,stalePendingEventCount,'stale provider snapshots do not append or erase runtime events');
A.equal(R.managerStateFromRun(stalePending.state),'running','task-center manager projection remains running');
A.ok(background.includes('const managerState=JingSouTaskRuntime.managerStateFromRun(runtime.state);'),
 'batch manager status must derive from the accepted runtime state');

let noReceiptTerminal=R.createEngineRun({...base,attemptId:'terminal-no-receipt',managerTaskId:'batch-engine:terminal-no-receipt'},1700000000040);
noReceiptTerminal=R.transitionRun(noReceiptTerminal,'preparing',{now:1700000000041});
noReceiptTerminal=R.transitionFromEngineStatus(noReceiptTerminal,{status:'done',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}},{now:1700000000042});
A.equal(noReceiptTerminal.state,'handoff-uncertain');
A.deepEqual(noReceiptTerminal.events.map(event=>event.state),['queued','preparing','uploading','handoff-uncertain']);
let confirmedTerminal=R.createEngineRun({...base,attemptId:'terminal-confirmed',managerTaskId:'batch-engine:terminal-confirmed'},1700000000050);
confirmedTerminal=R.transitionRun(confirmedTerminal,'preparing',{now:1700000000051});
confirmedTerminal=R.transitionFromEngineStatus(confirmedTerminal,{status:'done',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}},{now:1700000000052});
A.equal(confirmedTerminal.state,'succeeded');
A.deepEqual(confirmedTerminal.events.map(event=>event.state),['queued','preparing','uploading','waiting-result','succeeded']);
let queuedConfirmed=R.createEngineRun({...base,attemptId:'queued-confirmed',managerTaskId:'batch-engine:queued-confirmed'},1700000000060);
queuedConfirmed=R.transitionFromEngineStatus(queuedConfirmed,{status:'done',uploadIntent:true,uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:true}},{now:1700000000061});
A.deepEqual(queuedConfirmed.events.map(event=>event.state),['queued','preparing','uploading','waiting-result','succeeded']);

const regressedReceiptRunBefore=structuredClone(uploadRun);
A.throws(()=>R.transitionFromEngineStatus(uploadRun,{status:'partial',
 uploadResultEvidence:{handoffMayHaveOccurred:true,resultEvidenceConfirmed:false}},{now:1700000000074}),
 /ENGINE_RUN_(?:UPLOAD_RESULT_UNCONFIRMED|TRANSITION_FORBIDDEN)/,
 'unconfirmed upload evidence must never be promoted to partial; either explicit receipt guard or transition graph may reject it');
A.deepEqual(uploadRun,regressedReceiptRunBefore,
 'a rejected provider partial snapshot must not mutate the persisted Engine Run');


A.ok(background.includes('"multi-engine-task-runtime.js"'),'background loads the shared task runtime before handlers');
A.ok(background.includes('runtimeVersion:2,runtime:nextRun'),'gallery retry persists the normalized engine-run record');
A.ok(background.includes('JingSouTaskRuntime.appendAttemptHistory(engineRunHistory,previousManager.runtime,8)'),
 'a new retry archives the prior immutable attempt instead of overwriting it');
A.ok(background.includes('statuses[engine.id] = { ...statuses[engine.id],name: engine.name,manualRecovery:true,recoveryCheckpoint:null'),
 'successful retry result replacement preserves the current manager runtime and attempt history');
A.ok(background.includes('returnReadback:true')&&background.includes('ENGINE_RUN_COMMIT_READBACK_MISMATCH'),
 'manager runtime persistence requires exact gallery transaction readback');
A.ok(background.includes('ENGINE_RUN_RESULT_EVIDENCE_READBACK_MISMATCH'),
 'committed result manifest is recomputed from the exact persisted image readback');
A.ok(background.includes('JingSouTaskRuntime.transitionFromEngineStatus(runtimeRun,runtimeStatus,runOptions)'),
 'failed/cancelled retry outcomes preserve uncertain external upload handoffs');
A.ok(gallerySource.includes('function engineRunEvidenceLabel(status)')&&gallerySource.includes('status.engineRunHistory'),
 'gallery engine controls expose persisted run state, attempt count and result evidence');
A.ok(gallerySource.includes('function renderEngineRuntimeSummary()')&&gallerySource.includes('galleryEngineRuntimeSummary'),
 'gallery exposes a task-level multi-engine execution summary rather than isolated status fields');

A.ok(background.includes('itemIndex:null'),'gallery retry binds the null item scope explicitly');
A.ok(background.includes('sourceInputEvidence'),'gallery retry stores a digest of its source input');
A.ok(background.includes('evidenceRefs:[...sourceInputEvidence,...evidenceRefs,...(committedManifest?[committedManifest]:[])]'),
 'run evidence combines source, checkpoint and committed readback manifest evidence');
A.ok(background.includes('taskCreatedAt=null,itemIndex=null'),'batch engine runs require a task generation and input index');
A.ok(background.includes('JingSouTaskRuntime.createEngineRun({taskId,taskCreatedAt,itemIndex'),'batch inputs get an independent attempt-scoped engine run');
A.ok(background.includes('function syncEngineRunStatuses(target=statuses)'),'batch engine lifecycle is persisted with each progress checkpoint');
A.ok(background.includes('JingSouTaskRuntime.transitionFromEngineStatus(job.runtime,st'),'batch and live search share the same state transition adapter');
A.ok(/manager\.batchGeneration===t\.createdAt&&\s*manager\.itemIndex===item\.index/.test(background),'batch restart recovery binds interrupted runs to exact input generation and index');
A.ok(background.includes('recovery:"manual-resume"'),'batch worker restart preserves a manual-resume gate per engine');
A.ok(background.includes('JingSouTaskRuntime.createEngineRun({taskId,taskCreatedAt:searchGeneration'),'initial multi-engine gallery dispatch creates one versioned run per provider');
A.ok(background.includes('const syncLiveEngineRunStatuses=(target=engineStatuses)=>'),'initial live-search progress synchronizes the shared Engine Run state machine');
A.ok(background.includes('liveResultEvidenceRefs=[{kind:"staged-image-set"'),'initial live-search completion records a staged result-set digest');
A.ok(background.includes('async function retryUploadReceiptEvidence(engineId,receipt)'),'live and batch execution share a redacted upload receipt digest');
A.ok(background.includes('manager.managerTaskId===snapshot.taskId&&manager.managerGeneration===generation'),'MV3 recovery recognizes the exact original live-search manager identity');
A.ok(background.includes('custom-search:')&&background.includes('onRuntime:async(engine,managerJob)=>'),'custom-engine search persists the same per-engine manager runtime');
A.ok(background.includes('JingSouTaskRuntime.createEngineRun({taskId:groupKey,taskCreatedAt:managerGeneration,itemIndex:null'),'custom engine runtime binds the exact gallery generation');
A.ok(background.includes('retryUploadReceiptEvidence(engine.id,uploadReceipt)'),'custom engine evidence links upload receipt digest');
A.ok(background.includes('/^gallery-retry-[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)')&&background.includes('/^custom-search:[a-z0-9:_-]{8,180}$/i.test(manager.managerTaskId)'),'restart reconciliation admits only known retry/custom manager scopes');
A.ok(background.includes('kind:"upload-receipt"'),'upload receipt evidence is reduced to a digest of safe fields');
A.ok(background.includes('kind:"staged-image-set"'),'batch result image-set evidence is linked to its engine run');
A.ok(background.includes('links,task.createdAt,index'),'batch run identity is bound to the exact input item generation');
A.ok(background.includes('lease.onRunCheckpoint=evidence=>'),'phase checkpoints advance the persisted engine-run state');
A.ok(background.includes('lease.retryEvidence='),'recovery checkpoint evidence is exposed only after durable checkpoint write/readback');
A.ok(background.includes('attemptId:checkpoint.attemptId'),'checkpoint digest binds the attempt identity');
A.ok(background.includes('status.managerJob?.runtime?.version===2&&status.managerJob.runtime.attemptId!==checkpoint.attemptId'),'read-only recovery rejects another attempt identity only for versioned runtime records');
const generationStart=background.indexOf('function isGalleryRetryGeneration(');
const generationEnd=background.indexOf('\nfunction galleryRetryGeneration(',generationStart);
const interruptedStart=background.indexOf('function interruptedGallery(');
const interruptedEnd=background.indexOf('\nasync function reconcileInterruptedLiveSearch(',interruptedStart);
A.ok(generationStart>=0&&generationEnd>generationStart&&interruptedStart>=0&&interruptedEnd>interruptedStart,
 'gallery worker recovery helpers remain extractable');
const isGalleryRetryGeneration=new Function(background.slice(generationStart,generationEnd)+';return isGalleryRetryGeneration;')();
const interruptedGallery=new Function('JingSouTaskRuntime','isGalleryRetryGeneration',
 background.slice(interruptedStart,interruptedEnd)+';return interruptedGallery;')(R,isGalleryRetryGeneration);
let interruptedRun=R.createEngineRun({...base,attemptId:'worker-attempt',managerTaskId:'gallery-task-1',managerGeneration:base.taskCreatedAt},1700000000030);
interruptedRun=R.transitionRun(interruptedRun,'preparing',{now:1700000000031});
interruptedRun=R.transitionRun(interruptedRun,'uploading',{now:1700000000032});
const interruptedSnapshot={taskId:base.taskId,createdAt:base.taskCreatedAt,running:true,images:[],
 engineStatuses:{[base.engineId]:{status:'searching',managerJob:{version:1,managerTaskId:base.taskId,
  managerGeneration:base.taskCreatedAt,galleryTaskId:base.taskId,galleryGeneration:base.taskCreatedAt,
  engineId:base.engineId,state:'running',attemptId:'worker-attempt',region:base.region,
  runtimeVersion:2,runtime:interruptedRun}}}};
const recoveredSnapshot=interruptedGallery(interruptedSnapshot,1700000000033);
A.equal(recoveredSnapshot.engineStatuses[base.engineId].status,'interrupted');
A.equal(recoveredSnapshot.engineStatuses[base.engineId].managerJob.state,'interrupted');
A.equal(recoveredSnapshot.engineStatuses[base.engineId].managerJob.runtime.state,'interrupted',
 'worker restart must persist an interrupted Engine Run rather than leave stale uploading state');
A.equal(recoveredSnapshot.running,false);
const batchSource=fs.readFileSync(path.join(__dirname,'..','batch.js'),'utf8');
const batchRuntimeStart=batchSource.indexOf('function batchEngineRuntime(');
const batchRuntimeEnd=batchSource.indexOf('\nfunction allResults(',batchRuntimeStart);
A.ok(batchRuntimeStart>=0&&batchRuntimeEnd>batchRuntimeStart,'batch UI engine runtime label helper remains extractable');
const batchUi=new Function('task',batchSource.slice(batchRuntimeStart,batchRuntimeEnd)+';return {batchEngineRuntime,label};')({
 taskId:'batch-task-1',createdAt:1700000000100
});
const batchOwner={taskId:'batch-task-1',createdAt:1700000000100},batchItem={index:2};
const batchAttempt='batch-attempt-1',batchManagerId='batch-engine:manager-1';
const batchRun=R.createEngineRun({taskId:batchOwner.taskId,taskCreatedAt:batchOwner.createdAt,itemIndex:batchItem.index,
 engineId:'bing-visual-uk',region:'en-GB',attemptId:batchAttempt,engineRunId:'batch-run-1',
 managerTaskId:batchManagerId,managerGeneration:batchOwner.createdAt,
 evidenceRefs:[{kind:'source-input',sha256:sha}]},1700000000101);
const batchStatus={name:'Bing UK',status:'searching',managerJob:{version:1,batchTaskId:batchOwner.taskId,
 batchGeneration:batchOwner.createdAt,itemIndex:batchItem.index,engineId:'bing-visual-uk',attemptId:batchAttempt,
 managerTaskId:batchManagerId,managerGeneration:batchOwner.createdAt,region:'en-GB',state:'running',
 runtimeVersion:2,runtime:batchRun}};
A.equal(batchUi.batchEngineRuntime(batchStatus,'bing-visual-uk',batchItem)?.attemptId,batchAttempt);
A.equal(batchUi.label(batchStatus,'bing-visual-uk',batchItem),'排队中 · 证据链 1 项');
A.equal(batchUi.batchEngineRuntime(batchStatus,'google-lens',batchItem),null,
 'batch UI must not display another engine run as this provider evidence');
A.equal(batchUi.label(batchStatus,'google-lens',batchItem),'搜索中');
const interruptedBatch={...batchStatus,status:'interrupted',managerJob:{...batchStatus.managerJob,state:'interrupted',
 runtime:R.transitionRun(batchRun,'interrupted',{now:1700000000102,phase:'worker-restarted',code:'WORKER_RESTARTED'})}};
A.ok(batchUi.label(interruptedBatch,'bing-visual-uk',batchItem).startsWith('已中断·需手动继续'),
 'batch UI surfaces worker restart and manual-resume state');
A.equal(batchUi.label(interruptedBatch,'bing-visual-uk',batchItem).includes(sha),false,
 'batch UI shows evidence count without exposing the digest');
console.log('MULTI_ENGINE_TASK_RUNTIME_CONTRACT_ASSERTIONS_DEFINED');
