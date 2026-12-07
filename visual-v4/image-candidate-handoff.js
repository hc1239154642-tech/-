/* One-time handoff from the learner to an independent, non-production image-candidate ledger. */
(function(root){
'use strict';
const SESSION_KEY='jingsouLearnerImageHandoffV1';
const GALLERY_KEY='jingsouGalleryLearningSelectionV1';
const STORE_KEY='jingsouLearnerImageCandidatesV1';
const SESSION_LOCK='jingsou:learner-image-handoff:v1';
const STORE_LOCK='jingsou:learner-image-candidates:v1';
const TTL=5*60*1000,MAX_PENDING=8,MAX_SAVED=200;
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const int=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
function sourceUrl(raw){
 if(typeof raw!=='string'||raw.length>8192)throw Error('来源页面地址无效');
 let u;try{u=new URL(raw);}catch{throw Error('来源页面地址无效');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw Error('只接受公开 HTTPS 来源页面');
 return u.origin+u.pathname;
}
function imageUrl(raw){
 if(typeof raw!=='string'||raw.length>2048)throw Error('图片候选地址无效');
 let u;try{u=new URL(raw);}catch{throw Error('图片候选地址无效');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)throw Error('图片地址含非公开参数或不是 HTTPS，不能自动交接');
 return u.href;
}
function gallerySelection(taskId,createdAt,image){
 const identity=value=>typeof value==='string'&&value.trim()&&value.length<=512;
 if(!identity(taskId)||!int(createdAt,1,8640000000000000)||!identity(image?.engineId)||!identity(image?.resultId))
  throw Error('原图库任务、引擎或结果身份不完整');
 const source=image.sourcePage;
 if(sourceUrl(source)!==source)throw Error('详情页地址须为公开 HTTPS 地址且不含参数');
 const width=int(image.width,1,100000)?image.width:null,height=int(image.height,1,100000)?image.height:null;
 return {taskId,createdAt,engineId:image.engineId,resultId:image.resultId,imageId:image.resultId,
  imageUrl:imageUrl(image.url),sourceUrl:source,width,height};
}
function validGallerySelection(value){
 try{
  const normalized=gallerySelection(value.taskId,value.createdAt,{...value,url:value.imageUrl,sourcePage:value.sourceUrl});
  return Object.keys(normalized).length===Object.keys(value).length&&Object.entries(normalized).every(([key,v])=>value[key]===v);
 }catch{return false;}
}
function matchesGallerySelection(value,snapshot){
 if(!validGallerySelection(value)||snapshot?.taskId!==value.taskId||Number(snapshot.createdAt)!==value.createdAt||!Array.isArray(snapshot.images))return false;
 const matches=snapshot.images.filter(x=>x.resultId===value.resultId);
 if(matches.length!==1)return false;
 try{
  const live=gallerySelection(value.taskId,value.createdAt,matches[0]);
  // Dimensions may be filled in by the gallery after the source is recorded.
  return Object.entries(live).every(([key,v])=>value[key]===v||((key==='width'||key==='height')&&value[key]===null));
 }catch{return false;}
}
function canonicalEvidence(value){
 if(Array.isArray(value))return value.map(canonicalEvidence);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonicalEvidence(value[k])]));
 return value;
}
const exactEvidence=(a,b)=>JSON.stringify(canonicalEvidence(a))===JSON.stringify(canonicalEvidence(b));
function galleryQueue(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>MAX_PENDING||new Set(raw.map(x=>x?.token)).size!==raw.length||
    raw.some(x=>!x||!uuid(x.token)||!int(x.expiresAt,1,8640000000000000)||!validGallerySelection(x.row)))
  throw Error('图库来源交接存储异常');
 return raw;
}
async function storeGallerySelection(storage,locks,row,current){
 if(!storage?.get||!storage?.set||!locks?.request||!validGallerySelection(row))throw Error('图库来源交接不可用');
 const requested={...row};
 return locks.request(GALLERY_KEY,async()=>{
  const raw=galleryQueue((await storage.get(GALLERY_KEY))[GALLERY_KEY]);
  if(!await current())throw Error('图库选择已变化');
  const token=crypto.randomUUID(),expiresAt=Date.now()+TTL;
  const live=raw.filter(x=>x.expiresAt>Date.now());
  if(live.length>=MAX_PENDING)throw Error('图库来源交接队列已满，请处理现有候选');
  if(live.some(x=>x.token===token))throw Error('图库来源令牌重复');
  const next=[...live,{token,expiresAt,row:requested}];
  await storage.set({[GALLERY_KEY]:next});
  const actual=galleryQueue((await storage.get(GALLERY_KEY))[GALLERY_KEY]);
  if(!exactEvidence(actual,next))throw Error('图库来源交接回读失败');
  if(!await current()){
   // Remove only this invocation's unissued token, under the same lock.
   const remaining=actual.filter(x=>x.token!==token);
   await storage.set({[GALLERY_KEY]:remaining});
   if(!exactEvidence(galleryQueue((await storage.get(GALLERY_KEY))[GALLERY_KEY]),remaining))
    throw Error('图库来源失效令牌清理未确认');
   throw Error('图库选择已变化');
  }
  return token;
 });
}
async function readGallerySelection(storage,token){
 if(!storage?.get||!uuid(token))throw Error('图库来源令牌无效');
 const raw=galleryQueue((await storage.get(GALLERY_KEY))[GALLERY_KEY]);
 const entry=raw.find(x=>x.token===token);
 if(!entry||!int(entry.expiresAt,Date.now()+1,Date.now()+TTL)||!validGallerySelection(entry.row))
  throw Error('图库来源不存在或已过期');
 return entry.row;
}
function validProvenance(row){
 return row.provenance===undefined||
  (validGallerySelection(row.provenance)&&row.provenance.sourceUrl===row.sourcePage);
}
function validDetail(row){
 if(row.detailCandidateUrl===undefined)return true;
 try{
  const d=new URL(row.detailCandidateUrl),p=new URL(row.sourcePage);
  return typeof row.detailCandidateUrl==='string'&&row.detailCandidateUrl.length<=2048&&
   d.href===row.detailCandidateUrl&&d.protocol==='https:'&&d.origin===p.origin&&
   !d.username&&!d.password&&!d.port&&!d.search&&!d.hash&&d.pathname!=='/'&&d.pathname!==p.pathname&&
   !/(?:^|[/])(?:account|login|logout|signin|signup|register|profile|checkout|cart|payment|delete|upload|download|subscribe|captcha|challenge)(?:[/]|$)/i.test(decodeURIComponent(d.pathname));
 }catch{return false;}
}
function validCardStructure(value){
 if(value===undefined)return true;
 if(!value||typeof value!=='object'||Array.isArray(value)||
    Object.keys(value).sort().join(',')!=='candidates,schema'||value.schema!=='jingsou-image-card-structure-1'||
    !Array.isArray(value.candidates)||!value.candidates.length||value.candidates.length>8)return false;
 const seen=new Set();
 for(const row of value.candidates){
  if(!row||typeof row!=='object'||Array.isArray(row)||
     Object.keys(row).sort().join(',')!=='childCount,classes,imageCount,linkCount,matchCount,selector,tag'||
     typeof row.tag!=='string'||!/^[a-z][a-z0-9-]{0,15}$/.test(row.tag)||
     !Array.isArray(row.classes)||!row.classes.length||row.classes.length>3||
     row.classes.some(x=>typeof x!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(x))||
     new Set(row.classes).size!==row.classes.length||
     typeof row.selector!=='string'||row.selector!==row.tag+row.classes.map(x=>'.'+x).join('')||
     row.selector.length>512||seen.has(row.selector)||
     !int(row.matchCount,2,200)||!int(row.childCount,0,100000)||
     !int(row.imageCount,1,20)||!int(row.linkCount,1,20))return false;
  seen.add(row.selector);
 }
 return true;
}
function validManualContext(value,createdAt){
 if(value===undefined)return true;
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const keys=Object.keys(value).sort().join(',');
 const basic='engineId,grantExpiresAt,handoffId',structured='engineId,grantExpiresAt,handoffId,structureCapturedAt,structureSnapshotId';
 if(keys!==basic&&keys!==structured)return false;
 if(typeof value.engineId!=='string'||!/^[a-z0-9][a-z0-9._:-]{0,127}$/i.test(value.engineId)||
    !uuid(value.handoffId)||!int(value.grantExpiresAt,createdAt+1,createdAt+TTL))return false;
 if(keys===structured){
  const authorizedAt=value.grantExpiresAt-TTL;
  if(!uuid(value.structureSnapshotId)||!int(value.structureCapturedAt,authorizedAt,createdAt)||
     value.structureCapturedAt>=value.grantExpiresAt)return false;
 }
 return true;
}
function validByteObservation(value){
 if(value&&Object.keys(value).length>3){
  if(Object.keys(value).sort().join(',')!=='byteLength,candidateSha256,finalUrl,height,method,mimeType,previewSha256,width'||!Number.isSafeInteger(value.byteLength)||value.byteLength<1||value.byteLength>16777216||!/^image\/(png|jpeg|webp|gif|bmp|avif|tiff)$/.test(value.mimeType)||!int(value.width,1,100000)||!int(value.height,1,100000))return false;
  try{if(imageUrl(value.finalUrl)!==value.finalUrl)return false;}catch{return false;}
  const {byteLength,mimeType,finalUrl,width,height,...hashes}=value;return validByteObservation(hashes);
 }
 return !!value&&Object.keys(value).sort().join(',')==='candidateSha256,method,previewSha256'&&value.method==='independent-double-read-sha256-v1'&&/^[a-f0-9]{64}$/.test(value.candidateSha256)&&/^[a-f0-9]{64}$/.test(value.previewSha256);
}
function recordKeys(row,keys){
 const optional=['provenance','detailCandidateUrl','manualContext','cardStructure','byteObservation'].filter(k=>row[k]!==undefined);
 return Object.keys(row).sort().join(',')===keys.split(',').concat(optional).sort().join(',');
}
function make(input,now=Date.now()){
 if(input.byteObservation!==undefined&&!validByteObservation(input.byteObservation))throw Error('图片字节观察证据无效');
 if(!input||typeof input!=='object'||!int(input.sourceTabId,0,2147483647)||
  typeof input.sourceDocumentId!=='string'||!input.sourceDocumentId||input.sourceDocumentId.length>180||
  !int(input.width,1,100000)||!int(input.height,1,100000)||!int(now,0,8640000000000000))throw Error('图片候选身份或自然尺寸无效');
 const page=sourceUrl(input.sourcePage),image=imageUrl(input.imageUrl);
 if(!validProvenance({sourcePage:page,provenance:input.provenance}))throw Error('图库来源与观察页面不一致');
 if(!validDetail({sourcePage:page,detailCandidateUrl:input.detailCandidateUrl}))throw Error('关联详情链接候选无效');
 if(!validManualContext(input.manualContext,now))throw Error('人工结果页授权上下文无效');
 if(!validCardStructure(input.cardStructure))throw Error('图片结果卡结构候选无效');
 return {schema:1,candidateId:crypto.randomUUID(),token:crypto.randomUUID(),createdAt:now,expiresAt:now+TTL,
  sourceOrigin:new URL(page).origin,sourcePage:page,sourceTabId:input.sourceTabId,sourceDocumentId:input.sourceDocumentId,
  imageUrl:image,imageHost:new URL(image).hostname,width:input.width,height:input.height,
  ...(input.byteObservation===undefined?{}:{byteObservation:{...input.byteObservation}}),
  ...(input.provenance===undefined?{}:{provenance:{...input.provenance}}),
  ...(input.detailCandidateUrl===undefined?{}:{detailCandidateUrl:input.detailCandidateUrl}),
  ...(input.cardStructure===undefined?{}:{cardStructure:cloneCardStructure(input.cardStructure)}),
  ...(input.manualContext===undefined?{}:{manualContext:{...input.manualContext}}),
  verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'pending-handoff'};
}
function validPending(x,now=Date.now()){
 if(x?.byteObservation!==undefined&&!validByteObservation(x.byteObservation))return false;
 try{
  const keys='candidateId,createdAt,expiresAt,imageHost,imageUrl,height,license,originalVerified,schema,sourceDocumentId,sourceOrigin,sourcePage,sourceTabId,status,token,verification,width';
  if(!x||!recordKeys(x,keys)||!validProvenance(x)||!validDetail(x)||!validCardStructure(x.cardStructure)||!validManualContext(x.manualContext,x.createdAt)||x.schema!==1||!uuid(x.candidateId)||!uuid(x.token)||
   !int(x.createdAt,0,8640000000000000)||!int(x.expiresAt,x.createdAt,x.createdAt+TTL)||x.expiresAt<=now||
   !int(x.sourceTabId,0,2147483647)||typeof x.sourceDocumentId!=='string'||!x.sourceDocumentId||x.sourceDocumentId.length>180||
   !int(x.width,1,100000)||!int(x.height,1,100000)||x.verification!=='UNVERIFIED'||x.license!=='UNKNOWN'||x.originalVerified!==false||x.status!=='pending-handoff')return false;
  const page=sourceUrl(x.sourcePage),image=imageUrl(x.imageUrl);
  return page===x.sourcePage&&new URL(page).origin===x.sourceOrigin&&image===x.imageUrl&&new URL(image).hostname===x.imageHost;
 }catch{return false;}
}
function savedRows(raw){
 if(raw===undefined||raw===null)return [];
 if(!Array.isArray(raw)||raw.length>MAX_SAVED)throw Error('学习器图片候选库结构异常');
 const seen=new Set();
 return raw.map(x=>{
  if(!validSaved(x)||seen.has(x.candidateId))throw Error('学习器图片候选记录无效');
  seen.add(x.candidateId);return {...x};
 });
}
function validSaved(x){
 try{
  if(!x||!recordKeys(x,'acceptedAt,candidateId,createdAt,height,imageHost,imageUrl,license,originalVerified,sourceDocumentId,sourceOrigin,sourcePage,sourceTabId,status,verification,width')||!validProvenance(x)||!validDetail(x)||!validCardStructure(x.cardStructure)||!validManualContext(x.manualContext,x.createdAt)||
   !uuid(x.candidateId)||!int(x.createdAt,0,8640000000000000)||!int(x.acceptedAt,x.createdAt,8640000000000000)||
   !int(x.sourceTabId,0,2147483647)||typeof x.sourceDocumentId!=='string'||!x.sourceDocumentId||x.sourceDocumentId.length>180||
   !int(x.width,1,100000)||!int(x.height,1,100000)||x.verification!=='UNVERIFIED'||x.license!=='UNKNOWN'||x.originalVerified!==false||x.status!=='received-unverified')return false;
  const page=sourceUrl(x.sourcePage),image=imageUrl(x.imageUrl);
  return page===x.sourcePage&&new URL(page).origin===x.sourceOrigin&&image===x.imageUrl&&new URL(image).hostname===x.imageHost;
 }catch{return false;}
}
// One lock order for every terminal action: session, then saved ledger.
// A rejected token cannot race an acceptance; a failed queue cleanup remains retryable.
function sameCardStructure(a,b){
 if(a===undefined||b===undefined)return a===b;
 if(a.schema!==b.schema||a.candidates.length!==b.candidates.length)return false;
 return a.candidates.every((row,i)=>{
  const other=b.candidates[i];
  return row.selector===other.selector&&row.tag===other.tag&&row.matchCount===other.matchCount&&
   row.childCount===other.childCount&&row.imageCount===other.imageCount&&row.linkCount===other.linkCount&&
   row.classes.length===other.classes.length&&row.classes.every((value,j)=>value===other.classes[j]);
 });
}
function cloneCardStructure(value){
 return value===undefined?undefined:{schema:value.schema,candidates:value.candidates.map(row=>({...row,classes:[...row.classes]}))};
}
function sameEvidence(a,b){
 const keys=['candidateId','createdAt','sourceOrigin','sourcePage','sourceTabId','sourceDocumentId','imageUrl','imageHost','width','height','detailCandidateUrl'];
 return keys.every(k=>a[k]===b[k])&&JSON.stringify(a.byteObservation)===JSON.stringify(b.byteObservation)&&sameCardStructure(a.cardStructure,b.cardStructure)&&
  ((a.provenance===undefined&&b.provenance===undefined)||
   (a.provenance!==undefined&&b.provenance!==undefined&&
    Object.keys(a.provenance).length===Object.keys(b.provenance).length&&
    Object.entries(a.provenance).every(([k,v])=>b.provenance[k]===v)))&&
  ((a.manualContext===undefined&&b.manualContext===undefined)||
   (a.manualContext!==undefined&&b.manualContext!==undefined&&Object.keys(a.manualContext).length===Object.keys(b.manualContext).length&&
    Object.entries(a.manualContext).every(([k,v])=>b.manualContext[k]===v)));
}
function queue(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>MAX_PENDING||new Set(raw.map(x=>x?.token)).size!==raw.length||
    raw.some(x=>!validPending(x,0)))throw Error('交接队列损坏，禁止覆盖');
 return raw;
}
async function readQueue(storage){return queue((await storage.get(SESSION_KEY))[SESSION_KEY]);}
async function writeQueue(storage,next){
 await storage.set({[SESSION_KEY]:next});
 const actual=await readQueue(storage);
 if(actual.length!==next.length||next.some((r,i)=>actual[i].token!==r.token||
    actual[i].expiresAt!==r.expiresAt||!sameEvidence(actual[i],r)))throw Error('交接队列写后回读失败');
}
async function put(storage,locks,record){
 if(!storage?.get||!storage?.set||!locks?.request||!validPending(record))throw Error('学习器图片候选交接存储不可用');
 // Capture the validated JSON-only evidence before any asynchronous lock/read.
 const requested=JSON.parse(JSON.stringify(record));
 return locks.request(SESSION_LOCK,async()=>{
  const rows=(await readQueue(storage)).filter(x=>validPending(x));
  if(!validPending(requested))throw Error('候选已过期');
  if(rows.some(x=>x.token===requested.token))throw Error('交接令牌重复');
  if(rows.length>=MAX_PENDING)throw Error('交接队列已满，请先处理现有候选');
  await writeQueue(storage,[...rows,requested]);return requested.token;
 });
}
async function receive(storage,token,now=Date.now()){
 if(!storage?.get||!uuid(token))throw Error('交接令牌无效');
 const row=(await readQueue(storage)).find(x=>x.token===token);
 if(!row||!validPending(row,now))throw Error('候选不存在、已过期或证据已变化');
 return {...row};
}
async function accept(session,local,locks,token,now=Date.now()){
 if(!session?.get||!session?.set||!local?.get||!local?.set||!locks?.request)throw Error('候选归档存储不可用');
 return locks.request(SESSION_LOCK,async()=>{
  const row=await receive(session,token,Math.max(now,Date.now()));
  const saved=await locks.request(STORE_LOCK,async()=>{
   if(!validPending(row,Math.max(now,Date.now())))throw Error('候选已过期');
   const rows=savedRows((await local.get(STORE_KEY))[STORE_KEY]);
   if(!validPending(row,Math.max(now,Date.now())))throw Error('候选已过期');
   const old=rows.find(x=>x.candidateId===row.candidateId);
   if(old){if(!sameEvidence(old,row))throw Error('候选身份冲突，禁止覆盖');return old;}
   if(rows.length>=MAX_SAVED)throw Error('独立候选库已满，未覆盖旧记录');
   const accepted={candidateId:row.candidateId,createdAt:row.createdAt,acceptedAt:Math.max(now,Date.now(),row.createdAt),
    sourceOrigin:row.sourceOrigin,sourcePage:row.sourcePage,sourceTabId:row.sourceTabId,sourceDocumentId:row.sourceDocumentId,
    imageUrl:row.imageUrl,imageHost:row.imageHost,width:row.width,height:row.height,
    ...(row.provenance===undefined?{}:{provenance:row.provenance}),
    ...(row.detailCandidateUrl===undefined?{}:{detailCandidateUrl:row.detailCandidateUrl}),
    ...(row.cardStructure===undefined?{}:{cardStructure:cloneCardStructure(row.cardStructure)}),
    ...(row.manualContext===undefined?{}:{manualContext:{...row.manualContext}}),
    verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'received-unverified'};
   const next=[...rows,accepted];
   await local.set({[STORE_KEY]:next});
   const check=savedRows((await local.get(STORE_KEY))[STORE_KEY]);
   if(check.length!==next.length||next.some((r,i)=>!sameEvidence(r,check[i])||r.acceptedAt!==check[i].acceptedAt))
    throw Error('候选归档回读失败');
   return accepted;
  });
  await writeQueue(session,(await readQueue(session)).filter(x=>x.token!==token));
  return saved;
 });
}
async function reject(session,local,locks,token){
 if(!session?.get||!session?.set||!local?.get||!locks?.request||!uuid(token))throw Error('拒绝候选接口不可用');
 return locks.request(SESSION_LOCK,async()=>{
  const rows=await readQueue(session),row=rows.find(x=>x.token===token);
  if(!row)throw Error('候选不存在或已处理');
  return locks.request(STORE_LOCK,async()=>{
   const saved=savedRows((await local.get(STORE_KEY))[STORE_KEY]);
   if(saved.some(x=>x.candidateId===row.candidateId))throw Error('候选已归档；拒绝操作不会删除历史');
   await writeQueue(session,rows.filter(x=>x.token!==token));
   return {status:'rejected',candidateId:row.candidateId,productionImport:false};
  });
 });
}
// Exact URL grouping is a display projection only: preserve each observation,
// source, natural size and document identity; never assert byte equality.
function groupCandidates(raw){
 const rows=savedRows(raw),byUrl=new Map();
 for(const row of rows){
  let group=byUrl.get(row.imageUrl);
  if(!group){group={imageUrl:row.imageUrl,sourcePages:[],observations:[],dimensionConflict:false,verification:'UNVERIFIED',originalVerified:false};byUrl.set(row.imageUrl,group);}
  if(!group.sourcePages.includes(row.sourcePage))group.sourcePages.push(row.sourcePage);
  if(group.observations.some(x=>x.width!==row.width||x.height!==row.height))group.dimensionConflict=true;
  group.observations.push(row);
 }
 return [...byUrl.values()];
}
async function list(local){const raw=(await local.get(STORE_KEY))[STORE_KEY];return savedRows(raw);}
function exportRecord(row){
 if(!validSaved(row))throw Error('不能导出无效候选');
 return {schema:'jingsou-learner-image-candidate-1',productionImport:false,candidate:{...row,
  verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'received-unverified'}};
}

