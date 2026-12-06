/* One safe, versioned handoff contract shared by research UI, manager UI and MV3 worker. */
(function(root){
'use strict';
const ALLOWED_SENDER_PATHS=new Set(['/options.html','/visual-v4/index.html','/research/v4-visual-lab/index.html']);
const LIMIT_KEYS=new Set(['maxBytes','maxBytesExclusive','minWidth','minHeight','maxWidth','maxHeight','minWidthExclusive','minHeightExclusive','maxWidthExclusive','maxHeightExclusive','formats']);
function httpsUrl(value,label){
 let u;try{u=new URL(value);}catch{throw Error(label+' 地址无效');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.includes(':'))throw Error(label+' 仅允许已登记的 HTTPS 地址');
 return u.href;
}
function normalizeLimits(raw){
 if(raw===undefined||raw===null)return Object.freeze({});
 if(typeof raw!=='object'||Array.isArray(raw))throw Error('人工交接上传限制结构无效');
 const out={};
 for(const [key,value] of Object.entries(raw)){
  if(!LIMIT_KEYS.has(key))throw Error('人工交接包含未知限制字段：'+key);
  if(key==='formats'){
   if(!Array.isArray(value)||value.length<1||value.length>12||Array.from(value).some(x=>typeof x!=='string'||!/^[a-z0-9]{2,10}$/.test(x))||new Set(value).size!==value.length)throw Error('人工交接文件格式限制无效');
   out.formats=Object.freeze(value.slice());
  }else if(key==='maxBytes'&&value===null){
   out.maxBytes=null;
  }else if(!Number.isSafeInteger(value)||value<=0){
   throw Error('人工交接数值限制无效：'+key);
  }else{
   out[key]=value;
  }
 }
 return Object.freeze(out);
}
function create(registry,expansion,id){
 if(typeof id!=='string'||id.length>80)throw Error('人工交接候选 ID 无效');
 const pending=registry?.pendingCandidates;
 if(!Array.isArray(pending))throw Error('统一注册表候选目录不可用');
 const matches=pending.filter(x=>x?.id===id);
 const row=registry?.get?.(id);
 if(!row||matches.length!==1||matches[0]!==row||row.registryClass!=='candidate'||row.registryStatus!=='pending-review'||row.mode!=='manual'||row.executable!==false||row.enabled!==false)throw Error('该候选不是允许人工交接的待核验记录');
 const spec=expansion?.handoff?.(pending,id);
 if(!spec||spec.status!=='MANUAL_ONLY'||spec.id!==id)throw Error('缺少匹配的人工交接协议');
 const targetUrl=httpsUrl(spec.home,'官网'),evidenceUrl=httpsUrl(spec.source,'证据');
 if(targetUrl!==httpsUrl(row.home,'候选官网')||evidenceUrl!==httpsUrl(row.source,'候选证据'))throw Error('人工交接来源与注册表记录不一致');
 if(typeof spec.instruction!=='string'||!spec.instruction.trim()||spec.instruction.length>1200)throw Error('人工交接说明无效');
 let rawLimits=spec.limits;
 if(spec.maxBytes!==undefined){
  if(spec.maxBytes!==null&&(!Number.isSafeInteger(spec.maxBytes)||spec.maxBytes<=0))throw Error('人工交接文件大小限制无效');
  if(rawLimits&&Object.hasOwn(rawLimits,'maxBytes')&&rawLimits.maxBytes!==spec.maxBytes)throw Error('人工交接文件大小限制不一致');
  if(!rawLimits||!Object.hasOwn(rawLimits,'maxBytes'))rawLimits={...(rawLimits||{}),maxBytes:spec.maxBytes};
 }
 const limits=normalizeLimits(rawLimits);
 return Object.freeze({schema:'jingsou-manual-handoff-2',handoffType:'manual-candidate',engineId:row.id,engineName:row.name,category:row.category,action:'OPEN_OFFICIAL_PAGE',status:'USER_ACTION_REQUIRED',targetUrl,evidenceUrl,instruction:spec.instruction,limits,executionMode:'MANUAL_ONLY',formalExecutorEligible:false,automatedUpload:false,automatedSubmit:false,automatedCollection:false,requiresUserGesture:true});
}
function readReceipt(response,expectedId){
 const h=response?.handoff;
 if(response?.ok!==true||response.status!=='OFFICIAL_PAGE_OPENED'||!Number.isSafeInteger(response.tabId)||response.tabId<0||typeof response.auditSaved!=='boolean'||response.automatedUpload!==false||response.automatedSubmit!==false||response.automatedCollection!==false)throw Error('人工交接回执无效');
 if(response.learningOpened!==undefined&&typeof response.learningOpened!=='boolean')throw Error('学习器交接回执无效');
 if(response.learningOpened===true&&(!Number.isSafeInteger(response.learnerTabId)||response.learnerTabId<0))throw Error('学习器标签身份无效');
 if(response.learningOpened===false&&response.learnerTabId!==undefined&&response.learnerTabId!==null)throw Error('学习器标签状态不一致');
 if(!h||h.schema!=='jingsou-manual-handoff-2'||h.handoffType!=='manual-candidate'||h.action!=='OPEN_OFFICIAL_PAGE'||h.status!=='USER_ACTION_REQUIRED'||h.executionMode!=='MANUAL_ONLY'||h.formalExecutorEligible!==false||h.automatedUpload!==false||h.automatedSubmit!==false||h.automatedCollection!==false||h.requiresUserGesture!==true)throw Error('人工交接回执的执行边界无效');
 if(typeof h.engineId!=='string'||response.engineId!==h.engineId||(expectedId!==undefined&&h.engineId!==expectedId))throw Error('人工交接回执候选身份不匹配');
 if(httpsUrl(h.targetUrl,'官网')!==h.targetUrl||httpsUrl(h.evidenceUrl,'证据')!==h.evidenceUrl)throw Error('人工交接回执来源地址无效');
 if(typeof h.instruction!=='string'||!h.instruction.trim()||h.instruction.length>1200)throw Error('人工交接回执说明无效');
 return Object.freeze({...h,limits:normalizeLimits(h.limits)});
}
function formatLimits(limits){
 const x=normalizeLimits(limits),parts=[];
 const mb=n=>Number.isInteger(n/1000000)?String(n/1000000)+' MB':String(Number((n/1000000).toFixed(2)))+' MB';
 if(Number.isSafeInteger(x.maxBytes))parts.push('文件大小 ≤ '+mb(x.maxBytes));
 if(Number.isSafeInteger(x.maxBytesExclusive))parts.push('文件大小 < '+mb(x.maxBytesExclusive));
 if(Number.isSafeInteger(x.minWidth))parts.push('宽度 ≥ '+x.minWidth+' px');
 if(Number.isSafeInteger(x.minHeight))parts.push('高度 ≥ '+x.minHeight+' px');
 if(Number.isSafeInteger(x.maxWidth))parts.push('宽度 ≤ '+x.maxWidth+' px');
 if(Number.isSafeInteger(x.maxHeight))parts.push('高度 ≤ '+x.maxHeight+' px');
 if(Number.isSafeInteger(x.minWidthExclusive))parts.push('宽度 > '+x.minWidthExclusive+' px');
 if(Number.isSafeInteger(x.minHeightExclusive))parts.push('高度 > '+x.minHeightExclusive+' px');
 if(Number.isSafeInteger(x.maxWidthExclusive))parts.push('宽度 < '+x.maxWidthExclusive+' px');
 if(Number.isSafeInteger(x.maxHeightExclusive))parts.push('高度 < '+x.maxHeightExclusive+' px');
 if(Array.isArray(x.formats))parts.push('格式：'+x.formats.map(v=>v.toUpperCase()).join(' / '));
 return parts.length?parts.join('；'):'官方资料未给出可核验的数值上传限制；以官网当前提示为准。';
}
function senderAllowed(sender,extensionId,extensionBaseUrl){
 if(!sender||sender.id!==extensionId||typeof sender.url!=='string')return false;
 try{const base=new URL(extensionBaseUrl),url=new URL(sender.url);return base.protocol==='chrome-extension:'&&base.hostname===extensionId&&url.protocol===base.protocol&&url.host===base.host&&!url.username&&!url.password&&ALLOWED_SENDER_PATHS.has(url.pathname);}catch{return false;}
}

/* Shared historical v1 evidence projection. This is a receipt, not an execution
 * grant. Keep current manual-v2 admission and formal state machine independent. */
function uploadHandoffReceipt({mode,engineId,handoffId,taskId='',startedAt,evidence,handoff}={}){
 const safeId=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&/^[A-Za-z0-9_-]+$/.test(x);
 if(!safeId(engineId,80)||!safeId(handoffId,240)||!Number.isSafeInteger(startedAt)||startedAt<0||taskId!==''&&!safeId(taskId,180))return null;
 const manual=mode==='MANUAL_ONLY';
 if(manual){
  if(taskId||handoff?.schema!=='jingsou-manual-handoff-2'||handoff.engineId!==engineId||handoff.handoffType!=='manual-candidate'||handoff.executionMode!=='MANUAL_ONLY'||handoff.action!=='OPEN_OFFICIAL_PAGE'||handoff.status!=='USER_ACTION_REQUIRED'||handoff.formalExecutorEligible!==false||handoff.requiresUserGesture!==true||['automatedUpload','automatedSubmit','automatedCollection'].some(k=>handoff[k]!==false)||evidence?.status!=='OFFICIAL_PAGE_OPENED'||!Number.isSafeInteger(evidence.tabId)||evidence.tabId<0)return null;
 }else{
  const phases=['STARTED','ENTRY_FOUND','INPUT_READY','HANDOFF_ATTEMPTED','HANDOFF_UNVERIFIED','FILE_SET','INPUT_REPLACED','INPUT_EMPTY','SITE_ACCEPTED','RESULT_ROUTE','RESULT_IMAGES','FAILED','CANCELLED'];
  if(mode!=='FORMAL_EXECUTOR'||evidence?.engineId!==engineId||!phases.includes(evidence.phase)||['handoffAttempted','fileInputAccepted','siteAccepted','siteResultRoute','failed'].some(k=>typeof evidence[k]!=='boolean')||!Number.isSafeInteger(evidence.images)||evidence.images<0||evidence.images>100000)return null;
  if((evidence.fileInputAccepted||evidence.siteAccepted)&&!evidence.handoffAttempted||evidence.images>0&&!evidence.siteResultRoute||evidence.phase==='FILE_SET'&&!evidence.fileInputAccepted||evidence.phase==='SITE_ACCEPTED'&&!evidence.siteAccepted||evidence.phase==='RESULT_ROUTE'&&!evidence.siteResultRoute||evidence.phase==='RESULT_IMAGES'&&(!evidence.siteResultRoute||!evidence.images)||evidence.failed!==['FAILED','CANCELLED'].includes(evidence.phase))return null;
  if(typeof evidence.errorCode!=='string'||evidence.failed&&!/^[A-Z0-9_]{1,80}$/.test(evidence.errorCode)||!evidence.failed&&evidence.errorCode!=='')return null;
 }
 return Object.freeze({schema:'jingsou-upload-handoff-v1',handoffId,engineId,...(taskId?{taskId}:{}),mode,operation:manual?'OPEN_OFFICIAL_PAGE':'UPLOAD_LOCAL_IMAGE',status:manual?'OFFICIAL_PAGE_OPENED':evidence.phase,startedAt,requiresUserGesture:true,automatedUpload:!manual,automatedSubmit:false,automatedCollection:false,handoffAttempted:!manual&&evidence.handoffAttempted,fileInputAccepted:!manual&&evidence.fileInputAccepted,siteAccepted:!manual&&evidence.siteAccepted,siteResultRoute:!manual&&evidence.siteResultRoute,resultImages:manual?0:evidence.images,errorCode:manual?'':evidence.errorCode});
}


function continueFormalReceipt(receipt,{taskId,engineId,handoffStatus,writeAttemptEvidence,routeObserved=false,resultImages=0}={}){
 if(!receipt||receipt.schema!=='jingsou-upload-handoff-v1'||receipt.mode!=='FORMAL_EXECUTOR'||receipt.operation!=='UPLOAD_LOCAL_IMAGE'||receipt.taskId!==taskId||receipt.engineId!==engineId||receipt.automatedUpload!==true||receipt.automatedSubmit!==false||receipt.automatedCollection!==false||receipt.requiresUserGesture!==true||receipt.handoffAttempted!==writeAttemptEvidence)return null;
 const evidence={engineId,phase:receipt.status,handoffAttempted:receipt.handoffAttempted,fileInputAccepted:receipt.fileInputAccepted,siteAccepted:receipt.siteAccepted,siteResultRoute:receipt.siteResultRoute,images:receipt.resultImages,failed:['FAILED','CANCELLED'].includes(receipt.status),errorCode:receipt.errorCode};
 const args={mode:'FORMAL_EXECUTOR',engineId,taskId,handoffId:receipt.handoffId,startedAt:receipt.startedAt};
 const verified=uploadHandoffReceipt({...args,evidence});
 if(!verified||Object.keys(receipt).length!==Object.keys(verified).length||Object.keys(verified).some(k=>receipt[k]!==verified[k])||evidence.failed||!['input-set','input-replaced','input-empty-unverified','unverified'].includes(handoffStatus)||handoffStatus==='input-set'!==receipt.fileInputAccepted)return null;
 // A recognized route or new card never proves server acknowledgement, nor
 // does a legacy unconfirmed write become a confirmed write by reading results.
 if(!routeObserved||!writeAttemptEvidence)return verified;
 if(!Number.isSafeInteger(resultImages)||resultImages<0||resultImages>100000)return null;
 return uploadHandoffReceipt({...args,evidence:{...evidence,phase:resultImages?'RESULT_IMAGES':'RESULT_ROUTE',siteResultRoute:true,images:resultImages}});
}

const api=Object.freeze({create,readReceipt,formatLimits,normalizeLimits,senderAllowed,uploadHandoffReceipt,continueFormalReceipt,ALLOWED_SENDER_PATHS});
if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouManualHandoff=api;
})(globalThis);
