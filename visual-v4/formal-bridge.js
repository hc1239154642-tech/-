/* Shared lab-to-production boundary. Research evidence never confers upload or result approval. */
(function(root){'use strict';
const continuation=typeof module==='object'&&module.exports?require('../search-continuation.js'):root.JingSouSearchContinuation;
const manualHandoff=typeof module==='object'&&module.exports?require('./manual-handoff.js'):root.JingSouManualHandoff;
const MAX_FILE=8*1024*1024;
function kind(e){if(['yandex-ge','yandex-ge-images','yandex-kz','yandex-kz-reverse-images'].includes(e?.id))return null;if(e?.mode==='keyword'&&['keyword','design'].includes(e.category))return 'keyword';if(e?.category==='reverse'&&e.mode==='url'&&e.id!=='yandex-kz-reverse-images')return 'url';if(e?.category==='reverse'&&e.id!=='lianty'&&(e.mode==='assist'||e.id==='yandex-kz-reverse-images'))return 'file';return null;}
function manualRequest(registry,expansion,message){
 if(!message||message.type!=='labRunFormalSearch'||message.mode!=='manual'||message.action!=='open-official-page'||
    message.consent!==true||typeof message.engineId!=='string'||Object.keys(message).some(k=>!['type','mode','action','consent','engineId'].includes(k)))
  throw Error('人工交接请求无效；不得附带图片、关键词或自动提交参数');
 const handoff=manualHandoff?.create?.(registry,expansion,message.engineId);
 if(!handoff||handoff.executionMode!=='MANUAL_ONLY'||handoff.action!=='OPEN_OFFICIAL_PAGE'||
    handoff.automatedUpload!==false||handoff.automatedSubmit!==false||handoff.automatedCollection!==false)
  throw Error('候选不允许人工交接');
 return Object.freeze({type:'labRunFormalSearch',mode:'manual',action:'open-official-page',engineId:handoff.engineId,consent:true});
}
function manualConfirmationRequest(registry,expansion,message){
 if(!message||message.type!=='confirmManualVisualResultsPage'||message.mode!=='manual'||message.action!=='confirm-results-page'||
    message.consent!==true||typeof message.engineId!=='string'||!Number.isSafeInteger(message.tabId)||message.tabId<0||
    typeof message.handoffId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(message.handoffId)||
    Object.keys(message).some(k=>!['type','mode','action','consent','engineId','tabId','handoffId'].includes(k)))
  throw Error('结果页确认请求无效');
 const handoff=manualHandoff?.create?.(registry,expansion,message.engineId);
 if(!handoff||handoff.executionMode!=='MANUAL_ONLY'||handoff.automatedUpload!==false||
    handoff.automatedSubmit!==false||handoff.automatedCollection!==false)
  throw Error('候选不允许结果页确认');
 return Object.freeze({type:'confirmManualVisualResultsPage',mode:'manual',action:'confirm-results-page',
  engineId:handoff.engineId,tabId:message.tabId,handoffId:message.handoffId,consent:true});
}
function manualReadRequest(registry,expansion,message){
 if(!message||message.type!=='readManualVisualResultsPage'||message.mode!=='manual'||message.action!=='read-only-structure'||
    message.consent!==true||typeof message.engineId!=='string'||!Number.isSafeInteger(message.tabId)||message.tabId<0||
    typeof message.grantToken!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(message.grantToken)||
    Object.keys(message).some(k=>!['type','mode','action','engineId','tabId','grantToken','consent'].includes(k)))
  throw Error('只读结构读取请求无效；不得附带页面内容、图片地址或执行参数');
 const handoff=manualHandoff?.create?.(registry,expansion,message.engineId);
 if(!handoff||handoff.executionMode!=='MANUAL_ONLY'||handoff.automatedUpload!==false||
    handoff.automatedSubmit!==false||handoff.automatedCollection!==false)
  throw Error('候选不允许只读结构读取');
 return Object.freeze({type:'readManualVisualResultsPage',mode:'manual',action:'read-only-structure',
  engineId:handoff.engineId,tabId:message.tabId,grantToken:message.grantToken,consent:true});
}
function request(engine,message){
 if(!engine||engine.id!==message?.engineId||message.consent!==true||typeof message.value!=='string')throw Error('搜索身份或授权无效');
 const type=kind(engine),value=message.value.trim();
 if(type==='file'){if(value.length>Math.ceil(MAX_FILE/3)*4+64)throw Error('本地图片过大');const m=/^data:image\/(?:png|jpeg|webp|gif|bmp|avif);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(value);if(message.mode!==type||!m||m[1].length%4!==0||m[1].length/4*3-(m[1].endsWith('==')?2:m[1].endsWith('=')?1:0)>MAX_FILE)throw Error('本地图片格式或大小无效');return {type,value};}
 if(!type||message.mode!==type||!value||value.length>(type==='url'?4096:350)||/[\x00-\x1f\x7f]/.test(value))throw Error('搜索输入或执行方式不适用');
 if(type==='url'){let u;try{u=new URL(value);}catch{throw Error('图片网址无效');}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('图片网址无效');}
 return {type,value};
}
function evidenceView(rows,normalize){
 if(!continuation?.joinProvenance||typeof normalize!=='function')throw Error('公共证据接口不可用');
 const records=normalize(rows),by=new Map();
 for(const r of records){
  // Exact URL, provider and asset boundary; no weak URL coalescing or original-image claims.
  const key=JSON.stringify([r.provider,r.imageUrl,r.assetId]);
  const item={url:r.imageUrl,sourcePage:r.sourceUrl,sourcePages:r.sourceUrl?[r.sourceUrl]:[],originalCandidateUrls:[]};
  const previous=by.get(key);
  if(previous){const merged=continuation.joinProvenance(previous,item);previous.sourcePages=merged.sourcePages;previous.sourcePage=merged.sourcePage;previous.observations.push({kind:r.kind,sourceUrl:r.sourceUrl});}
  else by.set(key,{engineId:r.provider,assetId:r.assetId,url:r.imageUrl,sourcePage:r.sourceUrl,sourcePages:item.sourcePages,observations:[{kind:r.kind,sourceUrl:r.sourceUrl}],verification:'UNVERIFIED',license:'UNKNOWN'});
 }
 return [...by.values()];
}
const api={kind,request,manualRequest,manualConfirmationRequest,manualReadRequest,evidenceView,MAX_FILE};if(typeof module==='object'&&module.exports)module.exports=api;root.JingSouLabBridge=api;
})(globalThis);