/* Two independent observations can propose a common card selector, never a complete executable rule. */
function reviewCardPair(a,b){
 if(!validSaved(a)||!validSaved(b)||a.candidateId===b.candidateId)throw Error('请选择两条已归档的不同候选');
 if(a.sourceOrigin!==b.sourceOrigin||a.sourcePage!==b.sourcePage||
    a.sourceDocumentId===b.sourceDocumentId||a.imageUrl===b.imageUrl||
    !a.detailCandidateUrl||!b.detailCandidateUrl||a.detailCandidateUrl===b.detailCandidateUrl)
  throw Error('需要同一结果页路径、两个独立文档、不同图片及详情链接');
 if(Boolean(a.manualContext)!==Boolean(b.manualContext))throw Error('两条样本的人工交接类型不同');
 if(a.manualContext&&(
    a.manualContext.engineId!==b.manualContext.engineId||
    a.manualContext.handoffId===b.manualContext.handoffId||
    !a.manualContext.structureSnapshotId||!b.manualContext.structureSnapshotId||
    a.manualContext.structureSnapshotId===b.manualContext.structureSnapshotId))
  throw Error('人工候选须来自同引擎的两次独立结构观察及交接');
 if(!a.cardStructure||!b.cardStructure)throw Error('缺少结果卡结构观察');
 const common=a.cardStructure.candidates.filter(x=>b.cardStructure.candidates.some(y=>
  x.selector===y.selector&&x.imageCount===y.imageCount&&x.linkCount===y.linkCount&&
  x.childCount===y.childCount&&x.imageCount===1&&x.linkCount===1));
 if(common.length!==1)throw Error(common.length?'存在多个共同结果卡候选，须人工缩小范围':'未得到一致且唯一的结果卡结构候选');
 return {schema:'jingsou-card-pair-review-1',version:1,status:'REVIEW_ONLY',productionImport:false,
  site:a.sourceOrigin,sourcePage:a.sourcePage,cardSelector:common[0].selector,
  samples:[a,b].map(r=>({candidateId:r.candidateId,sourceDocumentId:r.sourceDocumentId,imageUrl:r.imageUrl,
   detailCandidateUrl:r.detailCandidateUrl,...(r.manualContext?.structureSnapshotId?{structureSnapshotId:r.manualContext.structureSnapshotId}:{})})),
  missing:['title','link','cover','live-two-keyword-samples','negative-example-review']};
}
async function reviewSavedCardPair(local,ids){
 if(!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1])throw Error('请选择两条不同候选');
 const rows=await list(local);
 return reviewCardPair(...ids.map(id=>rows.find(r=>r.candidateId===id)));
}

