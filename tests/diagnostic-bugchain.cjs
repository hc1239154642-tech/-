'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const B=require('../diagnostic-bugchain');
const diagnosticsUi=fs.readFileSync('diagnostics.js','utf8');
const background=fs.readFileSync('background.js','utf8');
A.ok(diagnosticsUi.includes('chain.estimatedDistinctFailureRecords'),'diagnostics UI must retain estimated distinct historical failure count');
A.ok(diagnosticsUi.includes('chain.latestOperationFailureRecords'),'diagnostics UI must distinguish current-operation failures from history');
A.ok(diagnosticsUi.includes('本次操作故障'),'diagnostics UI must label current-operation failure evidence');
A.ok(diagnosticsUi.includes('googleUploadModalCount:"Google上传窗"'),'diagnostics UI must expose the Google Lens upload modal count');
A.ok(diagnosticsUi.includes('excludedUnreadableFrames:"不可读帧"'),'diagnostics UI must distinguish unreadable iframe coverage');
A.ok(diagnosticsUi.includes('googleUploadModalInputAssociated:"文件控件已关联"'),'diagnostics UI must expose whether the exact Google file control is associated');
const recordDiagnostic=background.slice(background.indexOf("function recordEngineDiagnostic(entry)"));
const metricsStart=recordDiagnostic.indexOf("for (const key of [");
const metricsEnd=recordDiagnostic.indexOf("]) {",metricsStart);
A.ok(metricsStart>=0&&metricsEnd>metricsStart,"recordEngineDiagnostic must have a bounded metrics allowlist");
const upstreamMetricKeys=[...recordDiagnostic.slice(metricsStart,metricsEnd).matchAll(/"([^"]+)"/g)].map(match=>match[1]);
for(const key of ["googleUploadModalCount","googleUploadModalTriggerCount","googleUploadModalScoped","googleUploadModalInputAssociated","excludedUnreadableFrames","excludedFrames","scannedFrames","probeComplete","probeIncomplete","fileInputs","handoffAttempted","fileInputAccepted"])A.ok(upstreamMetricKeys.includes(key),"production diagnostic log allowlist must retain "+key);
A.ok(recordDiagnostic.includes("const allowedProbeReasons=new Set(")&&recordDiagnostic.includes("safe.metrics.truncationReasons=reasons"),"only finite frame probe reason enums may be retained");
const taskId='908c42da-2513-4e6b-85a3-e751b837f8a3';
const engineId='yandex-tr';
function event(stage,status,createdAt,extra={}) {
  return {taskId,engineId,stage,status,createdAt,page:0,count:0,durationMs:0,errorCode:'',...extra};
}
function report(events,logs=[]) {
  return B.buildReport({events,logs,taskId,version:'4.0.0.28',limit:150});
}
{
  const events=[
    event('UPLOAD_FILE_INPUT_SET','searching',10),
    event('AUTO_READ_RECOVERY_FAILED','failed',20,{errorCode:'CONTEXT_LOST'}),
    event('WAIT_YANDEX_CBIR','failed',30,{errorCode:'RESULT_CONTEXT_CHANGED',durationMs:121014}),
    event('EXISTING_RESULTS_STARTED','searching',40),
    event('CONTINUATION_DONE','done',50,{page:1,count:20,durationMs:5990})
  ];
  const logs=[{...events[2],id:'diag-1',browserFamily:'Chrome',kind:'diagnostic'}];
  const chain=report(events,logs).chains[0];
  A.equal(chain.finalStatus,'done');
  A.equal(chain.failureCount,3);
  A.equal(chain.estimatedDistinctFailureRecords,2);
  A.equal(chain.latestOperationFailureRecords,0);
  A.equal(chain.estimatedLatestDistinctFailureRecords,0);
  A.equal(chain.failureStage,'');
  A.equal(chain.errorCode,'');
  A.equal(chain.retainedCount,20);
  console.log('PASS existing-results continuation clears stale latest-operation failure while retaining history');
}
{
  const events=[
    event('WAIT_RESULT_ROUTE','failed',10,{errorCode:'RESULT_CONTEXT_CHANGED'}),
    event('EXISTING_RESULTS_STARTED','searching',20),
    event('CONTINUATION_FAILED','failed',30,{errorCode:'RESULT_PARSE_EMPTY'})
  ];
  const chain=report(events).chains[0];
  A.equal(chain.finalStatus,'failed');
  A.equal(chain.latestOperationFailureRecords,1);
  A.equal(chain.failureStage,'CONTINUATION_FAILED');
  A.equal(chain.errorCode,'RESULT_PARSE_EMPTY');
  console.log('PASS current continuation failure remains attributed to latest operation');
}
{
  const events=[
    event('UPLOAD_FAILED','failed',10,{errorCode:'UPLOAD_CONTROL_NOT_FOUND'}),
    event('RETRY_STARTED','searching',20),
    event('RETRY_REPLACED','done',30,{count:42,page:3}),
    event('RETRY','success',31,{errorCode:'OK',count:42})
  ];
  const chain=report(events).chains[0];
  A.equal(chain.finalStatus,'success');
  A.equal(chain.failureCount,1);
  A.equal(chain.latestOperationFailureRecords,0);
  A.equal(chain.retainedCount,42);
  console.log('PASS successful retry retains prior failure as history, not current failure');
}

