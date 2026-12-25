'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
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
  const sourceMetrics={googleUploadModalCount:2,googleUploadModalTriggerCount:1,
    googleUploadModalInputAssociated:true,excludedUnreadableFrames:3};
  const full=report([event('GOOGLE_UPLOAD_PROBE','failed',100,{metrics:sourceMetrics,errorCode:'UPLOAD_CONTROL_AMBIGUOUS'})]);
  const roundTrip=full.chains[0].timeline[0].metrics;
  A.equal(roundTrip.googleQdEQIcPopupCount,2);
  A.equal(roundTrip.googleTAPGcTriggerCount,1);
  A.equal(roundTrip.googleFileControlAssociated,true);
  A.equal(roundTrip.unreadableIframeCount,3);
  const serialized=JSON.stringify(full);
  for(const secret of ['https://private.example','token=secret','data:image','encoded_image='])A.equal(serialized.includes(secret),false);
  console.log('PASS Google Lens DOM counters and iframe diagnostics survive full BugChain report serialization with privacy fence');
}
console.log('TOTAL 5 bug-chain operation-boundary/privacy regressions PASS');