// An exported pair is only an invitation to review. Re-derive it from the
// local ledger; never accept edited/imported selectors as proof or a rule.
async function readCardPairReview(local,text,site){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>65536)throw Error('双样本审核草稿超限');
 const raw=JSON.parse(text);
 if(!raw||raw.schema!=='jingsou-card-pair-review-1'||!Array.isArray(raw.samples)||raw.samples.length!==2||
    raw.samples.some(x=>!uuid(x?.candidateId)))throw Error('双样本审核草稿格式无效');
 const expected=await reviewSavedCardPair(local,raw.samples.map(x=>x.candidateId));
 // The export has a fixed field order. Reject altered or foreign evidence.
 if(JSON.stringify(raw)!==JSON.stringify(expected))throw Error('审核草稿与本地候选证据不一致');
 if(sourceUrl(site)!==site||new URL(site).origin!==expected.site)throw Error('审核草稿与所选站点不同源');
 return expected;
}

// The two live samples must actually contain distinct usable covers.
function verifyCardPairCovers(samples){
 if(!Array.isArray(samples)||samples.length!==2)throw Error('双样本封面回执缺失');
 for(const rows of samples){
  if(!Array.isArray(rows)||rows.length>200)throw Error('双样本封面回执无效');
  const links=new Set(),covers=new Set();
  for(const item of rows){
   if(!item||typeof item.url!=='string'||typeof item.cover!=='string'||!item.cover)continue;
   try{
    const url=new URL(item.url),cover=new URL(item.cover);
    if(!['http:','https:'].includes(url.protocol)||!['http:','https:'].includes(cover.protocol)||url.username||url.password||cover.username||cover.password)continue;
    links.add(url.href);covers.add(cover.href);
   }catch{}
  }
  if(links.size<2||covers.size<2)throw Error('每个实际搜索样本至少需要两个独立详情及有效不同封面');
 }
 return true;
}

// A pair records a concrete result-page path, not every page on an origin.
// URL query values are never persisted by this check. Path-based query
// templates cannot be inferred from two observations of the same path.
function verifyCardPairPages(review,urls){
 if(!review||review.schema!=='jingsou-card-pair-review-1'||review.status!=='REVIEW_ONLY'||review.productionImport!==false||
    sourceUrl(review.sourcePage)!==review.sourcePage||new URL(review.sourcePage).origin!==review.site||
    !Array.isArray(urls)||urls.length!==2||new Set(urls).size!==2||
    urls.some(url=>sourceUrl(url)!==review.sourcePage))
  throw Error('双样本审核与当前搜索模板的结果页路径不一致');
 return true;
}

const api={reviewCardPair,reviewSavedCardPair,readCardPairReview,verifyCardPairCovers,verifyCardPairPages,gallerySelection,matchesGallerySelection,storeGallerySelection,readGallerySelection,SESSION_KEY,STORE_KEY,TTL,make,put,receive,accept,reject,list,groupCandidates,validPending,validSaved,exportRecord};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.JingSouImageCandidateHandoff=api;
})(globalThis);
