/* M01.2: local, bounded health evidence. No network or scheduling decisions.
 * Count terminal search attempts, not page/trace events or retained old images.
 * Legacy diagnostics are not silently relabeled as new evidence. */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouEngineHealth=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const VERSION="m01-health-v1", WINDOW_MS=14*86400000, MAX_LOGS=500, MAX_PER_ENGINE=20;
 const GROUPS=Object.freeze({
  cancelled:["TASK_CHANGED","SEARCH_TASK_CHANGED","TASK_INTERRUPTED","UPLOAD_CANCELLED","UPLOAD_TARGET_CHANGED","USER_STOPPED","RESULT_CONTEXT_CHANGED","SEARCH_TAB_REMOVED","SEARCH_TAB_CLOSED"],
  blocked:["SITE_REQUIRES_VERIFICATION","LOGIN_REQUIRED","PERMISSION_REQUIRED","LIANTY_DESKTOP_APP_REQUIRED","ACCESS_DENIED","ACCESS_BLOCKED"],
  navigation:["PINTEREST_NAVIGATION_TIMEOUT","KEYWORD_QUERY_NOT_SUBMITTED","KEYWORD_QUERY_ROUTE_NOT_READY","KEYWORD_RETRY_NAVIGATION_TIMEOUT","PAGE_LOAD_TIMEOUT","PAGE_NAVIGATION_FAILED","SITE_UNREACHABLE","NETWORK_ERROR","RATE_LIMITED"],
  upload:["PRE_HANDOFF_CONTROL_NOT_FOUND","UPLOAD_CONTROL_NOT_FOUND","UPLOAD_INPUT_EMPTY","UPLOAD_NOT_CONFIRMED","UPLOAD_HANDOFF_UNVERIFIED","YANDEX_UPLOAD_NOT_CONFIRMED","YANDEX_TR_VISUAL_ENTRY_NOT_READY","VISUAL_ENTRY_NOT_FOUND","UPLOAD_FAILED"],
  result:["PINTEREST_LENS_RESULT_TIMEOUT","PINTEREST_SITE_RESULT_ERROR","YANDEX_FIRST_RESULTS_TIMEOUT","YANDEX_TR_LANDING_STUCK","YANDEX_TR_REUPLOAD_FAILED","YANDEX_AUTO_RECOVERY_EMPTY","RESULT_ROUTE_UNCONFIRMED","SITE_REJECTED_UPLOAD","AUTO_RECOVERY_EMPTY"],
  collection:["RESULT_PARSE_EMPTY","PAGE_COLLECTION_FAILED","RETRY_NO_NEW_RESULTS_OLD_ENGINE_PRESERVED","DYNAMIC_ADVANCE_FAILED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID"]
 });
 const codeGroup=new Map(Object.entries(GROUPS).flatMap(([group,codes])=>codes.map(code=>[code,group])));
 const codes=[...codeGroup.keys()].sort((a,b)=>b.length-a.length);
 const outcomes=["success","partial","empty","failed","blocked","cancelled"];
 const finite=(v,max=600000)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?Math.min(max,Math.round(v)):0;
 const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(id);
 function failureCode(entry){
  // Known codes in the actual error outrank generic legacy fallback labels.
  // Do not export arbitrary error prose, and do not mistake URLs for codes.
  for(const raw of [entry?.error,entry?.diagnosis,entry?.errorCode]){
   const text=String(raw?.message||raw||"").slice(0,2000)
    .replace(/https?:\/\/[^\s"'<>]+/gi," ").replace(/data:image\/[^\s"'<>]+/gi," ").toUpperCase();
   const explicit=codes.find(code=>new RegExp("(^|[^A-Z0-9_])"+code+"(?=$|[^A-Z0-9_])").test(text));
   if(explicit)return explicit;
   if(/CAPTCHA|RECAPTCHA|VERIFY YOU ARE HUMAN|HUMAN VERIFICATION|人机验证|验证码/.test(text))return "SITE_REQUIRES_VERIFICATION";
   if(/LOGIN REQUIRED|SIGN IN REQUIRED|请先登录|请登录后/.test(text))return "LOGIN_REQUIRED";
   if(/ERR_NAME_NOT_RESOLVED|ERR_CONNECTION_|ERR_INTERNET_DISCONNECTED|NET::ERR_|NETWORK ERROR/.test(text))return "SITE_UNREACHABLE";
   if(/(?:HTTP|STATUS)\s*(?:429|503)\b|RATE.LIMIT/.test(text))return "RATE_LIMITED";
  }
  return "UNKNOWN";
 }
 function observation(entry){
  const status=entry?.status, count=finite(entry?.count,100000);
  const code=failureCode(entry);
  let failure=codeGroup.get(code)||"unknown", outcome;
  if(status==="success"&&count>0&&code==="UNKNOWN")outcome="success";
  else if(status==="partial"&&count>0)outcome="partial";
  else if(failure==="cancelled"||["cancelled","interrupted"].includes(status)){outcome="cancelled";failure="cancelled";}
  else if(failure==="blocked"||status==="verification-required"){outcome="blocked";failure="blocked";}
  else if(status==="no-results"||status==="success"&&count===0){
   outcome="empty";failure="none";
  }else if(["failed","partial","site-unreachable","success"].includes(status)){outcome="failed";if(status==="site-unreachable"&&failure==="unknown")failure="navigation";}
  else return null;
  const first=finite(entry?.metrics?.firstResultMs),pageLoad=finite(entry?.metrics?.pageLoadMs);
  return {version:VERSION,outcome,failure:outcome==="success"||outcome==="empty"?"none":failure,
    code:outcome==="success"||outcome==="empty"?"":code,
    count:outcome==="success"||outcome==="partial"?count:0,
    durationMs:finite(entry?.durationMs),pageLoadMs:pageLoad,
    firstResultMs:(outcome==="success"||outcome==="partial")&&finite(entry?.metrics?.firstBatchAdded,100000)>0?first:0};
 }
 function summarize(logs,{now=Date.now()}={}){
  const grouped=new Map(),seen=new Set();
  const rows=(Array.isArray(logs)?logs:[])
   .filter(row=>validId(row?.engineId)&&Number.isFinite(row.createdAt)&&row.createdAt>=now-WINDOW_MS&&row.createdAt<=now&&validId(row.id)&&row.healthObservation?.version===VERSION&&outcomes.includes(row.healthObservation.outcome))
   .sort((a,b)=>b.createdAt-a.createdAt);
  for(const row of rows){
   const e=row.healthObservation;
   if(e?.version!==VERSION||!outcomes.includes(e.outcome)||!validId(row.id))continue;
   if(seen.has(row.id))continue;
   seen.add(row.id);
   if(seen.size>MAX_LOGS)break;
   const group=grouped.get(row.engineId)||[];
   if(group.length>=MAX_PER_ENGINE)continue;
   group.push(e);grouped.set(row.engineId,group);
  }
  return [...grouped].map(([engineId,items])=>{
   const counts=Object.fromEntries(outcomes.map(k=>[k,0])),failures={};
   let firstTotal=0,firstSamples=0,pageLoadTotal=0,pageLoadSamples=0,totalDuration=0,totalResults=0;
   for(const item of items){
    counts[item.outcome]++;
    const f=Object.hasOwn(GROUPS,item.failure)?item.failure:item.failure==="none"?"none":"unknown";
    if(f!=="none")failures[f]=(failures[f]||0)+1;
    totalDuration+=finite(item.durationMs);
    totalResults+=finite(item.count,100000);
    const pageLoad=finite(item.pageLoadMs);if(pageLoad>0){pageLoadTotal+=pageLoad;pageLoadSamples++;}
    const first=finite(item.firstResultMs);
    if(first>0&&["success","partial"].includes(item.outcome)){firstTotal+=first;firstSamples++;}
   }
   const attempts=items.length;
   return {engineId,attempts,counts,failures,fullHitRate:counts.success/attempts,
    avgDurationMs:Math.round(totalDuration/attempts),pageLoadSamples,
    avgPageLoadMs:pageLoadSamples?Math.round(pageLoadTotal/pageLoadSamples):null,firstSamples,
    avgFirstResultMs:firstSamples?Math.round(firstTotal/firstSamples):null,
    avgResults:Math.round((totalResults/attempts)*100)/100,
    state:attempts<5?"insufficient":counts.blocked>=2?"blocked-observed":counts.failed>=2?"degraded-observed":counts.success===attempts?"healthy-observed":"mixed-observed"};
  }).sort((a,b)=>b.attempts-a.attempts||a.engineId.localeCompare(b.engineId));
 }
 return {VERSION,WINDOW_MS,MAX_PER_ENGINE,failureCode,observation,summarize};
});