{
  const attemptRef='00000000-0000-4000-8000-000000000101';
  const tabRef='00000000-0000-4000-8000-000000000102';
  const chain=report([
    event('COLLECTOR_TAB_BOUND','searching',10,{attemptRef,tabRef}),
    event('COLLECTOR_GROUP_UNAVAILABLE','searching',11,{attemptRef,tabRef,errorCode:'COLLECTOR_GROUP_READ_FAILED'}),
    event('COLLECTOR_DOCUMENT_BOUND','searching',12,{attemptRef,tabRef,documentRef:'00000000-0000-4000-8000-000000000103'})
  ]).chains[0];
  A.equal(chain.finalStatus,'unknown','binding diagnostics must not become a terminal search outcome');
  A.equal(chain.observedContexts[0].observedEvents,3);
  A.equal(chain.observedContexts[0].linkedPhaseEvents,0);
  A.equal(chain.timeline[1].stage,'COLLECTOR_GROUP_UNAVAILABLE');
  A.equal(chain.timeline[1].errorCode,'COLLECTOR_GROUP_READ_FAILED');
  A.equal(Object.hasOwn(chain.timeline[1],'groupRef'),false,'unavailable group must remain unbound');
  console.log('PASS group lookup failure remains visible as binding-only evidence, not a false terminal result');
}
{
  const attemptRef='00000000-0000-4000-8000-000000000201';
  const tabRef='00000000-0000-4000-8000-000000000202';
  const groupRef='00000000-0000-4000-8000-000000000203';
  const previousDocumentRef='00000000-0000-4000-8000-000000000204';
  const documentRef='00000000-0000-4000-8000-000000000205';
  const chain=report([
    event('COLLECTOR_TAB_BOUND','searching',10,{attemptRef,tabRef}),
    event('COLLECTOR_GROUP_OBSERVED','searching',11,{attemptRef,tabRef,groupRef}),
    event('COLLECTOR_DOCUMENT_BOUND','searching',12,{attemptRef,tabRef,groupRef,documentRef:previousDocumentRef}),
    event('COLLECTOR_DOCUMENT_REPLACED','searching',13,{attemptRef,tabRef,groupRef,previousDocumentRef,documentRef})
  ]).chains[0];
  A.equal(chain.finalStatus,'unknown','document replacement evidence must remain binding-only');
  A.equal(chain.observedContexts[0].observedEvents,4);
  A.equal(chain.observedContexts[0].linkedPhaseEvents,0);
  const replacement=chain.timeline[3];
  A.equal(replacement.stage,'COLLECTOR_DOCUMENT_REPLACED');
  A.equal(replacement.previousDocumentRef,previousDocumentRef);
  A.equal(replacement.documentRef,documentRef);
  A.equal(replacement.attemptRef,attemptRef);
  A.equal(replacement.tabRef,tabRef);
  A.equal(replacement.groupRef,groupRef);
  A.equal(Object.hasOwn(replacement,'documentId'),false);A.equal(Object.hasOwn(replacement,'url'),false);
  console.log('PASS same-attempt/tab/group Document replacement is explicitly linked as binding-only BugChain evidence');
}
{
  const safe=B.metrics({
    fileInputs:1,eligibleInputs:0,rankedInputs:0,
    probeComplete:false,probeIncomplete:true,truncated:true,
    scopeCount:3,scannedNodes:240,scannedFrames:2,excludedCrossOriginFrames:1,excludedUnreadableFrames:2,excludedFrames:3,
    googleUploadModalCount:1,googleUploadModalTriggerCount:1,googleUploadModalScoped:true,googleUploadModalInputAssociated:true,observed:1,
    truncationReasons:['frame-cross-origin','frame-query-failed','https://private.example/path?q=secret','unknown-private-reason']
  });
  A.equal(safe.probeComplete,0);
  A.equal(safe.probeIncomplete,1);
  A.equal(safe.truncated,1);
  A.equal(safe.excludedCrossOriginFrames,1);
  A.equal(safe.excludedUnreadableFrames,2);
  A.equal(safe.excludedFrames,3);
  A.equal(safe.googleUploadModalCount,1);
  A.equal(safe.googleUploadModalTriggerCount,1);
  A.equal(safe.googleUploadModalScoped,1);
  A.equal(safe.googleUploadModalInputAssociated,1);
  A.equal(safe.googleQdEQIcPopupCount,1);
  A.equal(safe.googleTAPGcTriggerCount,1);
  A.equal(safe.googleFileControlAssociated,true);
  A.equal(safe.unreadableIframeCount,2);
  const malformed=B.metrics({googleUploadModalScoped:"https://private.example/?token=secret",excludedUnreadableFrames:-4});
  A.equal(malformed.googleUploadModalScoped,0);
  A.equal(malformed.excludedUnreadableFrames,0);
  A.equal(malformed.unreadableIframeCount,0);
  A.equal(B.metrics({googleUploadModalInputAssociated:"https://private.example/?token=secret"}).googleFileControlAssociated,false);
  A.deepEqual(safe.truncationReasons,['frame-cross-origin','frame-query-failed']);
  A.equal(Object.hasOwn(safe,'url'),false);
  console.log('PASS probe completeness and allowlisted frame failure reasons survive BugChain serialization without raw URL leakage');
}
{
  const sourceMetrics={pageLoadMs:850,googleUploadModalCount:2,googleUploadModalTriggerCount:1,
    googleUploadModalInputAssociated:true,excludedUnreadableFrames:3};
  const full=report([event('GOOGLE_UPLOAD_PROBE','failed',100,{metrics:sourceMetrics,errorCode:'UPLOAD_CONTROL_AMBIGUOUS'})]);
  const roundTrip=full.chains[0].timeline[0].metrics;
  A.equal(roundTrip.pageLoadMs,850);
  A.equal(roundTrip.googleQdEQIcPopupCount,2);
  A.equal(roundTrip.googleTAPGcTriggerCount,1);
  A.equal(roundTrip.googleFileControlAssociated,true);
  A.equal(roundTrip.unreadableIframeCount,3);
  const serialized=JSON.stringify(full);
  for(const secret of ['https://private.example','token=secret','data:image','encoded_image='])A.equal(serialized.includes(secret),false);
  console.log('PASS Google Lens DOM counters and iframe diagnostics survive full BugChain report serialization with privacy fence');
}

