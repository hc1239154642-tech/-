/* One-time handoff from the learner to an independent, non-production image-candidate ledger. */
(function(root){
'use strict';
const SESSION_KEY='jingsouLearnerImageHandoffV1';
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
function make(input,now=Date.now()){
 if(!input||typeof input!=='object'||!int(input.sourceTabId,0,2147483647)||
  typeof input.sourceDocumentId!=='string'||!input.sourceDocumentId||input.sourceDocumentId.length>180||
  !int(input.width,1,100000)||!int(input.height,1,100000)||!int(now,0,8640000000000000))throw Error('图片候选身份或自然尺寸无效');
 const page=sourceUrl(input.sourcePage),image=imageUrl(input.imageUrl);
 return {schema:1,candidateId:crypto.randomUUID(),token:crypto.randomUUID(),createdAt:now,expiresAt:now+TTL,
  sourceOrigin:new URL(page).origin,sourcePage:page,sourceTabId:input.sourceTabId,sourceDocumentId:input.sourceDocumentId,
  imageUrl:image,imageHost:new URL(image).hostname,width:input.width,height:input.height,
  verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'pending-handoff'};
}
function validPending(x,now=Date.now()){
 try{
  const keys='candidateId,createdAt,expiresAt,imageHost,imageUrl,height,license,originalVerified,schema,sourceDocumentId,sourceOrigin,sourcePage,sourceTabId,status,token,verification,width';
  if(!x||Object.keys(x).sort().join(',')!==keys.split(',').sort().join(',')||x.schema!==1||!uuid(x.candidateId)||!uuid(x.token)||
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
  const pending={...x,expiresAt:(x.acceptedAt||x.createdAt)+TTL,status:'pending-handoff'};
  if(!validSaved(x)||seen.has(x.candidateId))throw Error('学习器图片候选记录无效');
  seen.add(x.candidateId);return {...x};
 });
}
function validSaved(x){
 try{
  if(!x||Object.keys(x).sort().join(',')!=='acceptedAt,candidateId,createdAt,height,imageHost,imageUrl,license,originalVerified,sourceDocumentId,sourceOrigin,sourcePage,sourceTabId,status,verification,width'||
   !uuid(x.candidateId)||!int(x.createdAt,0,8640000000000000)||!int(x.acceptedAt,x.createdAt,8640000000000000)||
   !int(x.sourceTabId,0,2147483647)||typeof x.sourceDocumentId!=='string'||!x.sourceDocumentId||x.sourceDocumentId.length>180||
   !int(x.width,1,100000)||!int(x.height,1,100000)||x.verification!=='UNVERIFIED'||x.license!=='UNKNOWN'||x.originalVerified!==false||x.status!=='received-unverified')return false;
  const page=sourceUrl(x.sourcePage),image=imageUrl(x.imageUrl);
  return page===x.sourcePage&&new URL(page).origin===x.sourceOrigin&&image===x.imageUrl&&new URL(image).hostname===x.imageHost;
 }catch{return false;}
}
async function put(storage,locks,record){
 if(!storage?.get||!storage?.set||!locks?.request||!validPending(record))throw Error('学习器图片候选交接存储不可用');
 return locks.request(SESSION_LOCK,async()=>{
  const raw=(await storage.get(SESSION_KEY))[SESSION_KEY],rows=Array.isArray(raw)?raw.filter(x=>validPending(x)):raw===undefined?[]:(()=>{throw Error('交接队列损坏，禁止覆盖');})();
  if(rows.some(x=>x.token===record.token))throw Error('交接令牌重复');
  const next=[...rows,record].slice(-MAX_PENDING);
  await storage.set({[SESSION_KEY]:next});
  const actual=(await storage.get(SESSION_KEY))[SESSION_KEY];
  if(!Array.isArray(actual)||!actual.some(x=>x.token===record.token&&validPending(x)))throw Error('交接写入回读失败');
  return record.token;
 });
}
async function receive(storage,token,now=Date.now()){
 if(!storage?.get||!uuid(token))throw Error('交接令牌无效');
 const raw=(await storage.get(SESSION_KEY))[SESSION_KEY];
 if(!Array.isArray(raw)||raw.length>MAX_PENDING)throw Error('交接队列无效');
 const row=raw.find(x=>x?.token===token);
 if(!row||!validPending(row,now))throw Error('候选不存在、已过期或证据已变化');
 return {...row};
}
async function accept(session,local,locks,token,now=Date.now()){
 const row=await receive(session,token,now);
 if(!local?.get||!local?.set||!locks?.request)throw Error('候选归档存储不可用');
 const saved=await locks.request(STORE_LOCK,async()=>{
  const raw=(await local.get(STORE_KEY))[STORE_KEY],rows=savedRows(raw);
  const old=rows.find(x=>x.candidateId===row.candidateId);if(old)return old;
  if(rows.length>=MAX_SAVED)throw Error('独立候选库已满，未覆盖旧记录');
  const accepted={candidateId:row.candidateId,createdAt:row.createdAt,acceptedAt:now,
   sourceOrigin:row.sourceOrigin,sourcePage:row.sourcePage,sourceTabId:row.sourceTabId,sourceDocumentId:row.sourceDocumentId,
   imageUrl:row.imageUrl,imageHost:row.imageHost,width:row.width,height:row.height,
   verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'received-unverified'};
  const next=[...rows,accepted];
  await local.set({[STORE_KEY]:next});
  const check=savedRows((await local.get(STORE_KEY))[STORE_KEY]);
  if(!check.some(x=>x.candidateId===row.candidateId))throw Error('候选归档回读失败');
  return accepted;
 });
 await locks.request(SESSION_LOCK,async()=>{
  const raw=(await session.get(SESSION_KEY))[SESSION_KEY];
  if(!Array.isArray(raw))throw Error('交接队列变化，候选已归档但未清除一次性令牌');
  const next=raw.filter(x=>x?.token!==token);
  await session.set({[SESSION_KEY]:next});
  const actual=(await session.get(SESSION_KEY))[SESSION_KEY];
  if(!Array.isArray(actual)||actual.some(x=>x?.token===token))throw Error('一次性交接令牌清除未确认');
 });
 return saved;
}
async function list(local){const raw=(await local.get(STORE_KEY))[STORE_KEY];return savedRows(raw);}
function exportRecord(row){
 if(!validSaved(row))throw Error('不能导出无效候选');
 return {schema:'jingsou-learner-image-candidate-1',productionImport:false,candidate:{...row,
  verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'received-unverified'}};
}
const api={SESSION_KEY,STORE_KEY,TTL,make,put,receive,accept,list,validPending,validSaved,exportRecord};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.JingSouImageCandidateHandoff=api;
})(globalThis);
