/* One-time, tab-bound handoff from a manual-only candidate to the learner. */
(function(root){
'use strict';
const KEY='jingsouManualVisualLearningHandoffsV1',LOCK='jingsou:manual-visual-learning-handoff:v1',TTL=5*60*1000,MAX_PENDING=8;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function httpsUrl(raw,label){if(typeof raw!=='string'||raw.length>8192)throw Error(label+' 地址无效');let u;try{u=new URL(raw);}catch{throw Error(label+' 地址无效');}if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error(label+' 仅允许已登记的 HTTPS 地址');return u.href;}
function normalizeLimits(raw){
 if(raw===undefined||raw===null)return {};
 if(typeof raw!=='object'||Array.isArray(raw))throw Error('学习交接限制结构无效');
 const allowed=new Set(['maxBytes','maxBytesExclusive','minWidth','minHeight','maxWidth','maxHeight','minWidthExclusive','minHeightExclusive','maxWidthExclusive','maxHeightExclusive','formats']),out={};
 for(const [key,value] of Object.entries(raw)){
  if(!allowed.has(key))throw Error('学习交接包含未知限制字段：'+key);
  if(key==='formats'){if(!Array.isArray(value)||value.length<1||value.length>12||value.some(x=>typeof x!=='string'||!/^[a-z0-9]{2,10}$/i.test(x))||new Set(value).size!==value.length)throw Error('学习交接文件格式限制无效');out.formats=value.slice();}
  else if(key==='maxBytes'&&value===null)out.maxBytes=null;
  else if(!Number.isSafeInteger(value)||value<=0)throw Error('学习交接数值限制无效：'+key);
  else out[key]=value;
 }
 return out;
}
const FIELDS='automatedCollection,automatedSubmit,automatedUpload,candidateId,createdAt,engineId,engineName,evidenceUrl,expiresAt,formalExecutorEligible,instruction,limits,officialTabId,schema,targetOrigin,targetUrl,token';
function validShape(row){
 try{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).sort().join(',')!==FIELDS||row.schema!=='jingsou-manual-learning-handoff-1')return false;
  if(!uuid(row.token)||!/^v4-[a-z0-9-]{1,64}$/i.test(row.candidateId||'')||row.engineId!==row.candidateId)return false;
  if(typeof row.engineName!=='string'||!row.engineName.trim()||row.engineName.length>120||typeof row.instruction!=='string'||!row.instruction.trim()||row.instruction.length>1200)return false;
  if(row.formalExecutorEligible!==false||row.automatedUpload!==false||row.automatedSubmit!==false||row.automatedCollection!==false)return false;
  if(!int(row.officialTabId,0,2147483647)||!int(row.createdAt,0,8640000000000000)||!int(row.expiresAt,row.createdAt+1,row.createdAt+TTL))return false;
  const target=httpsUrl(row.targetUrl,'官网'),evidence=httpsUrl(row.evidenceUrl,'证据');
  if(target!==row.targetUrl||evidence!==row.evidenceUrl||new URL(target).origin!==row.targetOrigin)return false;
  normalizeLimits(row.limits);return true;
 }catch{return false;}
}
function valid(row,now=Date.now()){return validShape(row)&&row.expiresAt>now&&row.createdAt<=now+5000;}
function create(handoff,officialTabId,now=Date.now()){
 if(!handoff||handoff.schema!=='jingsou-manual-handoff-2'||handoff.handoffType!=='manual-candidate'||handoff.action!=='OPEN_OFFICIAL_PAGE'||handoff.status!=='USER_ACTION_REQUIRED'||handoff.executionMode!=='MANUAL_ONLY'||handoff.formalExecutorEligible!==false||handoff.automatedUpload!==false||handoff.automatedSubmit!==false||handoff.automatedCollection!==false||handoff.requiresUserGesture!==true)throw Error('仅允许人工候选进入学习交接');
 if(!int(officialTabId,0,2147483647)||!int(now,0,8640000000000000))throw Error('人工学习目标标签身份无效');
 const targetUrl=httpsUrl(handoff.targetUrl,'官网'),evidenceUrl=httpsUrl(handoff.evidenceUrl,'证据');
 const row={schema:'jingsou-manual-learning-handoff-1',token:root.crypto.randomUUID(),candidateId:handoff.engineId,engineId:handoff.engineId,engineName:handoff.engineName,targetUrl,targetOrigin:new URL(targetUrl).origin,evidenceUrl,instruction:handoff.instruction,limits:normalizeLimits(handoff.limits),officialTabId,createdAt:now,expiresAt:now+TTL,formalExecutorEligible:false,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
 if(!valid(row,now))throw Error('人工学习交接内容无效');return Object.freeze(row);
}
// Compare complete validated queues, independent of storage object key order.
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));return value;}
const exact=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function queue(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>MAX_PENDING||raw.some(x=>!validShape(x))||new Set(raw.map(x=>x.token)).size!==raw.length)throw Error('人工学习交接队列无效或令牌重复，拒绝覆盖');
 return raw;
}
async function writeQueue(storage,next,message){
 await storage.set({[KEY]:next});
 const actual=(await storage.get(KEY))[KEY];
 if(!Array.isArray(actual)||!exact(queue(actual),next))throw Error(message);
}
function findRow(rows,token,officialTabId,now){
 const row=rows.find(x=>x.token===token);
 if(!row||!valid(row,now)||row.officialTabId!==officialTabId)throw Error('人工学习交接不存在、已过期或标签身份不匹配');
 return {...row,limits:normalizeLimits(row.limits)};
}
async function put(storage,locks,row,now=Date.now()){
 if(!storage?.get||!storage?.set||!locks?.request||!valid(row,now))throw Error('人工学习交接存储不可用');
 const requested={...row,limits:normalizeLimits(row.limits)};
 return locks.request(LOCK,async()=>{
  const live=queue((await storage.get(KEY))[KEY]).filter(x=>x.expiresAt>now);
  if(live.length>=MAX_PENDING)throw Error('人工学习交接队列已满，请先关闭或完成旧学习页');
  if(live.some(x=>x.token===requested.token))throw Error('人工学习交接令牌重复');
  await writeQueue(storage,[...live,requested],'人工学习交接写入回读失败');return requested.token;
 });
}
async function read(storage,token,officialTabId,now=Date.now()){
 if(!storage?.get||!uuid(token)||!int(officialTabId,0,2147483647))throw Error('人工学习交接令牌或标签身份无效');
 return findRow(queue((await storage.get(KEY))[KEY]),token,officialTabId,now);
}
async function consume(storage,locks,token,officialTabId,now=Date.now()){
 if(!storage?.get||!storage?.set||!locks?.request||!uuid(token)||!int(officialTabId,0,2147483647))throw Error('人工学习交接缺少一次性消费锁或身份无效');
 return locks.request(LOCK,async()=>{
  const rows=queue((await storage.get(KEY))[KEY]),row=findRow(rows,token,officialTabId,now);
  await writeQueue(storage,rows.filter(x=>x.token!==token),'人工学习交接一次性消费未确认');return row;
 });
}
async function discard(storage,locks,token){
 if(!storage?.get||!storage?.set||!locks?.request||!uuid(token))return false;
 return locks.request(LOCK,async()=>{
  const raw=(await storage.get(KEY))[KEY];if(raw===undefined)return true;
  const rows=queue(raw),next=rows.filter(x=>x.token!==token);
  await writeQueue(storage,next,'人工学习交接清理未确认');return true;
 });
}
const api=Object.freeze({KEY,LOCK,TTL,MAX_PENDING,create,put,read,consume,discard,valid});
if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouManualLearningBridge=api;
})(globalThis);
