/* Binds a manually confirmed result-page grant to the existing learner image picker. */
(function(root){
'use strict';
const Snapshot=typeof module==='object'&&module.exports?require('./manual-result-snapshot.js'):root.JingSouManualResultSnapshot;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ENGINE=/^[a-z0-9][a-z0-9._:-]{0,127}$/i;
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function validContext(value){
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).sort().join(',')==='engineId,grantToken,tabId'&&
  typeof value.engineId==='string'&&ENGINE.test(value.engineId)&&UUID.test(value.grantToken)&&
  int(value.tabId,0,2147483647);
}
function fromSearch(search){
 const params=new URLSearchParams(String(search||''));
 const hasGrant=params.has('manualGrant')||params.has('manualEngine');
 if(!hasGrant)return null;
 if(['manualGrant','manualEngine','tab'].some(key=>params.getAll(key).length!==1))
  throw Error('人工结果页授权参数重复或缺失');
 const context={grantToken:params.get('manualGrant'),engineId:params.get('manualEngine'),tabId:Number(params.get('tab'))};
 if(!validContext(context)||!/^\d+$/.test(params.get('tab')||''))throw Error('人工结果页授权参数无效');
 return Object.freeze(context);
}
function buildLearnerUrl(base,grant){
 const context={grantToken:grant?.grantToken,engineId:grant?.engineId,tabId:grant?.tabId};
 if(!validContext(context))throw Error('人工学习器交接身份无效');
 let url;try{url=new URL(base);}catch{throw Error('学习器扩展地址无效');}
 if(url.protocol!=='chrome-extension:'||url.username||url.password||!url.pathname.endsWith('/resource/learner.html'))
  throw Error('学习器交接目标不是本扩展网页');
 url.searchParams.set('tab',String(context.tabId));
 url.searchParams.set('manualEngine',context.engineId);
 url.searchParams.set('manualGrant',context.grantToken);
 return url.href;
}
async function verify(context,deps){
 if(!validContext(context))throw Error('人工结果页授权上下文无效');
 const chrome=deps?.chrome,target=deps?.target,documentId=deps?.documentId;
 const now=typeof deps?.now==='function'?deps.now():Date.now();
 if(!Number.isSafeInteger(now)||now<0||
    !chrome?.storage?.local?.get||!chrome?.tabs?.get||!chrome?.permissions?.contains||
    !target||target.id!==context.tabId||typeof target.url!=='string'||
    typeof target.origin!=='string'||typeof documentId!=='string'||!documentId||documentId.length>180)
  throw Error('人工结果页学习器环境或文档身份无效');
 const keys=['manualResultPageGrants','manualHandoffHistory','manualResultPageSnapshots'];
 const saved=await chrome.storage.local.get(keys);
 const grants=Array.isArray(saved.manualResultPageGrants)?saved.manualResultPageGrants:[];
 const matchingGrants=grants.filter(row=>row?.token===context.grantToken);
 if(matchingGrants.length!==1)throw Error('人工结果页只读凭证不存在或身份重复');
 const grant=matchingGrants[0];
 if(grant.engineId!==context.engineId||grant.tabId!==context.tabId||grant.documentId!==documentId||
    typeof grant.handoffId!=='string'||!UUID.test(grant.handoffId)||
    !Number.isSafeInteger(grant.authorizedAt)||grant.authorizedAt<0||grant.authorizedAt>now||
    !Number.isSafeInteger(grant.expiresAt)||grant.expiresAt!==grant.authorizedAt+5*60*1000||grant.expiresAt<=now||
    !['READ_ONLY_PAGE_CONFIRMED','READ_ONLY_STRUCTURE_CAPTURED'].includes(grant.status)||
    grant.readOnly!==true||grant.automatedUpload!==false||grant.automatedSubmit!==false||grant.automatedCollection!==false)
  throw Error('人工结果页只读凭证已过期或绑定状态无效');
 let expected;try{expected=new URL(grant.pageUrl);}catch{throw Error('人工结果页授权路径无效');}
 if(grant.origin!==target.origin||expected.protocol!=='https:'||expected.username||expected.password||expected.port||
    expected.search||expected.hash||grant.pageUrl!==expected.origin+expected.pathname||expected.origin!==grant.origin)
  throw Error('人工结果页授权范围无效');
 const tab=await chrome.tabs.get(context.tabId);
 let page;try{page=new URL(tab?.url||'');}catch{throw Error('人工结果页标签地址无效');}
 if(tab?.id!==context.tabId||tab.status!=='complete'||tab.pendingUrl||tab.url!==target.url||
    page.protocol!=='https:'||page.username||page.password||page.port||page.hash||
    page.origin!==grant.origin||page.origin+page.pathname!==grant.pageUrl)
  throw Error('人工结果页标签、路径或文档已变化');
 const history=Array.isArray(saved.manualHandoffHistory)?saved.manualHandoffHistory:[];
 const matchingHistory=history.filter(row=>row?.handoffId===grant.handoffId);
 if(matchingHistory.length!==1||!matchingHistory.some(row=>row?.engineId===context.engineId&&
    row?.tabId===context.tabId&&row?.status==='RESULTS_PAGE_CONFIRMED'&&
    row?.documentId===documentId&&row?.targetOrigin===grant.origin&&row?.grantExpiresAt===grant.expiresAt))
  throw Error('人工结果页确认历史已变化');
 if(await chrome.permissions.contains({origins:[grant.origin+'/*']})!==true)
  throw Error('Chrome 单站读取权限已撤销');
 const snapshots=Array.isArray(saved.manualResultPageSnapshots)?saved.manualResultPageSnapshots:[];
 const matchingSnapshots=snapshots.filter(row=>row?.grantToken===context.grantToken);
 let structureEvidence=null;
 if(grant.status==='READ_ONLY_STRUCTURE_CAPTURED'){
  if(matchingSnapshots.length!==1||!Snapshot?.validateStoredSnapshot||
     Object.keys(matchingSnapshots[0]).sort().join(',')!=='grantToken,snapshot')
   throw Error('已确认的结构样本缺失、重复或校验模块不可用');
  structureEvidence=Snapshot.validateStoredSnapshot(matchingSnapshots[0].snapshot,grant,now);
  if(!structureEvidence)throw Error('已确认的结构样本与授权身份不匹配或内容损坏');
 }else if(grant.snapshotId!==undefined||grant.capturedAt!==undefined||matchingSnapshots.length){
  throw Error('未确认结构样本的授权记录包含冲突回执');
 }
 // Re-read only this grant's records; unrelated history changes do not invalidate it.
 const latest=await chrome.storage.local.get(keys);
 const select=(rows,predicate)=>Array.isArray(rows)?rows.filter(predicate):[];
 if(JSON.stringify(select(latest.manualResultPageGrants,row=>row?.token===context.grantToken))!==JSON.stringify(matchingGrants)||
    JSON.stringify(select(latest.manualHandoffHistory,row=>row?.handoffId===grant.handoffId))!==JSON.stringify(matchingHistory)||
    JSON.stringify(select(latest.manualResultPageSnapshots,row=>row?.grantToken===context.grantToken))!==JSON.stringify(matchingSnapshots))
  throw Error('人工结果页授权记录在核验期间已变化');
 const finalTab=await chrome.tabs.get(context.tabId);
 if(finalTab?.id!==context.tabId||finalTab.status!=='complete'||finalTab.pendingUrl||finalTab.url!==tab.url)
  throw Error('人工结果页标签在核验期间已变化');
 if(await chrome.permissions.contains({origins:[grant.origin+'/*']})!==true)
  throw Error('Chrome 单站读取权限在核验期间已撤销');
 // Storage, tab and permission reads are asynchronous. Never return a grant
 // that expired (or whose clock became invalid) while those reads were pending.
 const finalNow=typeof deps?.now==='function'?deps.now():Date.now();
 if(!Number.isSafeInteger(finalNow)||finalNow<now||finalNow>=grant.expiresAt)
  throw Error('人工结果页授权在核验期间已过期或时钟无效');
 return Object.freeze({engineId:grant.engineId,handoffId:grant.handoffId,grantExpiresAt:grant.expiresAt,
  ...(structureEvidence?{structureSnapshotId:structureEvidence.snapshotId,structureCapturedAt:structureEvidence.capturedAt}:{})});
}
const api=Object.freeze({validContext,fromSearch,buildLearnerUrl,verify});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.JingSouManualLearnerBridge=api;
})(globalThis);