(async()=>{
  const recorderStart=background.indexOf("function recordEngineDiagnostic(entry)");
  const recorderEnd=background.indexOf("\n\nchrome.runtime.onConnect",recorderStart);
  A.ok(recorderStart>=0&&recorderEnd>recorderStart,"production diagnostic recorder must be extractable");
  const recorderSource=background.slice(recorderStart,recorderEnd);
  const persisted={diagnosticLogs:[],engineHealth:{}};
  const input={
    taskId:"google-upload-diagnostic-task",engineId:"google-lens-au",engineName:"Google Lens",
    stage:"GOOGLE_UPLOAD_PROBE",status:"failed",durationMs:1200,count:0,
    error:"https://private.example/upload?token=secret",
    metrics:{
      fileInputs:1,eligibleInputs:1,rankedInputs:1,entryControls:1,
      handoffAttempted:1,fileInputAccepted:1,probeComplete:false,probeIncomplete:true,
      truncated:true,scopeCount:1,scannedNodes:12,scannedFrames:3,
      excludedCrossOriginFrames:1,excludedUnreadableFrames:2,excludedFrames:3,
      googleUploadModalCount:1,googleUploadModalTriggerCount:1,
      googleUploadModalScoped:1,googleUploadModalInputAssociated:1,observed:1,
      truncationReasons:["frame-cross-origin","frame-query-failed","https://private.example/?token=secret","private-unlisted-reason"]
    }
  };
  const context={
    input,diagnosticQueue:Promise.resolve(),
    chrome:{storage:{local:{
      get:async()=>({diagnosticLogs:persisted.diagnosticLogs,engineHealth:persisted.engineHealth}),
      set:async value=>Object.assign(persisted,value)
    }}},
    crypto:{randomUUID:()=>"google-upload-diagnostic-id"},
    navigator:{userAgent:"Chrome/142"},
    JingSouEngineHealth:{observation:()=>({status:"failed"})},
    console:{error:error=>{throw error;}}
  };
  const completion=vm.runInNewContext(recorderSource+"\nrecordEngineDiagnostic(input);",context);
  await completion;
  const safe=persisted.diagnosticLogs[0];
  A.ok(safe,"production recordEngineDiagnostic must persist the Google diagnostic");
  for(const [key,value] of Object.entries({
    googleUploadModalCount:1,googleUploadModalTriggerCount:1,
    googleUploadModalScoped:1,googleUploadModalInputAssociated:1,
    excludedUnreadableFrames:2,excludedCrossOriginFrames:1,excludedFrames:3,
    scannedFrames:3,fileInputs:1,handoffAttempted:1,fileInputAccepted:1
  }))A.equal(safe.metrics[key],value,"production storage allowlist must preserve "+key);
  A.deepEqual(Array.from(safe.metrics.truncationReasons),["frame-cross-origin","frame-query-failed"]);
  const storedJson=JSON.stringify(persisted);
  for(const secret of ["https://private.example","token=secret","data:image","encoded_image="])A.equal(storedJson.includes(secret),false);
  const full=B.buildReport({events:[],logs:persisted.diagnosticLogs,taskId:input.taskId,version:"4.0.0.28",limit:150});
  const timelineMetrics=full.chains[0].timeline[0].metrics;
  A.equal(timelineMetrics.googleQdEQIcPopupCount,1);
  A.equal(timelineMetrics.googleTAPGcTriggerCount,1);
  A.equal(timelineMetrics.googleFileControlAssociated,true);
  A.equal(timelineMetrics.unreadableIframeCount,2);
  const reportJson=JSON.stringify(full);
  for(const secret of ["https://private.example","token=secret","data:image","encoded_image="])A.equal(reportJson.includes(secret),false);
  console.log("PASS production recordEngineDiagnostic storage -> BugChain timeline round-trip; Google counters, unreadable iframe count and privacy fence");
})().catch(error=>{console.error(error);process.exitCode=1;});

console.log('TOTAL 6 bug-chain operation-boundary/privacy regressions PASS');
