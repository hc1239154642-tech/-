/* One safe handoff contract shared by research UI, manager UI and MV3 worker. */
(function(root){
'use strict';
const Contract=typeof module==='object'&&module.exports?require('./upload-handoff-contract.js'):root.JingSouUploadHandoffContract;
const ALLOWED_SENDER_PATHS=new Set(['/options.html','/visual-v4/index.html','/research/v4-visual-lab/index.html']);
function httpsUrl(value,label){
 let u;try{u=new URL(value);}catch{throw Error(label+' 地址无效');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.includes(':'))throw Error(label+' 仅允许已登记的 HTTPS 地址');
 return u.href;
}
function create(registry,expansion,id){
 if(typeof id!=='string'||id.length>80)throw Error('人工交接候选 ID 无效');
 const row=registry?.get?.(id);
 if(!row||row.registryClass!=='candidate'||row.registryStatus!=='pending-review'||row.mode!=='manual'||row.executable!==false||row.enabled!==false)throw Error('该候选不是允许人工交接的待核验记录');
 const spec=expansion?.handoff?.(registry.pendingCandidates,id);
 if(!spec||spec.status!=='MANUAL_ONLY'||spec.id!==id)throw Error('缺少匹配的人工交接协议');
 const targetUrl=httpsUrl(spec.home,'官网'),evidenceUrl=httpsUrl(spec.source,'证据');
 if(targetUrl!==httpsUrl(row.home,'候选官网')||evidenceUrl!==httpsUrl(row.source,'候选证据'))throw Error('人工交接来源与注册表记录不一致');
 if(typeof spec.instruction!=='string'||!spec.instruction.trim()||spec.instruction.length>1200)throw Error('人工交接说明无效');
 if(!Contract?.manual)throw Error('统一上传交接契约不可用');
 const contract=Contract.manual({candidateId:id,engineId:row.id,engineName:row.name,category:row.category,targetUrl,evidenceUrl});
 return Object.freeze({schema:'jingsou-manual-handoff-1',engineId:row.id,engineName:row.name,category:row.category,action:'OPEN_OFFICIAL_PAGE',status:'USER_ACTION_REQUIRED',targetUrl,evidenceUrl,instruction:spec.instruction,limits:spec.limits||Object.freeze({}),executionMode:'MANUAL_ONLY',automatedUpload:false,automatedSubmit:false,automatedCollection:false,requiresUserGesture:true,contract});
}
function senderAllowed(sender,extensionId,extensionBaseUrl){
 if(!sender||sender.id!==extensionId||typeof sender.url!=='string')return false;
 try{const base=new URL(extensionBaseUrl),url=new URL(sender.url);return url.origin===base.origin&&ALLOWED_SENDER_PATHS.has(url.pathname);}catch{return false;}
}
const api=Object.freeze({create,senderAllowed,ALLOWED_SENDER_PATHS});
if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouManualHandoff=api;
})(globalThis);
