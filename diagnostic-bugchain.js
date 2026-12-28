/* JingSou v1.20 local bug-chain serializer.
 * Strict allowlists: never put image bytes, URLs, query terms or page text in exports.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouBugChain=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const LIMIT_EVENTS=1000,LIMIT_LOGS=500;
const booleanKeys=["googleFileControlAssociated"];
const numericKeys=["rawImages","visibleImages","mediaCards","cssMedia","embeddedYandex",
 "parsed","merged","pageLoadMs","firstResultMs","firstBatchParsed","firstBatchAdded",
 "firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs","totalPages",
 "sourceBytes","uploadBytes","sourceWidth","sourceHeight","uploadWidth","uploadHeight","normalized","dimensionsVerified","fileInputs","eligibleInputs","rankedInputs","entryControls","handoffAttempted","fileInputAccepted","probeComplete","probeIncomplete","truncated","scopeCount","scannedNodes","scannedFrames","excludedCrossOriginFrames","excludedUnreadableFrames","excludedFrames","googleUploadModalCount","googleUploadModalTriggerCount","googleUploadModalScoped","googleUploadModalInputAssociated","observed","queueWaitMs","pinterestEntryClicks","pinterestRedClicks","pinterestCameraClicks","kzEntryClicks","entryRebound","recoveryCandidates","recoveryRejected","rotationAngle","originalWidth","originalHeight","rotatedWidth","rotatedHeight","googleQdEQIcPopupCount","googleTAPGcTriggerCount","unreadableIframeCount","handoffStage","handoffFailureStage"];
const mismatchFieldAllowlist=new Set(["runtime-version","run-id","runtime-state","runtime-updated-at","manager-state","manager-identity","evidence-refs","attempt-history","result-evidence-refs"]);
function mismatchFields(value){
 if(!Array.isArray(value))return [];
 return [...new Set(value.filter(field=>typeof field==="string"&&mismatchFieldAllowlist.has(field)))].slice(0,12);
}
function localMinuteStamp(date=new Date()){
 const pad=n=>String(n).padStart(2,"0");
 return [String(date.getFullYear()).padStart(4,"0"),pad(date.getMonth()+1),pad(date.getDate()),pad(date.getHours()),pad(date.getMinutes())].join("-");
}
function exportFilename(date=new Date()){return localMinuteStamp(date)+".json";}
/* N-003: verify the browser's actual saved basename, not the requested name.
 * No Blob UUID: use a local data URL for these bounded, sanitized reports.
 * The optional Blob fallback handles oversized reports without truncation.
 */
