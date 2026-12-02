/* Selected-bookmark dispatch contract. Selection is immutable for one dispatch; no unselected row can enter the runner. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ResourceSearchDispatcher=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const MAX_QUERY=512,MAX_TARGETS=10;
 function safeUrl(value){
  if(typeof value!=='string'||!value||value.length>8192)return null;
  try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname)return null;return u;}catch{return null;}
 }
 function createRequest({plan,selectedIds,query,expectedQuery,selectionSignature,expectedSelectionSignature,taskId,maxTargets=MAX_TARGETS}){
  if(!Array.isArray(plan)||!plan.length)throw Error('搜索计划无效');
  if(typeof query!=='string'||!query.trim()||query.length>MAX_QUERY||query!==expectedQuery)throw Error('搜索关键词为空、超长或已变化');
  if(selectionSignature!==expectedSelectionSignature)throw Error('书签选择已变化，请重新生成搜索计划');
  if(typeof taskId!=='string'||! /^[a-zA-Z0-9:_-]{8,100}$/.test(taskId))throw Error('搜索任务身份无效');
  if(!Number.isInteger(maxTargets)||maxTargets<1||maxTargets>MAX_TARGETS)throw Error('搜索目标上限无效');
  const ids=selectedIds instanceof Set?[...selectedIds]:selectedIds;
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)throw Error('必须明确选择唯一的网站目标');
  const byId=new Map();
  for(const row of plan){
   if(!row||typeof row.id!=='string'||!row.id||byId.has(row.id))throw Error('搜索计划包含重复或无效站点身份');
   byId.set(row.id,row);
  }
  if(ids.length>maxTargets)throw Error('一次最多派发 '+maxTargets+' 个网站');
  if(ids.some(id=>!byId.has(id)))throw Error('选择中包含已失效的网站目标');
  const selected=new Set(ids);
  const targets=plan.filter(row=>selected.has(row.id)).map(row=>{
   const mode=row.searchMode||(row.status==='fallback'?'google-site':row.status==='ready'?'native':'');
   if(!['native','google-site'].includes(mode))throw Error('所选网站没有可执行搜索方式');
   if(mode==='native'&&row.status!=='ready'||mode==='google-site'&&row.status!=='fallback')throw Error('网站搜索能力标记与计划状态不一致');
   const url=safeUrl(row.url);if(!url)throw Error('网站搜索地址无效');
   return Object.freeze({id:row.id,title:String(row.title||row.id).slice(0,200),url:url.href,status:row.status,searchMode:mode,sourceUrl:typeof row.sourceUrl==='string'?row.sourceUrl:null});
  });
  return Object.freeze({version:1,taskId,query,targetCount:targets.length,targets:Object.freeze(targets)});
 }
 async function dispatch(request,{isCurrent=async()=>true,runNative,runFallback}={}){
  if(!request||request.version!==1||!Array.isArray(request.targets)||request.targets.length!==request.targetCount||typeof isCurrent!=='function'||typeof runNative!=='function'||typeof runFallback!=='function')throw Error('搜索派发请求无效');
  const results=[];let stopped=false;
  for(const row of request.targets){
   if(await isCurrent()!==true){stopped=true;results.push({id:row.id,title:row.title,status:'not-run',error:'搜索计划已变化'});continue;}
   try{
    const receipt=row.searchMode==='google-site'?await runFallback(row,request):await runNative(row,request);
    const proof=receipt?.status==='verified-complete'&&receipt?.evidence&&
      Number.isSafeInteger(receipt.evidence.resultCount)&&receipt.evidence.resultCount>0&&
      typeof receipt.evidence.documentId==='string'&&receipt.evidence.documentId.length>0;
    const opened=receipt?.status==='opened'&&Number.isInteger(receipt?.tabId);
    const status=proof?'completed':opened?'opened':'unverified';
    results.push({id:row.id,title:row.title,status,kind:row.searchMode,
      ...(status==='unverified'?{error:'搜索结果缺少可核验回执'}:{}),receipt:receipt??null});
   }catch(error){results.push({id:row.id,title:row.title,status:'failed',kind:row.searchMode,error:String(error?.message||error).slice(0,240)});}
  }
  return Object.freeze({taskId:request.taskId,results:Object.freeze(results),stopped});
 }
 return Object.freeze({MAX_QUERY,MAX_TARGETS,safeUrl,createRequest,dispatch});
});
