(function(root,factory){
 const identity=root?.JingSouIdentity||(typeof require==='function'?require('./identity.js'):null);
 const api=factory(identity);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ResourceBookmarkDispatch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Identity){
 'use strict';
 if(!Identity)throw Error('JingSouIdentity unavailable');
 const MAX_TARGETS=10;
 function safeTargetUrl(value){
  if(typeof value!=='string'||!value)return null;
  try{const u=new URL(value),host=u.hostname.toLowerCase().replace(/\.+$/,'');
   if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.lan')||host.endsWith('.home.arpa')||host.endsWith('.internal')||host.endsWith('.test')||host.endsWith('.invalid')||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host))return null;
   return u.href;
  }catch{return null;}
 }
 function build(rows,query,selectionSignature,requestId,createdAt=Date.now()){
  if(!Array.isArray(rows)||!rows.length||rows.length>MAX_TARGETS)throw Error('书签搜索目标必须为1至10个');
  if(typeof query!=='string'||!query.trim()||query.length>512)throw Error('关键词无效');
  if(typeof selectionSignature!=='string'||!selectionSignature||selectionSignature.length>8192)throw Error('书签选择签名无效');
  if(typeof requestId!=='string'||!requestId||requestId.length>128||!Number.isSafeInteger(createdAt)||createdAt<1)throw Error('搜索派发身份无效');
  const searchTaskId=Identity.bookmarkSearchTaskId(requestId),seen=new Set(),targets=Array.from(rows,row=>{
   if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||seen.has(row.id))throw Error('书签目标身份重复或无效');
   seen.add(row.id);
   const native=row.searchMode==='native'&&row.status==='ready',fallback=row.searchMode==='google-site'&&row.status==='fallback';
   if(!native&&!fallback)throw Error('书签搜索模式与计划状态不匹配');
   const url=safeTargetUrl(row.url);if(!url)throw Error('书签搜索网址不安全');
   return Object.freeze({id:row.id,targetRunId:Identity.bookmarkTargetRunId(searchTaskId,row.id),title:String(row.title||row.id).slice(0,180),url,searchMode:row.searchMode,status:row.status});
  });
  return Object.freeze({schema:1,requestId,searchTaskId,query,selectionSignature,createdAt,targets:Object.freeze(targets)});
 }
 function matches(plan,rows,query,selectionSignature){
  try{
   if(!validPlan(plan)||query!==plan.query||selectionSignature!==plan.selectionSignature||!Array.isArray(rows)||!Array.isArray(plan.targets)||rows.length!==plan.targets.length)return false;
   return Array.from(rows).every((row,index)=>{const target=plan.targets[index];return row?.id===target.id&&target.targetRunId===Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)&&safeTargetUrl(row.url)===target.url&&row.searchMode===target.searchMode&&row.status===target.status;});
  }catch{return false;}
 }
 function validPlan(plan){
  try{
   if(!plan||plan.schema!==1||typeof plan.requestId!=='string'||!plan.requestId||plan.requestId.length>90||
      plan.searchTaskId!==Identity.bookmarkSearchTaskId(plan.requestId)||typeof plan.query!=='string'||!plan.query.trim()||plan.query.length>512||
      typeof plan.selectionSignature!=='string'||!plan.selectionSignature||plan.selectionSignature.length>8192||
      !Number.isSafeInteger(plan.createdAt)||plan.createdAt<1||!Array.isArray(plan.targets)||!plan.targets.length||plan.targets.length>MAX_TARGETS)return false;
   const seen=new Set();
   return Array.from(plan.targets).every(target=>{
    if(!target||typeof target.id!=='string'||!target.id||target.id.length>512||seen.has(target.id)||
       target.targetRunId!==Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)||
       typeof target.title!=='string'||!target.title||target.title.length>180||
       typeof target.url!=='string'||!target.url||safeTargetUrl(target.url)!==target.url)return false;
    seen.add(target.id);
    return target.searchMode==='native'&&target.status==='ready'||target.searchMode==='google-site'&&target.status==='fallback';
   });
  }catch{return false;}
 }
 async function dispatch(plan,{admit,execute,isCurrent=()=>true}={}){
  if(!validPlan(plan)||typeof admit!=='function'||typeof execute!=='function'||typeof isCurrent!=='function')throw Error('书签搜索派发参数无效或计划身份无效');
  const results=[];
  const stale=target=>({id:target.id,targetRunId:target.targetRunId,status:'stale',error:'搜索计划已变化'});
  const current=()=>{try{return isCurrent(plan)===true;}catch{return false;}};
  for(const target of plan.targets){
   if(!current()){results.push(stale(target));break;}
   try{
    const value=await admit(target,()=>{
     if(!current())throw Error('搜索计划已变化');
     return execute(target,plan);
    });
    if(!current()){results.push(stale(target));break;}
    const expectedStatus=target.searchMode==='native'?'verified':'opened';
    if(!value||value.dispatchStatus!==expectedStatus||value.searchTaskId!==plan.searchTaskId||
       value.targetRunId!==target.targetRunId||value.searchMode!==target.searchMode)
     throw Error('执行器回执与搜索任务、目标身份或搜索模式不匹配');
    if(target.searchMode==='native'){
     const sample=value.sample;
     if(!sample||sample.searchTaskId!==plan.searchTaskId||sample.targetRunId!==target.targetRunId||
        !Number.isSafeInteger(sample.id)||sample.id<0||typeof sample.documentId!=='string'||!sample.documentId||
        typeof sample.url!=='string'||safeTargetUrl(sample.url)!==sample.url||sample.url!==target.url||
        !Array.isArray(sample.items)||sample.items.length<2||sample.items.length>200||
        !Array.from(sample.items).every(item=>typeof item?.url==='string'&&safeTargetUrl(item.url)===item.url)||
        new Set(sample.items.map(item=>item.url)).size<2)
      throw Error('原生搜索执行器缺少与本次目标一致的独立文档级结果样本');
    }else if(value.sample!==undefined||!Number.isSafeInteger(value.tabId)||value.tabId<0)
     throw Error('Google site 定向打开回执缺少有效标签页身份或携带了原生采集样本');
    results.push({id:target.id,targetRunId:target.targetRunId,status:expectedStatus==='verified'?'completed':'opened',value});
   }catch(error){if(!current()){results.push(stale(target));break;}results.push({id:target.id,targetRunId:target.targetRunId,status:'failed',error:String(error?.message||error).slice(0,180)});}
  }
  return {requestId:plan.requestId,searchTaskId:plan.searchTaskId,total:plan.targets.length,
   completed:results.filter(x=>x.status==='completed').length,
   opened:results.filter(x=>x.status==='opened').length,
   failed:results.filter(x=>x.status==='failed').length,
   stopped:results.some(x=>x.status==='stale'),results};
 }
 return Object.freeze({MAX_TARGETS,safeTargetUrl,build,matches,validPlan,dispatch});
});