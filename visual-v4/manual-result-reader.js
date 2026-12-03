/* Bounded, read-only structure evidence for a user-confirmed manual result page. */
(function(root){
'use strict';
const COUNT_KEYS=Object.freeze(['images','loadedImages','laidOutImages','imageScanCount','links','videos','sources','pictures','articles','figures','listItems','buttons','fileInputs','scannedNodes']);
const MAX_COUNT=100000,MAX_SIGNATURES=20,MAX_SCAN_NODES=2500,MAX_SCAN_IMAGES=3000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function probeDocument(){
 const MAX_COUNT=100000,MAX_SIGNATURES=20,MAX_SCAN_NODES=2500,MAX_SCAN_IMAGES=3000;
 const safeCount=value=>Math.max(0,Math.min(MAX_COUNT,Number.isFinite(value)?Math.floor(value):0));
 const count=selector=>{try{return safeCount(document.querySelectorAll(selector).length);}catch{return 0;}};
 const images=document.images||[];
 const imageScanCount=Math.min(images.length,MAX_SCAN_IMAGES);
 let loadedImages=0,laidOutImages=0;
 for(let i=0;i<imageScanCount;i++){
  const image=images[i];
  if(image?.complete&&Number(image.naturalWidth)>0)loadedImages++;
  try{const rects=image?.getClientRects?.();if(rects?.length&&rects[0].width>0&&rects[0].height>0)laidOutImages++;}catch{}
 }
 let nodes=[];
 try{nodes=document.querySelectorAll('article,li,figure,[role="listitem"],div[class],section[class]');}catch{}
 const scannedNodes=Math.min(nodes.length,MAX_SCAN_NODES),groups=new Map();
 for(let i=0;i<scannedNodes;i++){
  const node=nodes[i],tag=String(node?.tagName||'').toLowerCase();
  if(!/^[a-z][a-z0-9-]{0,15}$/.test(tag))continue;
  const classes=Array.from(node?.classList||[]).filter(value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(value)).slice(0,3).sort();
  if(!classes.length)continue;
  const key=tag+'|'+classes.join('|');
  let item=groups.get(key);
  if(!item){item={tag,classes,count:0,nodes:[]};groups.set(key,item);}
  item.count++;
  if(item.nodes.length<2)item.nodes.push(node);
 }
 const signatures=[...groups.values()].filter(item=>item.count>=2)
  .sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag)||a.classes.join('.').localeCompare(b.classes.join('.')))
  .slice(0,MAX_SIGNATURES).map(item=>({
   tag:item.tag,classes:item.classes,count:item.count,
   samples:item.nodes.map(node=>{
    let imageDescendants=0,linkDescendants=0;
    try{imageDescendants=safeCount(node.getElementsByTagName('img').length);}catch{}
    try{linkDescendants=safeCount(node.getElementsByTagName('a').length);}catch{}
    return {childCount:safeCount(node.children?.length||0),imageDescendants,linkDescendants};
   })
  }));
 return {
  schema:'jingsou-manual-page-structure-probe-1',
  origin:String(location.origin||''),
  pathname:String(location.pathname||''),
  readyState:String(document.readyState||''),
  counts:{
   images:safeCount(images.length),loadedImages:safeCount(loadedImages),laidOutImages:safeCount(laidOutImages),
   imageScanCount:safeCount(imageScanCount),links:count('a[href]'),videos:count('video'),sources:count('source'),
   pictures:count('picture'),articles:count('article'),figures:count('figure'),listItems:count('li'),
   buttons:count('button,[role="button"]'),fileInputs:count('input[type="file"]'),scannedNodes:safeCount(scannedNodes)
  },
  signatures,
  truncated:nodes.length>MAX_SCAN_NODES||images.length>MAX_SCAN_IMAGES
 };
}
function probeDocumentIdentity(){
 return {origin:String(location.origin||''),pathname:String(location.pathname||''),readyState:String(document.readyState||'')};
}
function normalizeSnapshot(raw,grant,capturedAt){
 if(!raw||typeof raw!=='object'||raw.schema!=='jingsou-manual-page-structure-probe-1')throw Error('只读结构样本格式无效');
 let expected;
 try{expected=new URL(grant.pageUrl);}catch{throw Error('结果页路径凭证无效');}
 if(expected.origin!==grant.origin||grant.pageUrl!==expected.origin+expected.pathname||
    raw.origin!==grant.origin||raw.pathname!==expected.pathname||raw.readyState!=='complete')
  throw Error('结构样本与已确认页面身份不一致');
 if(!raw.counts||typeof raw.counts!=='object'||!Array.isArray(raw.signatures)||raw.signatures.length>MAX_SIGNATURES)
  throw Error('结构样本字段不完整');
 const counts={};
 for(const key of COUNT_KEYS){
  const value=raw.counts[key];
  if(!Number.isSafeInteger(value)||value<0||value>MAX_COUNT)throw Error('结构样本计数越界：'+key);
  counts[key]=value;
 }
 const signatures=raw.signatures.map(item=>{
  if(!item||typeof item!=='object'||typeof item.tag!=='string'||!/^[a-z][a-z0-9-]{0,15}$/.test(item.tag)||
     !Array.isArray(item.classes)||!item.classes.length||item.classes.length>3||
     item.classes.some(value=>typeof value!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(value))||
     !Number.isSafeInteger(item.count)||item.count<2||item.count>MAX_COUNT||
     !Array.isArray(item.samples)||item.samples.length>2)throw Error('重复结构签名无效');
  const samples=item.samples.map(sample=>{
   if(!sample||!['childCount','imageDescendants','linkDescendants'].every(key=>Number.isSafeInteger(sample[key])&&sample[key]>=0&&sample[key]<=MAX_COUNT))
    throw Error('结构样本节点统计无效');
   return {childCount:sample.childCount,imageDescendants:sample.imageDescendants,linkDescendants:sample.linkDescendants};
  });
  return {tag:item.tag,classes:item.classes.slice(),count:item.count,samples};
 });
 if(typeof raw.truncated!=='boolean')throw Error('结构样本截断标记无效');
 return {
  schema:'jingsou-manual-page-structure-1',
  status:'UNVERIFIED_STRUCTURE_ONLY',
  engineId:grant.engineId,
  handoffId:grant.handoffId,
  origin:grant.origin,
  pagePath:grant.pageUrl,
  capturedAt,
  counts,
  signatures,
  truncated:raw.truncated,
  readOnly:true,
  automatedUpload:false,
  automatedSubmit:false,
  automatedCollection:false
 };
}
function createReader(deps){
 const chrome=deps?.chrome,registry=deps?.registry,expansion=deps?.expansion,bridge=deps?.bridge,handoff=deps?.handoff;
 const locks=deps?.locks,now=typeof deps?.now==='function'?deps.now:()=>Date.now();
 const uuid=typeof deps?.uuid==='function'?deps.uuid:()=>crypto.randomUUID();
 const probe=typeof deps?.probe==='function'?deps.probe:probeDocument;
 async function read(message,sender){
  if(!chrome?.storage?.local||!chrome?.tabs?.get||!chrome?.permissions?.contains||!chrome?.scripting?.executeScript)
   throw Error('只读结构读取环境不可用');
  const base=chrome.runtime.getURL('/');
  if(!handoff?.senderAllowed?.(sender,chrome.runtime.id,base))throw Error('只读结构读取调用来源无效');
  const request=bridge?.manualReadRequest?.(registry,expansion,message);
  if(!request)throw Error('只读结构读取请求无效');
  const keys=['manualHandoffHistory','manualResultPageGrants','manualResultPageSnapshots'];
  const saved=await chrome.storage.local.get(keys);
  const grants=Array.isArray(saved.manualResultPageGrants)?saved.manualResultPageGrants:[];
  const grant=[...grants].reverse().find(item=>item?.token===request.grantToken);
  if(!grant)throw Error('只读身份凭证不存在；请重新确认结果页');
  if(!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=now())throw Error('只读身份凭证已过期；请重新确认结果页');
  if(!['READ_ONLY_PAGE_CONFIRMED','READ_ONLY_STRUCTURE_CAPTURED'].includes(grant.status)||
     grant.readOnly!==true||grant.automatedUpload!==false||grant.automatedSubmit!==false||grant.automatedCollection!==false||
     grant.engineId!==request.engineId||grant.tabId!==request.tabId||typeof grant.documentId!=='string'||
     !grant.documentId||grant.documentId.length>180||typeof grant.handoffId!=='string'||!grant.handoffId||
     !Number.isSafeInteger(grant.authorizedAt)||grant.authorizedAt>now()||grant.expiresAt!==grant.authorizedAt+5*60*1000)
   throw Error('只读身份凭证状态或绑定关系无效');
  const candidate=handoff.create(registry,expansion,request.engineId);
  const expectedOrigin=new URL(candidate.targetUrl).origin;
  let expectedPage;
  try{expectedPage=new URL(grant.pageUrl);}catch{throw Error('已确认结果页路径无效');}
  if(grant.origin!==expectedOrigin||expectedPage.protocol!=='https:'||expectedPage.username||expectedPage.password||
     expectedPage.origin!==expectedOrigin||grant.pageUrl!==expectedPage.origin+expectedPage.pathname)
   throw Error('只读身份凭证超出候选官网范围');
  const history=Array.isArray(saved.manualHandoffHistory)?saved.manualHandoffHistory:[];
  const confirmed=history.find(item=>item?.handoffId===grant.handoffId&&item?.engineId===request.engineId&&
   item?.tabId===request.tabId&&item?.status==='RESULTS_PAGE_CONFIRMED'&&item?.documentId===grant.documentId&&
   item?.targetOrigin===grant.origin&&item?.grantExpiresAt===grant.expiresAt);
  if(!confirmed)throw Error('人工交接确认记录已变化；请重新确认结果页');
  const snapshots=Array.isArray(saved.manualResultPageSnapshots)?saved.manualResultPageSnapshots:[];
  if(grant.status==='READ_ONLY_STRUCTURE_CAPTURED'){
   const previous=snapshots.find(item=>item?.grantToken===request.grantToken&&item?.snapshot);
   const stored=previous?.snapshot;
   if(!stored||typeof grant.snapshotId!=='string'||stored.snapshotId!==grant.snapshotId||
      !Number.isSafeInteger(stored.capturedAt)||stored.capturedAt<grant.authorizedAt||stored.capturedAt>grant.expiresAt)
    throw Error('结构样本已标记完成但回执缺失或身份不一致；请重新确认结果页');
   const reconstructed=normalizeSnapshot({
    schema:'jingsou-manual-page-structure-probe-1',origin:stored.origin,pathname:expectedPage.pathname,
    readyState:'complete',counts:stored.counts,signatures:stored.signatures,truncated:stored.truncated
   },grant,stored.capturedAt);
   if(JSON.stringify({...reconstructed,snapshotId:stored.snapshotId})!==JSON.stringify(stored))
    throw Error('已保存结构样本完整性复核失败；拒绝返回损坏回执');
   // A saved sample is immutable, but its old grant must never be replayed
   // as if it described the tab's current document after a navigation.
   if(grant.engineId!==request.engineId||grant.tabId!==request.tabId||
      typeof grant.documentId!=='string'||!grant.documentId||
      grant.readOnly!==true||grant.automatedUpload!==false||
      grant.automatedSubmit!==false||grant.automatedCollection!==false)
    throw Error('已消费凭证绑定关系无效；请重新确认结果页');
   const replayHistory=Array.isArray(saved.manualHandoffHistory)?saved.manualHandoffHistory:[];
   if(!replayHistory.some(item=>item?.handoffId===grant.handoffId&&item?.engineId===request.engineId&&
      item?.tabId===request.tabId&&item?.status==='RESULTS_PAGE_CONFIRMED'&&
      item?.documentId===grant.documentId&&item?.targetOrigin===grant.origin&&
      item?.grantExpiresAt===grant.expiresAt))
    throw Error('已消费凭证的人工确认记录已变化');
   const replayTab=await chrome.tabs.get(request.tabId);
   let livePage;try{livePage=new URL(replayTab?.url||'');}catch{throw Error('结果页已变化；旧结构样本不可复用');}
   if(replayTab?.id!==request.tabId||replayTab.status!=='complete'||
      livePage.protocol!=='https:'||livePage.username||livePage.password||livePage.origin!==grant.origin||
      livePage.origin+livePage.pathname!==grant.pageUrl)
    throw Error('结果页已导航；旧结构样本不可复用');
   const replayPermission={origins:[grant.origin+'/*']};
   if(await chrome.permissions.contains(replayPermission)!==true)
    throw Error('Chrome 单站读取权限已撤销；旧结构样本不可复用');
   const replayIdentity=await chrome.scripting.executeScript({target:{tabId:request.tabId,frameIds:[0]},
    world:'ISOLATED',func:probeDocumentIdentity});
   const replayObserved=replayIdentity?.[0];
   if(replayObserved?.frameId!==0||replayObserved.documentId!==grant.documentId||
      replayObserved.result?.origin!==grant.origin||replayObserved.result?.pathname!==expectedPage.pathname||
      replayObserved.result?.readyState!=='complete')
    throw Error('当前 documentId 与已消费凭证不一致；旧结构样本不可复用');
   if(await chrome.permissions.contains(replayPermission)!==true)
    throw Error('Chrome 单站读取权限已撤销；旧结构样本不可复用');
   return {status:'READ_ONLY_STRUCTURE_CAPTURED',snapshot:stored,duplicate:true,readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
  }
  if(grant.status!=='READ_ONLY_PAGE_CONFIRMED')throw Error('只读身份凭证状态无效');
  if(!locks?.request)throw Error('浏览器安全写入锁不可用；未读取页面结构');
  const originPattern=grant.origin+'/*';
  const inspectTab=async()=>{
   const tab=await chrome.tabs.get(request.tabId);
   if(tab?.id!==request.tabId||tab.status!=='complete'||typeof tab.url!=='string')throw Error('结果页标签页尚未就绪');
   let page;try{page=new URL(tab.url);}catch{throw Error('结果页标签地址无效');}
   if(page.protocol!=='https:'||page.username||page.password||page.origin!==grant.origin||
      page.origin+page.pathname!==grant.pageUrl)throw Error('结果页已导航或离开授权路径；请重新确认');
   return tab;
  };
  const hasPermission=async()=>await chrome.permissions.contains({origins:[originPattern]})===true;
  await inspectTab();
  if(!await hasPermission())throw Error('Chrome 单站读取权限已撤销；未读取页面结构');
  const first=await chrome.scripting.executeScript({target:{tabId:request.tabId,frameIds:[0]},world:'ISOLATED',func:probe});
  const observed=first?.[0];
  if(observed?.frameId!==0||observed.documentId!==grant.documentId||!observed.result)
   throw Error('结果页文档身份已变化；未保存结构样本');
  const second=await chrome.scripting.executeScript({target:{tabId:request.tabId,frameIds:[0]},world:'ISOLATED',func:probeDocumentIdentity});
  const identity=second?.[0];
  if(identity?.frameId!==0||identity.documentId!==grant.documentId||identity.result?.origin!==grant.origin||
     identity.result?.pathname!==expectedPage.pathname||identity.result?.readyState!=='complete')
   throw Error('结果页读取后身份复核失败；未保存结构样本');
  await inspectTab();
  if(!await hasPermission()||now()>=grant.expiresAt)throw Error('只读授权已变化或过期；未保存结构样本');
  const snapshot={...normalizeSnapshot(observed.result,grant,now()),snapshotId:uuid()};
  let finalSnapshot=snapshot,duplicate=false;
  await locks.request('jingsou:manual-result-page-snapshot:v1',async()=>{
   await inspectTab();
   if(!await hasPermission()||now()>=grant.expiresAt)throw Error('只读授权在写入锁内已变化或过期');
   const current=await chrome.storage.local.get(keys);
   const currentGrants=Array.isArray(current.manualResultPageGrants)?current.manualResultPageGrants:[];
   const currentGrant=currentGrants.find(item=>item?.token===request.grantToken);
   const currentSnapshots=Array.isArray(current.manualResultPageSnapshots)?current.manualResultPageSnapshots:[];
   if(currentGrant?.status==='READ_ONLY_STRUCTURE_CAPTURED'){
    const previous=currentSnapshots.find(item=>item?.grantToken===request.grantToken&&item?.snapshot);
    if(!previous)throw Error('并发读取已占用凭证但结构回执缺失');
    finalSnapshot=previous.snapshot;duplicate=true;return;
   }
   if(currentGrant?.status!=='READ_ONLY_PAGE_CONFIRMED'||currentGrant.documentId!==grant.documentId||
      currentGrant.handoffId!==grant.handoffId||currentGrant.expiresAt!==grant.expiresAt||now()>=grant.expiresAt)
    throw Error('只读授权在保存前已变化或过期');
   const currentHistory=Array.isArray(current.manualHandoffHistory)?current.manualHandoffHistory:[];
   if(!currentHistory.some(item=>item?.handoffId===grant.handoffId&&item?.engineId===request.engineId&&
      item?.tabId===request.tabId&&item?.status==='RESULTS_PAGE_CONFIRMED'&&item?.documentId===grant.documentId&&
      item?.grantExpiresAt===grant.expiresAt&&item?.targetOrigin===grant.origin))
    throw Error('人工交接记录在保存前已变化');
   const nextSnapshots=[...currentSnapshots,{grantToken:request.grantToken,snapshot}].slice(-30);
   const nextGrants=currentGrants.map(item=>item?.token===request.grantToken?
    {...item,status:'READ_ONLY_STRUCTURE_CAPTURED',capturedAt:snapshot.capturedAt,snapshotId:snapshot.snapshotId}:item);
   await chrome.storage.local.set({manualResultPageSnapshots:nextSnapshots,manualResultPageGrants:nextGrants});
   const verify=await chrome.storage.local.get(keys);
   const savedGrant=(Array.isArray(verify.manualResultPageGrants)?verify.manualResultPageGrants:[]).find(item=>item?.token===request.grantToken);
   const savedSnapshot=(Array.isArray(verify.manualResultPageSnapshots)?verify.manualResultPageSnapshots:[]).find(item=>item?.grantToken===request.grantToken);
   if(savedGrant?.status!=='READ_ONLY_STRUCTURE_CAPTURED'||savedGrant.snapshotId!==snapshot.snapshotId||
      !savedSnapshot||JSON.stringify(savedSnapshot.snapshot)!==JSON.stringify(snapshot)||
      JSON.stringify(verify.manualResultPageSnapshots)!==JSON.stringify(nextSnapshots))
    throw Error('结构样本写后回读未确认');
  });
  return {status:'READ_ONLY_STRUCTURE_CAPTURED',snapshot:finalSnapshot,duplicate,readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
 }
 return {read};
}
const api=Object.freeze({COUNT_KEYS,probeDocument,probeDocumentIdentity,normalizeSnapshot,createReader,MAX_SIGNATURES,MAX_SCAN_NODES,MAX_SCAN_IMAGES});
if(typeof module==='object'&&module.exports)module.exports=api;
else{
 root.JingSouManualResultReader=api;
 if(root.chrome?.runtime?.onMessage&&root.chrome?.scripting&&root.JingSouLabBridge&&root.JingSouManualHandoff){
  const reader=createReader({chrome:root.chrome,registry:root.JingSouEngineRegistry,expansion:root.V4Expansion,
   bridge:root.JingSouLabBridge,handoff:root.JingSouManualHandoff,locks:root.navigator?.locks,
   now:()=>Date.now(),uuid:()=>root.crypto.randomUUID()});
  root.chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
   if(message?.type!=='readManualVisualResultsPage')return;
   reader.read(message,sender).then(result=>sendResponse({ok:true,...result}),
    error=>sendResponse({ok:false,error:String(error?.message||error).slice(0,200)}));
   return true;
  });
 }
}
})(globalThis);
