/* Shared, versioned upload handoff contract for manual research candidates and the formal executor.
 * The contract describes intent and evidence boundaries; it never upgrades manual candidates to executable rules.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouUploadHandoffContract=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const SCHEMA='jingsou-upload-handoff-v1';
 const MODES=new Set(['MANUAL_ONLY','FORMAL_EXECUTOR']);
 const OPERATIONS=new Set(['OPEN_OFFICIAL_PAGE','UPLOAD_LOCAL_IMAGE']);
 const STATUSES=new Set(['STARTED','USER_ACTION_REQUIRED','PREPARING','ENTRY_FOUND','INPUT_READY','HANDOFF_ATTEMPTED','HANDOFF_UNVERIFIED','FILE_SET','INPUT_REPLACED','INPUT_EMPTY','SITE_ACCEPTED','RESULT_ROUTE','RESULT_IMAGES','FAILED','CANCELLED','OFFICIAL_PAGE_OPENED']);
 const id=(value,max=180)=>typeof value==='string'&&value.length>0&&value.length<=max&&/^[A-Za-z0-9_-]+$/.test(value);
 const https=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')?u.href:null;}catch{return null;}};
 function base({handoffId,engineId,taskId='',mode,operation,status,startedAt=0,requiresUserGesture=true,targetUrl='',evidenceUrl=''}={}){
  if(!id(handoffId,240)||!id(engineId,80)||!MODES.has(mode)||!OPERATIONS.has(operation)||!STATUSES.has(status)||requiresUserGesture!==true||!Number.isSafeInteger(startedAt)||startedAt<0)throw Error('UPLOAD_HANDOFF_CONTRACT_INVALID');
  if(taskId!==''&&!id(taskId,180))throw Error('UPLOAD_HANDOFF_TASK_ID_INVALID');
  if(mode==='MANUAL_ONLY'){
   if(operation!=='OPEN_OFFICIAL_PAGE'||status!=='USER_ACTION_REQUIRED'&&!['OFFICIAL_PAGE_OPENED'].includes(status)||!https(targetUrl)||!https(evidenceUrl))throw Error('MANUAL_HANDOFF_CONTRACT_INVALID');
  }else if(operation!=='UPLOAD_LOCAL_IMAGE'||targetUrl||evidenceUrl)throw Error('FORMAL_UPLOAD_HANDOFF_CONTRACT_INVALID');
  const manual=mode==='MANUAL_ONLY';
  return Object.freeze({schema:SCHEMA,handoffId,engineId,...(taskId?{taskId}:{}),mode,operation,status,startedAt,requiresUserGesture,
   automatedUpload:!manual,automatedSubmit:false,automatedCollection:false,...(manual?{targetUrl,evidenceUrl}:{})});
 }
 function manual({candidateId,engineId,engineName='',category='',targetUrl,evidenceUrl,startedAt=Date.now()}={}){
  if(!id(candidateId,80))throw Error('MANUAL_HANDOFF_CANDIDATE_ID_INVALID');
  const contract=base({handoffId:'manual_'+candidateId,engineId,mode:'MANUAL_ONLY',operation:'OPEN_OFFICIAL_PAGE',status:'USER_ACTION_REQUIRED',startedAt,targetUrl,evidenceUrl});
  return Object.freeze({...contract,engineName:String(engineName).slice(0,160),category:String(category).slice(0,40)});
 }
 function formal({engineId,taskId='',startedAt=Date.now(),status='PREPARING'}={}){
  if(!Number.isSafeInteger(startedAt)||startedAt<0)throw Error('FORMAL_UPLOAD_START_TIME_INVALID');
  const task=id(taskId,180)?taskId:'';
  const suffix=task||String(startedAt);
  return base({handoffId:'formal_'+engineId+'_'+suffix,engineId,taskId:task,mode:'FORMAL_EXECUTOR',operation:'UPLOAD_LOCAL_IMAGE',status,startedAt});
 }
 function validate(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==SCHEMA)return false;
  const flags=value.automatedSubmit===false&&value.automatedCollection===false&&value.requiresUserGesture===true;
  if(value.mode==='MANUAL_ONLY'&&value.operation==='OPEN_OFFICIAL_PAGE'&&value.status==='OFFICIAL_PAGE_OPENED'&&!value.targetUrl&&!value.evidenceUrl){
   return id(value.handoffId,240)&&id(value.engineId,80)&&value.automatedUpload===false&&flags&&Number.isSafeInteger(value.startedAt)&&value.startedAt>=0;
  }
  try{
   const check=base(value);
   return check.schema===value.schema&&check.handoffId===value.handoffId&&check.engineId===value.engineId&&check.mode===value.mode&&check.operation===value.operation&&
    value.automatedUpload===(value.mode==='FORMAL_EXECUTOR')&&flags;
  }catch{return false;}
 }
 function receipt(contract,evidence={}){
  if(!validate(contract))throw Error('UPLOAD_HANDOFF_CONTRACT_INVALID');
  const status=STATUSES.has(evidence.phase)?evidence.phase:STATUSES.has(evidence.status)?evidence.status:contract.status;
  const count=Number(evidence.images);
  return Object.freeze({schema:SCHEMA,handoffId:contract.handoffId,engineId:contract.engineId,...(contract.taskId?{taskId:contract.taskId}:{}),mode:contract.mode,operation:contract.operation,status,startedAt:contract.startedAt,
   requiresUserGesture:true,automatedUpload:contract.automatedUpload,automatedSubmit:false,automatedCollection:false,
   handoffAttempted:evidence.handoffAttempted===true,fileInputAccepted:evidence.fileInputAccepted===true,siteAccepted:evidence.siteAccepted===true,
   siteResultRoute:evidence.siteResultRoute===true,resultImages:Number.isSafeInteger(count)&&count>0?Math.min(100000,count):0,
   errorCode:typeof evidence.errorCode==='string'?evidence.errorCode.slice(0,80):''});
 }
 return Object.freeze({SCHEMA,manual,formal,validate,receipt});
});