function savedName(item){return String(item?.filename||"").split(/[\\/]/).pop();}
function matchesSavedName(expected,actual){
  return actual===expected||(
    (/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}\.json$/.test(expected)||/^镜搜-Bug链-V[\d.]+-\d{8}-\d{6}\.json$/.test(expected))&&
    actual.startsWith(expected.slice(0,-5))&&/^ \([1-9]\d*\)\.json$/.test(actual.slice(expected.length-5))
  );
}
async function saveReport(report,{date=new Date(),downloads=globalThis.chrome?.downloads,timeoutMs=120000}={}){
  const filename=globalThis.JingSouExportNames&&report?.version?globalThis.JingSouExportNames.filename("Bug链",report.version,date):exportFilename(date);
  if(!downloads?.download||!downloads?.search||!downloads?.onChanged)throw Error("BUG_EXPORT_API_UNAVAILABLE");
  const json=JSON.stringify(report,null,2);
  const bytes=new TextEncoder().encode(json);
  let binary="";
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
  const encoded="data:application/json;charset=utf-8;base64,"+btoa(binary);
  let objectUrl=null;
  const url=encoded.length<1800000?encoded:(objectUrl=URL.createObjectURL(new Blob([json],{type:"application/json;charset=utf-8"})));
  const determining=downloads.onDeterminingFilename;
  const ownId=globalThis.chrome?.runtime?.id;
  const determine=(item,suggest)=>{
    if(ownId&&item.byExtensionId===ownId&&item.url===url)suggest({filename,conflictAction:"uniquify"});
    else suggest();
  };
  let registered=false;
  try{
    if(ownId&&determining?.addListener){determining.addListener(determine);registered=true;}
    const id=await downloads.download({url,filename,saveAs:false,conflictAction:"uniquify"});
    if(!Number.isInteger(id))throw Error("BUG_EXPORT_DOWNLOAD_NOT_CREATED");
    const item=await new Promise((resolve,reject)=>{
      let done=false,timer;
      const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);downloads.onChanged.removeListener(listener);if(err)reject(err);else resolve(value);};
      const check=async()=>{try{
        const [item]=await downloads.search({id});
        if(!item)return;
        if(item.state==="complete")finish(null,item);
        else if(item.state==="interrupted")finish(Error("BUG_EXPORT_INTERRUPTED"));
      }catch{finish(Error("BUG_EXPORT_READBACK_FAILED"));}};
      const listener=change=>{if(change.id===id&&(change.state||change.filename))void check();};
      downloads.onChanged.addListener(listener);
      timer=setTimeout(()=>finish(Error("BUG_EXPORT_CONFIRM_TIMEOUT")),timeoutMs);
      void check();
    });
    const actual=savedName(item);
    return {id,expected:filename,actual,matched:matchesSavedName(filename,actual)};
  }finally{if(registered)determining.removeListener(determine);if(objectUrl)URL.revokeObjectURL(objectUrl);}
}
function number(value,max=100000000){
 const n=Number(value);
 return Number.isFinite(n)&&n>=0?Math.min(max,Math.round(n)):0;
}
function token(value,max=80){
 return String(value||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,max);
}
function code(value){
 const str=String(value||"").toUpperCase();
 const patterns=[
  ...["COLLECTOR_TAB_BOUND_EVENT_WRITE_FAILED","COLLECTOR_TAB_READ_FAILED","COLLECTOR_TAB_PLACEMENT_UNAVAILABLE","COLLECTOR_GROUP_READ_FAILED","COLLECTOR_TAB_RECHECK_FAILED","COLLECTOR_GROUP_PLACEMENT_CHANGED","COLLECTOR_GROUP_EVENT_WRITE_FAILED"].map(x=>[x,new RegExp(x)]),
 ["UPLOAD_CONTROL_NOT_FOUND",/PRE_HANDOFF_CONTROL_NOT_FOUND/],
 ["ORIGINAL_TASK_GROUP_CHANGED",/ORIGINAL_TASK_GROUP_CHANGED/],
 ["ORIGINAL_TASK_GROUP_AMBIGUOUS",/ORIGINAL_TASK_GROUP_AMBIGUOUS/],
 ["ORIGINAL_TASK_GROUP_UNAVAILABLE",/ORIGINAL_TASK_GROUP_UNAVAILABLE/],
 ["ORIGINAL_TASK_WINDOW_UNAVAILABLE",/ORIGINAL_TASK_WINDOW_UNAVAILABLE/],
 ...["UPLOAD_PANEL_INPUT_TIMEOUT","UPLOAD_ENTRY_CLICK_UNVERIFIED","PINTEREST_UPLOAD_IN_PROGRESS","PINTEREST_PANEL_INPUT_TIMEOUT","PINTEREST_ENTRY_CLICK_UNVERIFIED","YANDEX_TR_REUPLOAD_FAILED","YANDEX_TR_LANDING_STUCK","YANDEX_RESULT_MEDIA_TIMEOUT","RESULT_ROUTE_OR_MEDIA_TIMEOUT","RETRY_CHECKPOINT_READBACK_MISMATCH","RETRY_FAILED","AUTO_RECOVERED","DYNAMIC_ADVANCE_FAILED","NOT_SEARCH_RESULT_PAGE","SEARCH_TAB_REMOVED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID"].map(x=>[x,new RegExp(x)]),
 ["SITE_REQUIRES_VERIFICATION",/CAPTCHA|RECAPTCHA|HUMAN.VERIFICATION|SITE_REQUIRES_VERIFICATION/],
 ["PINTEREST_SITE_RESULT_ERROR",/PINTEREST_SITE_RESULT_ERROR/],
 ["PINTEREST_NAVIGATION_TIMEOUT",/PINTEREST_NAVIGATION_TIMEOUT/],
 ["PINTEREST_LENS_RESULT_TIMEOUT",/PINTEREST_LENS_RESULT_TIMEOUT/],
 ["KEYWORD_QUERY_NOT_SUBMITTED",/KEYWORD_QUERY_NOT_SUBMITTED|KEYWORD_QUERY_ROUTE_NOT_READY|KEYWORD_RETRY_NAVIGATION_TIMEOUT/],
 ["YANDEX_TR_VISUAL_ENTRY_NOT_READY",/YANDEX_TR_VISUAL_ENTRY_NOT_READY/],
 ["VISUAL_ENTRY_NOT_FOUND",/VISUAL_ENTRY_NOT_FOUND/],
 ["YANDEX_UPLOAD_NOT_CONFIRMED",/YANDEX_UPLOAD_NOT_CONFIRMED/],
 ["RESULT_ROUTE_UNCONFIRMED",/RESULT_ROUTE_UNCONFIRMED/],
 ["RESULT_PARSE_EMPTY",/RESULT_PARSE_EMPTY/],
 ["UPLOAD_INPUT_EMPTY",/UPLOAD_INPUT_EMPTY/],
 ["UPLOAD_HANDOFF_UNVERIFIED",/UPLOAD_HANDOFF_UNVERIFIED/],
 ...["UPLOAD_CONTROL_AMBIGUOUS","UPLOAD_SOURCE_DECODE_FAILED","UPLOAD_SOURCE_INVALID","UPLOAD_SCRIPT_INJECTION_FAILED","UPLOAD_RUNTIME_EXCEPTION","UPLOAD_TARGET_HOST_MISMATCH","UPLOAD_BASELINE_READ_FAILED","UPLOAD_QUEUE_TIMEOUT","UPLOAD_PAGE_NOT_READY","UPLOAD_PAGE_BLANK","SOGOU_SITE_REJECTED_UPLOAD","SITE_REJECTED_UPLOAD","YANDEX_FIRST_RESULTS_TIMEOUT","AUTO_RECOVERY_EMPTY","CONTEXT_LOST","ACCESS_BLOCKED","UPLOAD_FAILURE"].map(x=>[x,new RegExp(x)]),
  ["UPLOAD_CONTROL_NOT_FOUND",/UPLOAD_CONTROL_NOT_FOUND/],
 ["SEARCH_FRAME_TRANSITION_TIMEOUT",/SEARCH_FRAME_TRANSITION_TIMEOUT/], ["SEARCH_TAB_CLOSED_DURING_NAVIGATION",/SEARCH_TAB_CLOSED_DURING_NAVIGATION/],
 ["PAGE_LOAD_TIMEOUT",/PAGE_LOAD_TIMEOUT|TIMED.OUT|TIMEOUT/],
 ["SITE_UNREACHABLE",/SITE_UNREACHABLE|ERR_NAME_NOT_RESOLVED|NETWORK_ERROR/],
 ["PAGE_COLLECTION_FAILED",/PAGE_COLLECTION_FAILED|COLLECTOR|PARSE_EMPTY|RESULT_PARSE_EMPTY/],
 ["PAGE_NAVIGATION_FAILED",/PAGE_NAVIGATION_FAILED|NAVIGATION_FAILED/],
 ["UPLOAD_FAILED",/UPLOAD_FAILED|UPLOAD_TIMEOUT|UPLOAD_ERROR/],
 ["SELECTED_IMAGE_TOO_LARGE",/SELECTEDIMAGE TOO LARGE|SELECTED_IMAGE_TOO_LARGE/],
 ["SELECTED_IMAGE_PREPARE_FAILED",/SELECTED_IMAGE_PREPARE_FAILED/],
 ["SELECTED_IMAGE_SOURCE_TOO_LARGE",/SELECTED_IMAGE_SOURCE_TOO_LARGE/],
 ["SELECTED_IMAGE_DECODE_TOO_LARGE",/SELECTED_IMAGE_DECODE_TOO_LARGE/],
 ["SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE",/SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE/],
 ["SELECTED_IMAGE_EMPTY",/SELECTED_IMAGE_EMPTY/],
 ["SELECTED_IMAGE_INVALID_FORMAT",/SELECTED_IMAGE_INVALID_FORMAT/],
 ["SELECTED_IMAGE_MIME_MISMATCH",/SELECTED_IMAGE_MIME_MISMATCH/],
 ["SELECTED_IMAGE_DECODE_FAILED",/SELECTED_IMAGE_DECODE_FAILED/],
 ["SELECTED_IMAGE_RESIZE_UNAVAILABLE",/SELECTED_IMAGE_RESIZE_UNAVAILABLE/],
 ["SELECTED_IMAGE_RESIZE_FAILED",/SELECTED_IMAGE_RESIZE_FAILED/],
 ["SELECTED_IMAGE_ENCODING_FAILED",/SELECTED_IMAGE_ENCODING_FAILED/],
 ["SELECTED_IMAGE_FETCH_TIMEOUT",/SELECTED_IMAGE_FETCH_TIMEOUT/],
 ["SELECTED_IMAGE_FETCH_FAILED",/SELECTED_IMAGE_FETCH_FAILED/],
 ["SELECTED_IMAGE_PERMISSION_REQUIRED",/SELECTED_IMAGE_PERMISSION_REQUIRED/],
 ["IMAGE_LOAD_FAILED",/IMAGE_LOAD_FAILED|IMAGE_LOAD|INVALID_ORIGINAL_URL/],
 ["PERMISSION_REQUIRED",/PERMISSION_REQUIRED|PERMISSION_DENIED/],
 ...["UPLOAD_TARGET_CHANGED","UPLOAD_CANCELLED","SEARCH_TASK_CHANGED","TASK_CHANGED","USER_STOPPED"].map(x=>[x,new RegExp("(^|[^A-Z0-9_])"+x+"(?=$|[^A-Z0-9_])")]),
 ["TASK_INTERRUPTED",/INTERRUPTED|CANCELLED/],
 ["RESULT_CONTEXT_CHANGED",/RESULT_CONTEXT_CHANGED/], ["SEARCH_FRAME_TRANSITION_TIMEOUT",/SEARCH_FRAME_TRANSITION_TIMEOUT/], ["SEARCH_TAB_CLOSED_DURING_NAVIGATION",/SEARCH_TAB_CLOSED_DURING_NAVIGATION/]
 ];
 for(const [name,pattern] of patterns)if(pattern.test(str))return name;
 // Only accept self-identifying uppercase error codes; never emit raw prose,
 // paths, URLs, emails, search queries, authentication tokens or hostnames.
 if(str==="OK")return "OK";
 if(/^[A-Z][A-Z0-9_]{2,60}$/.test(str)&&
   /^(?:OK|DEDUP_ALL|UNKNOWN|RESULT_PARSE_EMPTY|INIT_|ERR_|ENGINE_|ORIGINAL_|SITE_|PAGE_|UPLOAD_|IMAGE_|PERMISSION_|TASK_|SEARCH_|RESULT_|NETWORK_|FETCH_|COLLECT_|NO_|INVALID_|TIMEOUT|FAILED|INTERRUPTED)/.test(str))return str;
 return str?"ERROR_MESSAGE_REDACTED":"";
}
function metrics(value){
 const out={};if(!value||typeof value!=="object")return out;
 for(const key of numericKeys)if(Object.prototype.hasOwnProperty.call(value,key))
   out[key]=number(value[key]);
 for(const key of booleanKeys)if(Object.prototype.hasOwnProperty.call(value,key))
   out[key]=value[key]===true;
 // Canonical names preserve the observed Google DOM contract while legacy keys
 // remain available for older consumers and stored diagnostic events.
 if(Object.prototype.hasOwnProperty.call(value,"googleUploadModalCount")) out.googleQdEQIcPopupCount=number(value.googleUploadModalCount);
 if(Object.prototype.hasOwnProperty.call(value,"googleUploadModalTriggerCount")) out.googleTAPGcTriggerCount=number(value.googleUploadModalTriggerCount);
 if(Object.prototype.hasOwnProperty.call(value,"googleUploadModalInputAssociated")) out.googleFileControlAssociated=value.googleUploadModalInputAssociated===true||value.googleUploadModalInputAssociated===1;
 if(Object.prototype.hasOwnProperty.call(value,"excludedUnreadableFrames")) out.unreadableIframeCount=number(value.excludedUnreadableFrames);
 const allowedProbeReasons=new Set([
  "root-unavailable","scope-limit","root-selector-limit","shadow-selector-limit",
  "frame-scan-limit","frame-unreadable","frame-origin-unreadable","frame-cross-origin",
  "frame-query-failed","selector-query-failed","scope-scan-limit","scope-scan-failed"
 ]);
 if(Array.isArray(value.truncationReasons)){
  const reasons=[...new Set(value.truncationReasons.filter(reason=>
   typeof reason==="string"&&allowedProbeReasons.has(reason)))].slice(0,12);
  if(reasons.length)out.truncationReasons=reasons;
 }
 return out;
}
function contextRefs(entry){
 const refs={};for(const key of ["attemptRef","tabRef","groupRef","documentRef","previousDocumentRef"])if(typeof entry[key]==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entry[key]))refs[key]=entry[key];return refs;
}
function normalizeEvent(raw){
 const entry=raw&&typeof raw==="object"?raw:{};
 const stage=/^[A-Z][A-Z0-9_]{1,59}$/.test(String(entry.stage||""))
   ?String(entry.stage):"UNKNOWN_STAGE";
 const rawCode=code(entry.errorCode||entry.diagnosis||entry.error);
 // When a raw error was untrusted prose, retain only a known stage-code
 // classification for root-cause triage, never the prose itself.
 const errorCode=rawCode==="ERROR_MESSAGE_REDACTED"&&
   ["failed","partial","site-unreachable","verification-required"].includes(entry.status)
   &&code(stage)!=="ERROR_MESSAGE_REDACTED"?code(stage):rawCode;
 return {
  ...contextRefs(entry),
  createdAt:number(entry.createdAt,10000000000000),
  taskId:token(entry.taskId,80),
  engineId:token(entry.engineId,80),
  stage,
  status:["pending","searching","success","done","failed","partial",
    "site-unreachable","verification-required","interrupted","cancelled","no-results"].includes(entry.status)
    ?entry.status:"unknown",
  page:number(entry.page,10000),
  count:number(entry.count,100000),
  durationMs:number(entry.durationMs),
  errorCode,
  mismatchFields:mismatchFields(entry.mismatchFields),
  metrics:metrics(entry.metrics),
  browserFamily:["Chrome","Edge"].includes(entry.browserFamily)?entry.browserFamily:"unknown",
  searchStrategy:["adaptive-direct","upload-serial","retry-memory-upload","upload-preparing","upload-direct-lane","upload-focus-lane"].includes(entry.searchStrategy)
    ?entry.searchStrategy:"unknown"
 };
}
function normalizeLog(raw){
 const e=normalizeEvent(raw);
 return {...e,id:token(raw?.id,100),metrics:metrics(raw?.metrics)};
}
function normalizeHealth(raw){
 const output={};
 for(const [id,value] of Object.entries(raw||{}).slice(0,150)){
  const key=token(id,80);if(!key)continue;
  output[key]={
   engineName:token(value?.engineName||key,120),
   attempts:number(value?.attempts),successes:number(value?.successes),
   totalDurationMs:number(value?.totalDurationMs),totalResults:number(value?.totalResults),
   totalFirstResultMs:number(value?.totalFirstResultMs),
   firstResultSamples:number(value?.firstResultSamples)
  };
 }
 return output;
}
function buildReport({events=[],logs=[],health={},taskId="",version="unknown",limit=150}={}){
 const only=token(taskId,80);
 const cap=Math.max(1,Math.min(500,number(limit,500)||150));
 const normalizedEvents=(Array.isArray(events)?events:[]).slice(0,LIMIT_EVENTS).map(normalizeEvent)
   .filter(x=>x.taskId&&x.engineId&&(!only||x.taskId===only));
 const normalizedLogs=(Array.isArray(logs)?logs:[]).slice(0,LIMIT_LOGS).map(normalizeLog)
   .filter(x=>x.taskId&&x.engineId&&(!only||x.taskId===only));
 const groups=new Map();
 for(const row of normalizedEvents.map(x=>({...x,kind:"stage"}))
   .concat(normalizedLogs.map(x=>({...x,kind:"diagnostic"})))){
   const key=row.taskId+"|"+row.engineId;
   if(!groups.has(key))groups.set(key,{taskId:row.taskId,engineId:row.engineId,events:[]});
   groups.get(key).events.push(row);
 }
 const chains=[...groups.values()].map(chain=>{
  const ordered=chain.events.sort((a,b)=>a.createdAt-b.createdAt||Number(a.kind==="diagnostic")-Number(b.kind==="diagnostic")).slice(-cap);
  const failures=ordered.filter(e=>e.status==="failed"||e.status==="partial"||
    e.status==="site-unreachable"||e.status==="verification-required"||e.status==="interrupted");
  const last=ordered[ordered.length-1];
  const nonOutcome=new Set(["GALLERY_FIRST_VISIBLE_READY","COLLECTOR_TAB_BOUND","COLLECTOR_TAB_REMOVED","COLLECTOR_CLOSE_REQUESTED","COLLECTOR_GROUP_OBSERVED","COLLECTOR_GROUP_UNAVAILABLE","COLLECTOR_DOCUMENT_BOUND","COLLECTOR_DOCUMENT_REPLACED","UPLOAD_BASELINE_RECHECK","YANDEX_KZ_ENTRY_OBSERVED","YANDEX_KZ_ROUTE_PENDING"]);
  // Only a RETRY_STARTED boundary creates a new collector attempt. A
  // continuation can legitimately reuse the same attempt, so do not exclude
  // the prior alias for a continuation. Keep every event in the timeline.
  const boundary=ordered.reduce((n,e,i)=>["RETRY_STARTED","CONTINUATION_STARTED","EXISTING_RESULTS_STARTED"].includes(e.stage)?i:n,0);
  const retryBoundary=ordered[boundary]?.stage==="RETRY_STARTED";
  const previousRefs=new Set(retryBoundary?ordered.slice(0,boundary).map(e=>e.attemptRef).filter(Boolean):[]);
  if(ordered[boundary]?.attemptRef)previousRefs.delete(ordered[boundary].attemptRef);
  const current=ordered.slice(boundary).filter(e=>!e.attemptRef||!previousRefs.has(e.attemptRef));
  const lastOutcome=[...current].reverse().find(e=>!nonOutcome.has(e.stage));
  const currentFailures=failures.filter(e=>current.includes(e));
  // A stage event and its terminal diagnostic are two observations of
  // the same failure. Keep both in the timeline; count paired records once.
  // This is an estimate, not a count of independently verified incidents.
  function countDistinct(input){
    const rows=[...input].sort((a,b)=>Number(a.kind==="diagnostic")-Number(b.kind==="diagnostic"));
    const used=new Set();
    let count=0;
    for(let i=0;i<rows.length;i++){
      if(used.has(i))continue;
      count++;
      const a=rows[i];
      if(a.kind==="diagnostic")continue;
      for(let j=0;j<rows.length;j++){
        const b=rows[j];
        if(!used.has(j)&&b.kind==="diagnostic"&&(a.attemptRef||"")===(b.attemptRef||"")&&a.stage===b.stage&&a.errorCode===b.errorCode&&a.status===b.status&&Math.abs(a.createdAt-b.createdAt)<=1000&&Math.abs(a.durationMs-b.durationMs)<=1000){
          used.add(j);break;
        }
      }
    }
    return count;
  }
  const rootFailure=currentFailures.find(e=>!["AUTO_RETRY_SKIPPED","AUTO_READ_RECOVERY_FAILED"].includes(e.stage)&&!["","UNKNOWN","ERROR_MESSAGE_REDACTED","RETRY_FAILED","AUTO_RECOVERY_EMPTY"].includes(e.errorCode))||currentFailures[0];
  const retainedCount=current.reduce((n,e)=>["RESULT_IMAGES_CONFIRMED","CONTINUATION_PAGE","CONTINUATION_FAILED","CONTINUATION_DONE","MERGED","RETRY_REPLACED","RETRY_PARTIAL_SAVED","RETRY_ROLLED_BACK"].includes(e.stage)?Math.max(n,e.count):n,0);
  const finalStatus=lastOutcome?.status==="failed"&&lastOutcome.stage==="CONTINUATION_FAILED"&&retainedCount>0?"partial":lastOutcome?.status||"unknown";
  const bindingOnly=new Set(["COLLECTOR_TAB_BOUND","COLLECTOR_TAB_REMOVED","COLLECTOR_CLOSE_REQUESTED","COLLECTOR_GROUP_OBSERVED","COLLECTOR_GROUP_UNAVAILABLE","COLLECTOR_DOCUMENT_BOUND","COLLECTOR_DOCUMENT_REPLACED"]);
  const attempts=new Map();for(const event of ordered)if(event.attemptRef){
   const row=attempts.get(event.attemptRef)||{attemptRef:event.attemptRef,tabRefs:new Set(),groupRefs:new Set(),documentRefs:new Set(),observedEvents:0,linkedPhaseEvents:0,linkedFailureRecords:0,lastLinkedPhase:"",lastLinkedStatus:""};
   row.observedEvents++;for(const key of ["tab","group","document"])if(event[key+"Ref"])row[key+"Refs"].add(event[key+"Ref"]);
   if(!bindingOnly.has(event.stage)){row.linkedPhaseEvents++;row.lastLinkedPhase=event.stage;row.lastLinkedStatus=event.status;if(failures.includes(event))row.linkedFailureRecords++;}
   attempts.set(event.attemptRef,row);
  }
  return {taskId:chain.taskId,engineId:chain.engineId,
   ...(attempts.size?{observedContexts:[...attempts.values()].map(row=>({...row,tabRefs:[...row.tabRefs],groupRefs:[...row.groupRefs],documentRefs:[...row.documentRefs]})),contextEvidence:[...attempts.values()].some(row=>row.linkedPhaseEvents>0)?"explicit-tab-bound-events":"observed-binding-events-only"}:{}),
   firstAt:ordered[0]?.createdAt||0,lastAt:last?.createdAt||0,
   finalStatus,eventCount:ordered.length,
   latestOperationFailureRecords:currentFailures.length,estimatedDistinctFailureRecords:countDistinct(failures),estimatedLatestDistinctFailureRecords:countDistinct(currentFailures),retainedCount,
   failureCount:failures.length,
   failureStage:rootFailure?.stage||"",
   errorCode:rootFailure?.errorCode||"",
   fingerprint:rootFailure?
    token(chain.engineId+"_"+rootFailure.stage+"_"+rootFailure.errorCode,180):"",
   timeline:ordered
  };
 }).sort((a,b)=>b.lastAt-a.lastAt);
 return {
  schema:"jingsou-bugchain-v1",
  privacy:"allowlist-only-no-urls-images-query-history-or-authentication",
  version:/^\d+(?:\.\d+){1,3}$/.test(String(version))?String(version):"unknown",
  taskFilter:only||"all",
  summary:{tasks:new Set(chains.map(x=>x.taskId)).size,engineChains:chains.length,
   failures:chains.filter(x=>x.failureCount>0).length,
   finalFailures:chains.filter(x=>["failed","site-unreachable","verification-required","interrupted"].includes(x.finalStatus)).length,
   partialChains:chains.filter(x=>x.finalStatus==="partial").length,
   stageEvents:normalizedEvents.length,diagnosticLogs:normalizedLogs.length},
  chains,
  // Per-task exports do not carry all-time cross-task engine counters:
  // global health totals are not evidence for this one search.
  healthScope:only?"omitted-for-task":"all-time-aggregate",
  health:only?{}:normalizeHealth(health)
 };
}
return {LIMIT_EVENTS,LIMIT_LOGS,numericKeys,localMinuteStamp,exportFilename,savedName,matchesSavedName,saveReport,number,token,code,metrics,normalizeEvent,
 normalizeLog,normalizeHealth,buildReport};
});
