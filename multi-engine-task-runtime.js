/* Multi-engine task runtime contracts. Execution remains owned by the existing global scheduler. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouTaskRuntime=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const STATES=new Set(["queued","preparing","uploading","handoff-uncertain","waiting-result","result-timeout","collecting","partial","succeeded","paused","recovering","interrupted","failed","cancelled"]);
 const NEXT={
  queued:["preparing","uploading","waiting-result","collecting","paused","recovering","interrupted","failed","cancelled"],
  preparing:["uploading","waiting-result","collecting","partial","succeeded","paused","recovering","interrupted","failed","cancelled"],
  uploading:["handoff-uncertain","waiting-result","partial","succeeded","paused","recovering","interrupted","failed","cancelled"],
  "handoff-uncertain":["recovering","succeeded","failed","interrupted","cancelled"],
  "waiting-result":["collecting","result-timeout","partial","succeeded","paused","recovering","interrupted","failed","cancelled"],
  "result-timeout":["recovering","failed","interrupted","cancelled"],
  collecting:["succeeded","partial","paused","recovering","interrupted","failed","cancelled"],
  partial:["recovering","succeeded","failed","cancelled"],
  paused:["recovering","failed","cancelled"],
  recovering:["queued","preparing","uploading","handoff-uncertain","waiting-result","result-timeout","collecting","partial","succeeded","interrupted","failed","cancelled"],
  interrupted:["recovering","failed","cancelled"],
  failed:["recovering","cancelled"],
  succeeded:[],
  cancelled:[]
 };
 const plain=x=>{if(!x||typeof x!=="object"||Array.isArray(x)||Object.prototype.toString.call(x)!=="[object Object]")return false;const p=Object.getPrototypeOf(x);return p===Object.prototype||!!p&&Object.getPrototypeOf(p)===null;};
 const safeId=x=>typeof x==="string"&&x.length>=1&&x.length<=180&&/^[A-Za-z0-9:_-]+$/.test(x);
 const safeRegion=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(x);
 const EVIDENCE_KINDS=new Set(["source-input","committed-image-set","staged-image-set","original-file","download-verification","upload-receipt"]);
 const validEvidence=row=>plain(row)&&EVIDENCE_KINDS.has(row.kind)&&safeSha(row.sha256)&&(row.count===undefined||Number.isSafeInteger(row.count)&&row.count>=0);
 const safeText=(x,max=256)=>typeof x==="string"&&x.length>0&&x.length<=max&&x===x.trim()&&!/[\x00-\x1f\x7f]/.test(x);
 const safePhase=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9:_-]{0,63}$/.test(x);
 const safeCode=x=>typeof x==="string"&&/^[A-Z0-9_:-]{1,96}$/.test(x)?x:"";
 const safeSha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/i.test(x);
 const time=x=>Number.isSafeInteger(x)&&x>0&&x<=8640000000000000;
 function validateRun(r){
  if(!plain(r)||r.version!==2||!safeId(r.taskId)||!time(r.taskCreatedAt)||!safeId(r.engineId)||
   !((r.itemIndex===null)||Number.isSafeInteger(r.itemIndex)&&r.itemIndex>=0)||!safeId(r.attemptId)||!safeId(r.managerTaskId)||!Number.isSafeInteger(r.managerGeneration)||r.managerGeneration<0||
   typeof r.engineRunId!=="string"||!r.engineRunId||r.engineRunId.length>1024||
   typeof r.runId!=="string"||!r.runId||r.runId.length>2048||
   !(r.region===null||safeRegion(r.region))||!STATES.has(r.state)||!time(r.createdAt)||!time(r.updatedAt)||r.updatedAt<r.createdAt||
   !(r.tabId===null||Number.isSafeInteger(r.tabId)&&r.tabId>=0)||
   !(r.documentId===null||safeText(r.documentId,256))||
   !(r.checkpointDigest===null||safeSha(r.checkpointDigest))||
   !(r.errorCode===""||safeCode(r.errorCode))||
   !(r.phase===""||safePhase(r.phase))||
   !Array.isArray(r.pageBindings)||r.pageBindings.length>32||
   !Array.isArray(r.evidenceRefs)||r.evidenceRefs.length>128||r.evidenceRefs.some(x=>!validEvidence(x))||
   !Array.isArray(r.events)||r.events.length<1||r.events.length>64)throw Error("ENGINE_RUN_INVALID");
  for(const b of r.pageBindings)if(!plain(b)||!Number.isSafeInteger(b.tabId)||b.tabId<0||!safeText(b.documentId,256)||!time(b.at))throw Error("ENGINE_RUN_PAGE_BINDING_INVALID");
  for(let i=0;i<r.events.length;i++){const e=r.events[i];if(!plain(e)||e.sequence!==i+1||!STATES.has(e.state)||!time(e.at)||!(e.code===""||safeCode(e.code))||!(e.phase===""||safePhase(e.phase)))throw Error("ENGINE_RUN_EVENT_INVALID");}
  return r;
 }
 function eventFor(run,state,at,code,phase){
  if(run.events.length>=64)throw Error("ENGINE_RUN_EVENT_LIMIT");
  return {sequence:run.events.length+1,state,at,code:safeCode(code),phase:safePhase(phase)?phase:""};
 }
 function createEngineRun(input={},now=Date.now()){
  if(!plain(input))throw Error("ENGINE_RUN_INPUT_INVALID:object");
  const invalid=[];
  if(!safeId(input.taskId))invalid.push("taskId");if(!time(input.taskCreatedAt))invalid.push("taskCreatedAt");if(!safeId(input.engineId))invalid.push("engineId");
  if(!(input.itemIndex===null||input.itemIndex===undefined||Number.isSafeInteger(input.itemIndex)&&input.itemIndex>=0))invalid.push("itemIndex");
  if(!safeId(input.attemptId))invalid.push("attemptId");if(!safeId(input.managerTaskId))invalid.push("managerTaskId");
  if(!Number.isSafeInteger(input.managerGeneration)||input.managerGeneration<0)invalid.push("managerGeneration");
  if(typeof input.engineRunId!=="string"||!input.engineRunId||input.engineRunId.length>1024)invalid.push("engineRunId");
  if(!(input.region===null||input.region===undefined||safeRegion(input.region)))invalid.push("region");if(!time(now))invalid.push("now");
  if(invalid.length)throw Error("ENGINE_RUN_INPUT_INVALID:"+invalid.join(","));
  const run={version:2,taskId:input.taskId,taskCreatedAt:input.taskCreatedAt,engineId:input.engineId,
   region:input.region||null,itemIndex:input.itemIndex===undefined?null:input.itemIndex,attemptId:input.attemptId,engineRunId:input.engineRunId,
   runId:JSON.stringify([input.taskId,input.taskCreatedAt,input.itemIndex===undefined?null:input.itemIndex,input.engineId,input.attemptId]),
   managerTaskId:input.managerTaskId,managerGeneration:input.managerGeneration,
   state:"queued",phase:"queued",createdAt:now,updatedAt:now,tabId:null,documentId:null,
   pageBindings:[],checkpointDigest:null,errorCode:"",evidenceRefs:[],
   events:[{sequence:1,state:"queued",at:now,code:"",phase:"queued"}]};
  return Array.isArray(input.evidenceRefs)&&input.evidenceRefs.length?appendEvidence(run,input.evidenceRefs,now):validateRun(run);
 }
 function appendEvidence(run,evidenceRows,now=Date.now()){
  validateRun(run);
  if(!Array.isArray(evidenceRows)||!time(now))throw Error("ENGINE_RUN_EVIDENCE_INPUT_INVALID");
  const refs=[...run.evidenceRefs],seen=new Set(refs.map(x=>JSON.stringify([x.kind,x.sha256,x.count??null])));
  for(const row of evidenceRows){
   if(!validEvidence(row))throw Error("ENGINE_RUN_EVIDENCE_INVALID");
   const clean={kind:row.kind,sha256:row.sha256.toLowerCase(),...(row.count===undefined?{}:{count:row.count})};
   const key=JSON.stringify([clean.kind,clean.sha256,clean.count??null]);
   if(!seen.has(key)){if(refs.length>=128)throw Error("ENGINE_RUN_EVIDENCE_LIMIT");refs.push(clean);seen.add(key);}
  }
  return validateRun({...run,evidenceRefs:refs,updatedAt:Math.max(run.updatedAt,now)});
 }
 function transitionRun(run,nextState,options={}){
  validateRun(run);
  if(!STATES.has(nextState)||!plain(options))throw Error("ENGINE_RUN_TRANSITION_INVALID");
  const at=options.now===undefined?Date.now():options.now;
  if(!time(at)||at<run.updatedAt)throw Error("ENGINE_RUN_TIME_INVALID");
  if(nextState!==run.state&&!(NEXT[run.state]||[]).includes(nextState))throw Error("ENGINE_RUN_TRANSITION_FORBIDDEN:"+run.state+":"+nextState);
  let next={...run,updatedAt:at};
  const phase=safePhase(options.phase)?options.phase:run.phase,code=safeCode(options.code);
  if(nextState!==run.state||phase!==run.phase||code!==run.errorCode){
   next.state=nextState;next.phase=phase;next.errorCode=code;
   next.events=[...run.events,eventFor(run,nextState,at,code,phase)];
  }
  if(options.checkpointDigest!==undefined){
   if(options.checkpointDigest!==null&&!safeSha(options.checkpointDigest))throw Error("ENGINE_RUN_CHECKPOINT_DIGEST_INVALID");
   next.checkpointDigest=options.checkpointDigest?options.checkpointDigest.toLowerCase():null;
  }
  if(options.pageContext!==undefined&&options.pageContext!==null){
   const p=options.pageContext;
   if(!plain(p)||!Number.isSafeInteger(p.tabId)||p.tabId<0||!safeText(p.documentId,256))throw Error("ENGINE_RUN_PAGE_CONTEXT_INVALID");
   const previous=next.pageBindings[next.pageBindings.length-1];
   if(!previous||previous.tabId!==p.tabId||previous.documentId!==p.documentId){
    if(next.pageBindings.length>=32)throw Error("ENGINE_RUN_PAGE_BINDING_LIMIT");
    next.pageBindings=[...next.pageBindings,{tabId:p.tabId,documentId:p.documentId,at}];
   }
   next.tabId=p.tabId;next.documentId=p.documentId;
  }
  next=appendEvidence(next,options.evidenceRefs||[],at);
  return validateRun(next);
 }
 function matchesContext(run,expected={}){
  try{validateRun(run);}catch{return false;}
  if(!plain(expected))return false;
  for(const key of ["taskId","taskCreatedAt","itemIndex","engineId","region","attemptId","engineRunId","managerTaskId","managerGeneration","tabId","documentId"])
   if(Object.hasOwn(expected,key)&&run[key]!==expected[key])return false;
  return true;
 }
 function uploadReceiptState(status){
  const receipt=status?.uploadResultEvidence,stage=String(status?.stage||"").toUpperCase();
  const handoffMayHaveOccurred=receipt?.handoffMayHaveOccurred===true||receipt?.writeAttemptEvidence===true||receipt?.resultEvidenceConfirmed===true||/HANDOFF_RETURNED|HANDOFF_UNCERTAIN/.test(stage);
  const uploadIntent=status?.uploadIntent===true||/UPLOAD|FILE_INPUT|HANDOFF/.test(stage)||handoffMayHaveOccurred;
  return {uploadIntent,handoffMayHaveOccurred,resultConfirmed:receipt?.resultEvidenceConfirmed===true};
 }
 function stateFromEngineStatus(status){
  if(!plain(status))return "interrupted";
  const value=typeof status.status==="string"?status.status:"";
  const upload=uploadReceiptState(status);
  if(value==="pending"){
   if(upload.uploadIntent&&upload.resultConfirmed)return "waiting-result";
   if(upload.uploadIntent)return upload.handoffMayHaveOccurred?"handoff-uncertain":"uploading";
   return "queued";
  }
  if(value==="paused")return "paused";
  if(value==="interrupted"||value==="verification-required"||value==="manual")return "interrupted";
  if(value==="cancelled"){
   if(upload.uploadIntent&&upload.handoffMayHaveOccurred&&!upload.resultConfirmed)return "handoff-uncertain";
   return "cancelled";
  }
  // A provider failure after a possible file handoff is still an unknown
  // upload outcome until this attempt's result receipt is confirmed.
  if(value==="failed"||value==="site-unreachable"){
   if(upload.uploadIntent&&upload.handoffMayHaveOccurred&&!upload.resultConfirmed)return "handoff-uncertain";
   return "failed";
  }
  // Provider terminal labels cannot replace this engine attempt's upload receipt.
  if(upload.uploadIntent&&!upload.resultConfirmed)return upload.handoffMayHaveOccurred?"handoff-uncertain":"uploading";
  if(value==="partial")return "partial";
  if(value==="done"||value==="success"||value==="no-results")return "succeeded";
  if(value==="searching"||value==="continuing"){
   const stage=String(status.stage||"").toUpperCase();
   const hasPage=Number.isSafeInteger(status.page)&&status.page>0||/COLLECT|PAGE_COMMITTED|RESULT_IMAGES/.test(stage);
   if(hasPage)return "collecting";
   if(upload.resultConfirmed)return "waiting-result";
   if(upload.uploadIntent)return "uploading";
   if(/RESULT_READY|READINESS|WAITING/.test(stage))return "waiting-result";
   return "preparing";
  }
  return "interrupted";
 }
 function managerStateFromRun(state){
  if(!STATES.has(state))throw Error("ENGINE_RUN_MANAGER_STATE_INVALID");
  if(state==="queued")return "queued";
  if(state==="failed")return "failed";
  if(state==="cancelled")return "cancelled";
  if(state==="interrupted")return "interrupted";
  if(state==="succeeded"||state==="partial")return "done";
  return "running";
 }
 function transitionFromEngineStatus(run,status,options={}){
  validateRun(run);
  if(!plain(options))throw Error("ENGINE_RUN_TRANSITION_INVALID");
  let nextState=stateFromEngineStatus(status);
  const now=options.now===undefined?Date.now():options.now;
  let current=run;
  const step=(state,phase)=>{current=transitionRun(current,state,{now,phase});};
  const uploadReceipt=uploadReceiptState(status);
  // Upload intent is sticky across provider snapshots. Some providers omit
  // receipt fields on later status notifications; that omission must never
  // erase an earlier upload attempt, including when a generic provider
  // failure cannot distinguish pre-handoff from post-handoff.
  const uploadAttemptRecorded=current.events.some(event=>event.state==="uploading"||event.state==="handoff-uncertain");
  const uploadReceiptConfirmed=uploadReceipt.resultConfirmed||
   current.events.some(event=>event.phase==="upload-result-confirmed");
  if(uploadAttemptRecorded&&!uploadReceiptConfirmed&&nextState==="failed"&&
   ["uploading","handoff-uncertain","recovering"].includes(current.state))
   nextState="handoff-uncertain";
  if(uploadAttemptRecorded&&!uploadReceiptConfirmed&&nextState==="cancelled"&&
   ["uploading","handoff-uncertain","recovering"].includes(current.state))
   nextState="handoff-uncertain";
  if(nextState==="queued"&&run.state!=="queued")return run;
  // A provider may later send an explicit unconfirmed receipt after the
  // runtime has already entered result collection. Reject that regression;
  // only an in-flight upload may transition into handoff-uncertain.
  if(uploadReceipt.uploadIntent&&!uploadReceipt.resultConfirmed&&
   ["waiting-result","collecting","partial","succeeded"].includes(current.state))
   throw Error("ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED");
  if(uploadAttemptRecorded&&!uploadReceiptConfirmed&&
   (["waiting-result","collecting","partial","succeeded"].includes(nextState)||
    ["partial","done","success","no-results"].includes(status?.status)))
   throw Error("ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED");
  if(uploadReceipt.uploadIntent&&!uploadReceipt.resultConfirmed&&["collecting","partial","succeeded"].includes(nextState))
   throw Error("ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED");
  if(current.state==="queued"&&nextState==="handoff-uncertain")step("preparing","preparing");
  if(current.state==="queued"&&["uploading","handoff-uncertain"].includes(nextState))step("uploading","uploading");
  if(current.state==="queued"&&uploadReceipt.uploadIntent&&uploadReceipt.resultConfirmed)step("preparing","preparing");
  if(current.state==="preparing"&&nextState==="handoff-uncertain")step("uploading","uploading");
  if(current.state==="preparing"&&uploadReceipt.uploadIntent&&uploadReceipt.resultConfirmed)step("uploading","uploading");
  if(current.state==="uploading"&&["waiting-result","collecting","partial","succeeded"].includes(nextState))step("waiting-result","upload-result-confirmed");
  if(current.state==="handoff-uncertain"&&["waiting-result","collecting","partial","succeeded"].includes(nextState))step("recovering","upload-receipt-reconciled");
  if(current.state==="recovering"&&uploadReceipt.uploadIntent&&uploadReceipt.resultConfirmed&&
   ["waiting-result","collecting","partial","succeeded"].includes(nextState))step("waiting-result","upload-result-confirmed");
  if(nextState===current.state){
   const code=typeof options.code==="string"?options.code:"";
   if(!code||code===current.errorCode)return current;
  }
  return transitionRun(current,nextState,{...options,now,phase:nextState});
 }
 function appendAttemptHistory(history,run,limit=8){
  validateRun(run);
  if(!Array.isArray(history)||history.length>32||!Number.isSafeInteger(limit)||limit<1||limit>16)
   throw Error("ENGINE_RUN_HISTORY_INPUT_INVALID");
  const seen=new Map();
  for(const previous of history){
   validateRun(previous);
   if(previous.taskId!==run.taskId||previous.taskCreatedAt!==run.taskCreatedAt||
    previous.itemIndex!==run.itemIndex||previous.engineId!==run.engineId)
    throw Error("ENGINE_RUN_HISTORY_SCOPE_MISMATCH");
   if(seen.has(previous.runId))throw Error("ENGINE_RUN_HISTORY_DUPLICATE");
   seen.set(previous.runId,previous);
  }
  const existing=seen.get(run.runId);
  if(existing){
   if(JSON.stringify(existing)!==JSON.stringify(run))throw Error("ENGINE_RUN_HISTORY_CONFLICT");
   return history.slice(-limit);
  }
  return [...history,JSON.parse(JSON.stringify(run))].slice(-limit);
 }
 function summarizeRuns(runs){
  if(!Array.isArray(runs)||runs.some(r=>{try{validateRun(r);return false;}catch{return true;}}))throw Error("ENGINE_RUN_SUMMARY_INPUT_INVALID");
  const taskScope=runs[0]&&[runs[0].taskId,runs[0].taskCreatedAt,runs[0].itemIndex];
  const engineIds=new Set(),runIds=new Set();
  for(const run of runs){
   if(taskScope&&(run.taskId!==taskScope[0]||run.taskCreatedAt!==taskScope[1]||run.itemIndex!==taskScope[2]))
    throw Error("ENGINE_RUN_SUMMARY_SCOPE_MISMATCH");
   if(engineIds.has(run.engineId)||runIds.has(run.runId))throw Error("ENGINE_RUN_SUMMARY_DUPLICATE_ENGINE");
   engineIds.add(run.engineId);runIds.add(run.runId);
  }
  const counts={};for(const state of STATES)counts[state]=0;for(const run of runs)counts[run.state]++;
  const total=runs.length,done=counts.succeeded,failed=counts.failed;
  const active=counts.preparing+counts.uploading+counts["waiting-result"]+counts.collecting+counts.recovering;
  const needsAttention=counts.paused+counts.interrupted+counts["handoff-uncertain"]+counts["result-timeout"]+counts.partial+failed;
  let state="empty";
  if(total&&done===total)state="succeeded";
  else if(active)state="running";
  else if(total&&failed===total)state="failed";
  else if(total&&counts.cancelled===total)state="cancelled";
  else if(needsAttention)state="needs-attention";
  else if(done||counts.partial)state="partial";
  else if(total)state="queued";
  return {state,total,done,failed,queued:counts.queued,active,needsAttention,counts};
 }
 return Object.freeze({version:2,STATES,EVIDENCE_KINDS,NEXT,validateRun,createEngineRun,appendEvidence,transitionRun,matchesContext,stateFromEngineStatus,managerStateFromRun,transitionFromEngineStatus,appendAttemptHistory,summarizeRuns});
});
