/* RC3.2/3.3: upload evidence and bounded retry decision engine.
 * No user content, URL, file name, base64 image, cookie or query is stored.
 * "file-set" never means the website accepted the upload.
 */
(function(root,factory){
 const Contract=typeof module==='object'&&module.exports?require('../visual-v4/upload-handoff-contract.js'):root.JingSouUploadHandoffContract;
 const api=factory(Contract);
 if(root)root.JingSouUploadConfirmation=api;
 if(typeof module==="object"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(Contract){
"use strict";
const EVENTS=new Set([
 "ENTRY_FOUND","INPUT_READY","HANDOFF_ATTEMPTED","HANDOFF_UNVERIFIED","FILE_SET","INPUT_REPLACED","INPUT_EMPTY",
 "SITE_ACCEPTED","RESULT_ROUTE","RESULT_IMAGES","FAILED","CANCELLED"
]);
const ERRORS=new Set([
 "UPLOAD_CONTROL_NOT_FOUND","UPLOAD_CONTROL_AMBIGUOUS","UPLOAD_SOURCE_DECODE_FAILED","UPLOAD_SOURCE_INVALID","UPLOAD_SCRIPT_INJECTION_FAILED","UPLOAD_RUNTIME_EXCEPTION","UPLOAD_TARGET_HOST_MISMATCH","UPLOAD_BASELINE_READ_FAILED","UPLOAD_PAGE_BLANK","UPLOAD_INPUT_EMPTY","YANDEX_UPLOAD_NOT_CONFIRMED",
 "PINTEREST_SITE_RESULT_ERROR","PINTEREST_NAVIGATION_TIMEOUT","PINTEREST_LENS_RESULT_TIMEOUT","PINTEREST_UPLOAD_IN_PROGRESS","PINTEREST_PANEL_INPUT_TIMEOUT","UPLOAD_PANEL_INPUT_TIMEOUT","UPLOAD_ENTRY_CLICK_UNVERIFIED","UPLOAD_IN_PROGRESS","PINTEREST_ENTRY_CLICK_UNVERIFIED","YANDEX_RESULT_MEDIA_TIMEOUT","RESULT_ROUTE_OR_MEDIA_TIMEOUT","RETRY_FAILED","LOGIN_REQUIRED","PERMISSION_REQUIRED",
 "SITE_REQUIRES_VERIFICATION","RESULT_ROUTE_UNCONFIRMED","RESULT_PARSE_EMPTY",
 "PAGE_COLLECTION_FAILED","PAGE_LOAD_TIMEOUT","YANDEX_FIRST_RESULTS_TIMEOUT","SEARCH_TAB_REMOVED","SEARCH_TAB_CLOSED_DURING_NAVIGATION","SEARCH_FRAME_TRANSITION_TIMEOUT","RESULT_CONTEXT_CHANGED","PAGE_URL_UNAVAILABLE","PAGE_URL_INVALID","PAGE_NAVIGATION_FAILED","DYNAMIC_ADVANCE_FAILED","NOT_SEARCH_RESULT_PAGE","USER_STOPPED",
 "TASK_CHANGED","UPLOAD_FAILED","UPLOAD_CANCELLED","UPLOAD_TARGET_CHANGED","YANDEX_TR_LANDING_STUCK","YANDEX_TR_REUPLOAD_FAILED","UPLOAD_HANDOFF_UNVERIFIED","SITE_REJECTED_UPLOAD","UNKNOWN"
]);
function classify(input){
 const str=String(input?.code==="PRE_HANDOFF_CONTROL_NOT_FOUND"?"UPLOAD_CONTROL_NOT_FOUND":input?.code||input?.message||input||"").slice(0,2000).replace(/https?:\/\/[^\s"'<>]+/gi," ").replace(/data:image\/[^\s"'<>]+/gi," ").toUpperCase();
 for(const code of [...ERRORS].sort((a,b)=>b.length-a.length))if(new RegExp("(^|[^A-Z0-9_])"+code+"(?=$|[^A-Z0-9_])").test(str))return code;
 if(/CAPTCHA|RECAPTCHA|VERIFY.YOU.ARE.HUMAN/.test(str))return "SITE_REQUIRES_VERIFICATION";
 if(/LOGIN|SIGN.IN|LOG.IN/.test(str))return "LOGIN_REQUIRED";
 return "UNKNOWN";
}
function make({engineId="",taskId="",startedAt=Date.now(),clock=()=>Date.now()}={}){
 if(!Contract?.formal||!Contract?.receipt)throw Error('UPLOAD_HANDOFF_CONTRACT_UNAVAILABLE');
 const id=typeof engineId==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(engineId)
  ?engineId:"other";
 let phase="STARTED",evidence="",lastAt=startedAt;
 const steps=[],seen=new Set();
 let uploaded=false,attempted=false,accepted=false,route=false,results=0,failed=false;
 const stage=(kind,{count=0,code="",siteAcknowledged=false}={})=>{
   if(!EVENTS.has(kind))throw new TypeError("UNKNOWN_UPLOAD_TRANSITION");
   if(phase==="RESULT_IMAGES"&&kind!=="RESULT_IMAGES")return snapshot();
   if(phase==="FAILED"||phase==="CANCELLED")return snapshot();
   if(kind==="HANDOFF_ATTEMPTED"&&attempted)throw Error("DUPLICATE_UPLOAD_HANDOFF");
   if(kind==="HANDOFF_ATTEMPTED"&&phase!=="INPUT_READY")throw Error("UPLOAD_CONTROL_NOT_READY");
   if(kind==="RESULT_IMAGES"&&(!route||!Number.isFinite(count)||count<=0))
     throw new Error("RESULT_EVIDENCE_INSUFFICIENT");
   if(kind==="SITE_ACCEPTED"&&(!attempted||siteAcknowledged!==true))
     throw new Error("UPLOAD_ACCEPTANCE_NOT_CONFIRMED");
   const t=clock();
   if(!seen.has(kind)){
     steps.push({stage:kind,elapsedMs:Math.max(0,Math.round(t-startedAt))});
     seen.add(kind);
   }
   lastAt=t;phase=kind;
   if(["HANDOFF_ATTEMPTED","HANDOFF_UNVERIFIED","FILE_SET","INPUT_REPLACED","INPUT_EMPTY"].includes(kind))attempted=true;
   if(kind==="FILE_SET")uploaded=true;
   if(kind==="SITE_ACCEPTED")accepted=true;
   if(kind==="INPUT_REPLACED"||kind==="INPUT_EMPTY"||kind==="HANDOFF_UNVERIFIED")uploaded=false;
   if(kind==="RESULT_ROUTE")route=true;
   if(kind==="RESULT_IMAGES"){results+=Math.max(0,Math.floor(Number(count)));route=true;}
   if(kind==="FAILED"||kind==="CANCELLED"){failed=true;evidence=classify(code);}
   return snapshot();
 };
 const snapshot=()=>{
   const formal=Contract.formal({engineId:id,taskId,startedAt,status:phase});
   const handoffContract=Contract.receipt(formal,{phase,handoffAttempted:attempted,fileInputAccepted:uploaded,siteAccepted:accepted,siteResultRoute:route,images:results,errorCode:failed?evidence:""});
   return {
    engineId:id,phase,fileInputAccepted:uploaded,handoffAttempted:attempted,siteAccepted:accepted,
    siteResultRoute:route,images:results,
    confirmed:route&&results>0&&!failed,
    failed,errorCode:failed?evidence:"",
    elapsedMs:Math.max(0,Math.round(clock()-startedAt)),
    steps:steps.map(x=>({...x})),handoffContract
   };
 };
 const expired=({current=clock(),handoffStatus=""}={})=>{
   if(route||results>0)return "";
   const elapsed=Math.max(0,current-startedAt);
   if(handoffStatus==="input-empty-unverified"&&elapsed>=12000)
     return "YANDEX_UPLOAD_NOT_CONFIRMED";
   if((phase==="STARTED"||phase==="ENTRY_FOUND")&&elapsed>=11000)
     return "UPLOAD_CONTROL_NOT_FOUND";
   if(phase==="INPUT_READY"&&elapsed>=18000)
     return "UPLOAD_INPUT_EMPTY";
   return "";
 };
 return {mark:stage,snapshot,expired};
}
function retry({errorCode="",phase="",hasResults=false,attempt=0,taskCurrent=true}={}){
 const code=classify(errorCode);
 if(!taskCurrent||hasResults||attempt>=1)return {allowed:false,mode:"none",code,
   reason:!taskCurrent?"TASK_CHANGED":hasResults?"PRESERVE_RESULTS":"RETRY_LIMIT"};
 if(["LOGIN_REQUIRED","PERMISSION_REQUIRED","SITE_REQUIRES_VERIFICATION",
   "PINTEREST_SITE_RESULT_ERROR","UPLOAD_INPUT_EMPTY","UPLOAD_CONTROL_NOT_FOUND",
   "YANDEX_UPLOAD_NOT_CONFIRMED","UPLOAD_FAILED","TASK_CHANGED","UPLOAD_CANCELLED","UPLOAD_TARGET_CHANGED","YANDEX_TR_LANDING_STUCK","YANDEX_TR_REUPLOAD_FAILED"].includes(code))
   return {allowed:false,mode:"none",code,reason:"REQUIRES_USER_OR_CHANGED_SITE"};
 // Once a file was applied or the route changed, repeating the POST/upload
 // is unsafe. Only a read-only probe of the existing task tab is permitted.
 if(["FILE_SET","INPUT_REPLACED","SITE_ACCEPTED","RESULT_ROUTE","RESULT_IMAGES"].includes(phase)||
    ["RESULT_PARSE_EMPTY","RESULT_ROUTE_UNCONFIRMED","PAGE_COLLECTION_FAILED",
    "PAGE_LOAD_TIMEOUT","YANDEX_FIRST_RESULTS_TIMEOUT"].includes(code))
   return {allowed:true,mode:"read-only",code,reason:"RETRY_EXISTING_RESULT_TAB"};
 return {allowed:false,mode:"none",code,reason:"UNVERIFIED_UPLOAD"};
}
// This is a separate policy from result-reading retry. Only a positively
// identified failure BEFORE the file handoff is eligible for re-submission.
function preHandoffRetry({engine,localUpload=false,errorCode="",attempt=0,taskCurrent=false,sameEntry=false,blocked=true}={}){
 return engine?.category==="reverse"&&localUpload===true&&
  errorCode==="PRE_HANDOFF_CONTROL_NOT_FOUND"&&attempt===0&&
  taskCurrent===true&&sameEntry===true&&blocked===false;
}
function noHandoffEvidence(evidence){
 return evidence?.phase==="FAILED"&&evidence.errorCode==="UPLOAD_CONTROL_NOT_FOUND"&&
  Array.isArray(evidence.steps)&&evidence.steps.some(step=>step.stage==="FAILED")&&
  evidence.steps.every(step=>/^pinterest-lens(?:-|$)|^(?:yandex-kz|lenso|3d66-image)$/.test(evidence.engineId||"")?step.stage==="FAILED":["ENTRY_FOUND","FAILED"].includes(step.stage))&&
  evidence.handoffAttempted!==true&&evidence.fileInputAccepted===false&&evidence.siteResultRoute===false;
}
async function runPreHandoffRetry(action,{engine,localUpload,inspect,onRetry=async()=>{}}={}){
 try{return await action();}
 catch(error){
  if(error?.evidence?.handoffAttempted===true||error?.code!=="PRE_HANDOFF_CONTROL_NOT_FOUND"||engine?.category!=="reverse"||localUpload!==true)throw error;
  const eligible=context=>preHandoffRetry({...context,engine,localUpload,errorCode:error.code,attempt:0});
  if(!eligible(await inspect()))throw error;
  await onRetry();
  // Recheck after logging/backoff; never trust a stale tab or task.
  if(!eligible(await inspect()))throw error;
  return await action();
 }
}
return {make,classify,retry,preHandoffRetry,noHandoffEvidence,runPreHandoffRetry,referenceMetadata:()=>({events:[...EVENTS],errors:[...ERRORS]})};
});
