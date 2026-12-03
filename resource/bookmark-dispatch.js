   if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.lan')||host.endsWith('.home.arpa')||host.endsWith('.internal')||host.endsWith('.test')||host.endsWith('.invalid')||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host))return null;
  const searchTaskId=Identity.bookmarkSearchTaskId(requestId),seen=new Set(),targets=rows.map(row=>{
  try{
   if(!plan||plan.schema!==1||plan.searchTaskId!==Identity.bookmarkSearchTaskId(plan.requestId)||query!==plan.query||selectionSignature!==plan.selectionSignature||!Array.isArray(rows)||!Array.isArray(plan.targets)||rows.length!==plan.targets.length)return false;
   return rows.every((row,index)=>{const target=plan.targets[index];return row?.id===target.id&&target.targetRunId===Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)&&safeTargetUrl(row.url)===target.url&&row.searchMode===target.searchMode&&row.status===target.status;});
  }catch{return false;}
 }
 function validPlan(plan){
  try{
   if(!plan||plan.schema!==1||typeof plan.requestId!=='string'||!plan.requestId||plan.requestId.length>90||
      plan.searchTaskId!==Identity.bookmarkSearchTaskId(plan.requestId)||typeof plan.query!=='string'||!plan.query.trim()||plan.query.length>512||
      typeof plan.selectionSignature!=='string'||!plan.selectionSignature||plan.selectionSignature.length>8192||
      !Number.isSafeInteger(plan.createdAt)||plan.createdAt<1||!Array.isArray(plan.targets)||!plan.targets.length||plan.targets.length>MAX_TARGETS)return false;
   const seen=new Set();
   return plan.targets.every(target=>{
    if(!target||typeof target.id!=='string'||!target.id||target.id.length>512||seen.has(target.id)||
       target.targetRunId!==Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)||
       typeof target.title!=='string'||!target.title||target.title.length>180||
       safeTargetUrl(target.url)!==target.url)return false;
    seen.add(target.id);
    return target.searchMode==='native'&&target.status==='ready'||target.searchMode==='google-site'&&target.status==='fallback';
   });
  }catch{return false;}
  if(!validPlan(plan)||typeof admit!=='function'||typeof execute!=='function'||typeof isCurrent!=='function')throw Error('书签搜索派发参数无效或计划身份无效');
    const expectedStatus=target.searchMode==='native'?'verified':'opened';
    if(!value||value.dispatchStatus!==expectedStatus||value.searchTaskId!==plan.searchTaskId||
       value.targetRunId!==target.targetRunId||value.searchMode!==target.searchMode)
     throw Error('执行器回执与搜索任务、目标身份或搜索模式不匹配');
    if(target.searchMode==='native'){
     const sample=value.sample;
     if(!sample||sample.searchTaskId!==plan.searchTaskId||sample.targetRunId!==target.targetRunId||
        !Number.isSafeInteger(sample.id)||sample.id<0||typeof sample.documentId!=='string'||!sample.documentId||
        typeof sample.url!=='string'||safeTargetUrl(sample.url)!==sample.url||
        !Array.isArray(sample.items)||sample.items.length<2||sample.items.length>200)
      throw Error('原生搜索执行器缺少有效的文档级结果样本');
    }else if(value.sample!==undefined||!Number.isSafeInteger(value.tabId)||value.tabId<0)
     throw Error('Google site 定向打开回执缺少有效标签页身份或携带了原生采集样本');
    results.push({id:target.id,targetRunId:target.targetRunId,status:expectedStatus==='verified'?'completed':'opened',value});
 return Object.freeze({MAX_TARGETS,safeTargetUrl,build,matches,validPlan,dispatch});