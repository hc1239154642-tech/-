(function(root,factory){
 const identity=root?.JingSouIdentity||(typeof require==='function'?require('./identity.js'):null);
 const api=factory(identity);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ResourceBookmarkDispatch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Identity){
 'use strict';
 if(!Identity)throw Error('JingSouIdentity unavailable');
 const MAX_TARGETS=30,WAVE_SIZE=10;
 function validQuery(query){
  if(typeof query!=='string'||!query.trim()||query.length>512||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(query))return false;
  try{encodeURIComponent(query);return true;}catch{return false;}
 }
 function safeTargetUrl(value){
  if(typeof value!=='string'||!value||value.length>8192)return null;
  try{const u=new URL(value),host=u.hostname.toLowerCase().replace(/\.+$/,'');
   if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.lan')||host.endsWith('.home.arpa')||host.endsWith('.internal')||host.endsWith('.test')||host.endsWith('.invalid')||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host))return null;
   return u.href.length<=8192?u.href:null;
  }catch{return null;}
 }

 // Bind a public Google result to the exact selected bookmark origin and
 // keyword. The Google hostname alone is never proof of a source site.
 function validPreviewOrigin(origin,url,query){
  try{
   if(typeof origin!=='string'||!validQuery(query))return false;
   const site=new URL(origin),g=new URL(url);
   return site.origin===origin&&safeTargetUrl(origin+'/')===origin+'/'&&
    g.protocol==='https:'&&g.hostname==='www.google.com'&&!g.port&&!g.username&&!g.password&&!g.hash&&g.pathname==='/search'&&
    g.searchParams.getAll('q').length===1&&g.searchParams.get('q')==='site:'+site.hostname.toLowerCase().replace(/^www\./,'')+' '+query.trim();
  }catch{return false;}
 }
 function previewSnapshot(record,entries){
  if(!record||record.bookmarkSearch!==true||record.id!==record.searchTaskId||record.taskId!==record.searchTaskId||
    Identity.bookmarkSearchTaskId(record.searchTaskId)!==record.searchTaskId||!['partial','opened'].includes(record.status)||
    !validQuery(record.value)||!Number.isSafeInteger(record.completedAt)||record.completedAt<1||
    !Array.isArray(record.bookmarkTargets)||!record.bookmarkTargets.length||record.bookmarkTargets.length>MAX_TARGETS||
    !Array.isArray(entries)||!entries.length||entries.length>MAX_TARGETS)throw Error('定向快照任务身份无效');
  const known=new Map(),seen=new Set();
  for(const old of Array.from(record.bookmarkTargets)){
   if(!old||typeof old.bookmarkId!=='string'||known.has(old.bookmarkId)||old.targetRunId!==Identity.bookmarkTargetRunId(record.searchTaskId,old.bookmarkId))throw Error('定向快照目标身份无效');
   known.set(old.bookmarkId,old);
  }
  const targets=Array.from(entries,entry=>{
   const old=known.get(entry?.id);
   if(!old||seen.has(entry.id)||old.searchMode!=='google-site'||old.status!=='opened'||old.targetRunId!==entry.targetRunId||old.sourceOrigin!==entry.sourceOrigin||
      !validPreviewOrigin(entry.sourceOrigin,'https://www.google.com/search?q='+encodeURIComponent('site:'+new URL(entry.sourceOrigin).hostname.toLowerCase().replace(/^www\./,'')+' '+record.value.trim()),record.value)||
      !Array.isArray(entry.items)||!entry.items.length||entry.items.length>200)throw Error('定向快照目标或来源不一致');
   seen.add(entry.id);const urls=new Set();
   const items=Array.from(entry.items,item=>{
    if(!item||typeof item.url!=='string'||item.url.length>8192||safeTargetUrl(item.url)!==item.url||urls.has(item.url)||
       new URL(item.url).origin!==entry.sourceOrigin||new URL(item.url).hash||typeof item.title!=='string'||!item.title.trim()||item.title.length>512)throw Error('定向链接身份无效');
    urls.add(item.url);
    const ext=new URL(item.url).pathname.toLowerCase().match(/\.(pdf|pptx?|png|jpe?g|webp|gif|mp4|webm)$/)?.[1];
    const type=ext&&/^(png|jpe?g|webp|gif)$/.test(ext)?'image':ext&&/^pptx?$/.test(ext)?'ppt':ext&&/^(mp4|webm)$/.test(ext)?'film':'other';
    // Only link/title/derived type are durable. No raw page data, file bytes,
    // arbitrary cover, native sample, credential or document ID is retained.
    return {url:item.url,title:item.title,type,identifier:'',cover:null,...(ext?{metadata:{format:ext.toUpperCase()}}:{})};
   });
   return {id:entry.id,targetRunId:entry.targetRunId,sourceOrigin:entry.sourceOrigin,items};
  });
  const out={schema:1,searchTaskId:record.searchTaskId,query:record.value,createdAt:record.completedAt,targets};
  if(JSON.stringify(out).length>500000)throw Error('定向链接快照超出本地容量，未截断保存');
  return out;
 }
 function build(rows,query,selectionSignature,requestId,createdAt=Date.now()){
  if(!Array.isArray(rows)||!rows.length||rows.length>MAX_TARGETS)throw Error('书签搜索目标必须为1至30个');
  if(!validQuery(query))throw Error('关键词无效');
  if(typeof selectionSignature!=='string'||!selectionSignature||selectionSignature.length>8192)throw Error('书签选择签名无效');
  if(typeof requestId!=='string'||!requestId||requestId.length>128||!Number.isSafeInteger(createdAt)||createdAt<1)throw Error('搜索派发身份无效');
  const searchTaskId=Identity.bookmarkSearchTaskId(requestId),seen=new Set(),targets=Array.from(rows,row=>{
   if(!row||typeof row.id!=='string'||!row.id||row.id.length>512||seen.has(row.id))throw Error('书签目标身份重复或无效');
   seen.add(row.id);
   const native=row.searchMode==='native'&&row.status==='ready',fallback=row.searchMode==='google-site'&&row.status==='fallback';
   if(!native&&!fallback)throw Error('书签搜索模式与计划状态不匹配');
   const url=safeTargetUrl(row.url);if(!url)throw Error('书签搜索网址不安全');
   if(row.sourceOrigin!==undefined&&(!fallback||!validPreviewOrigin(row.sourceOrigin,url,query)))throw Error('定向搜索来源身份无效');
   return Object.freeze({id:row.id,targetRunId:Identity.bookmarkTargetRunId(searchTaskId,row.id),title:String(row.title||row.id).slice(0,180),url,searchMode:row.searchMode,status:row.status,...(row.sourceOrigin?{sourceOrigin:row.sourceOrigin}:{})});
  });
  return Object.freeze({schema:1,requestId,searchTaskId,query,selectionSignature,createdAt,targets:Object.freeze(targets)});
 }
 function matches(plan,rows,query,selectionSignature){
  try{
   if(!validPlan(plan)||query!==plan.query||selectionSignature!==plan.selectionSignature||!Array.isArray(rows)||!Array.isArray(plan.targets)||rows.length!==plan.targets.length)return false;
   return Array.from(rows).every((row,index)=>{const target=plan.targets[index];return row?.id===target.id&&target.targetRunId===Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)&&safeTargetUrl(row.url)===target.url&&row.searchMode===target.searchMode&&row.status===target.status&&row.sourceOrigin===target.sourceOrigin;});
  }catch{return false;}
 }
 function validPlan(plan){
  try{
   if(!plan||plan.schema!==1||typeof plan.requestId!=='string'||!plan.requestId||plan.requestId.length>90||
      plan.searchTaskId!==Identity.bookmarkSearchTaskId(plan.requestId)||!validQuery(plan.query)||
      typeof plan.selectionSignature!=='string'||!plan.selectionSignature||plan.selectionSignature.length>8192||
      !Number.isSafeInteger(plan.createdAt)||plan.createdAt<1||!Array.isArray(plan.targets)||!plan.targets.length||plan.targets.length>MAX_TARGETS)return false;
   const seen=new Set();
   return Array.from(plan.targets).every(target=>{
    if(!target||typeof target.id!=='string'||!target.id||target.id.length>512||seen.has(target.id)||
       target.targetRunId!==Identity.bookmarkTargetRunId(plan.searchTaskId,target.id)||
       typeof target.title!=='string'||!target.title||target.title.length>180||
       typeof target.url!=='string'||!target.url||safeTargetUrl(target.url)!==target.url)return false;
    seen.add(target.id);
    if(target.sourceOrigin!==undefined&&(target.searchMode!=='google-site'||!validPreviewOrigin(target.sourceOrigin,target.url,plan.query)))return false;
    return target.searchMode==='native'&&target.status==='ready'||target.searchMode==='google-site'&&target.status==='fallback';
   });
  }catch{return false;}
 }
 // Shared evidence contract for dispatch and subsequent collection admission.
 function validNativeItems(items){return Array.isArray(items)&&items.length>=2&&items.length<=200&&Array.from(items).every(item=>typeof item?.url==='string'&&safeTargetUrl(item.url)===item.url)&&new Set(items.map(item=>item.url)).size>=2;}
 async function dispatch(plan,{admit,execute,isCurrent=()=>true,concurrency=1,onSettled=()=>{}}={}){
  if(!validPlan(plan)||typeof admit!=='function'||typeof execute!=='function'||typeof isCurrent!=='function'||typeof onSettled!=='function'||!Number.isInteger(concurrency)||concurrency<1||concurrency>2)throw Error('书签搜索派发参数无效或计划身份无效');
  const results=new Array(plan.targets.length);let cursor=0,waveEnd=0,stopped=false,observerFailures=0;
  const notify=(outcome,target)=>{try{onSettled(outcome,target);}catch{observerFailures++;}};
  const stale=target=>({id:target.id,targetRunId:target.targetRunId,status:'stale',error:'搜索计划已变化'});
  const current=()=>{try{return isCurrent(plan)===true;}catch{return false;}};
  // Default retains the historical serial contract. Aggregate mode may use
  // the two existing shared FIFO slots; no independent network bypass.
  async function worker(){while(!stopped&&cursor<waveEnd){
   const index=cursor++,target=plan.targets[index];
   let outcome;
   if(!current()){outcome=stale(target);stopped=true;results[index]=outcome;notify(outcome,target);break;}
   try{
    const value=await admit(target,()=>{
     if(!current())throw Error('搜索计划已变化');
     return execute(target,plan);
    });
    if(!current()){outcome=stale(target);stopped=true;results[index]=outcome;notify(outcome,target);break;}
    const expectedStatus=target.searchMode==='native'?'verified':'opened';
    if(!value||value.dispatchStatus!==expectedStatus||value.searchTaskId!==plan.searchTaskId||
       value.targetRunId!==target.targetRunId||value.searchMode!==target.searchMode)
     throw Error('执行器回执与搜索任务、目标身份或搜索模式不匹配');
    if(target.searchMode==='native'){
     const sample=value.sample;
     if(!sample||sample.searchTaskId!==plan.searchTaskId||sample.targetRunId!==target.targetRunId||
        !Number.isSafeInteger(sample.id)||sample.id<0||typeof sample.documentId!=='string'||!sample.documentId||
        typeof sample.url!=='string'||safeTargetUrl(sample.url)!==sample.url||sample.url!==target.url||
        !validNativeItems(sample.items))
      throw Error('原生搜索执行器缺少与本次目标一致的独立文档级结果样本');
    }else if(value.sample!==undefined||!Number.isSafeInteger(value.tabId)||value.tabId<0)
     throw Error('Google site 定向打开回执缺少有效标签页身份或携带了原生采集样本');
    outcome={id:target.id,targetRunId:target.targetRunId,status:expectedStatus==='verified'?'completed':'opened',value};
   }catch(error){if(!current()){outcome=stale(target);stopped=true;}else outcome={id:target.id,targetRunId:target.targetRunId,status:'failed',error:String(error?.message||error).slice(0,180)};}
   results[index]=outcome;notify(outcome,target);
  }}
  // A target failure cannot cancel the other slot. Receipts are returned in
  // selection order even when the second target finishes first.
  // Every wave has at most ten targets, with a maximum of two admitted jobs.
  // Do not start a later wave until both workers in the current wave settle.
  // All waves retain the single task and its stable per-target identities.
  while(!stopped&&cursor<plan.targets.length){
   waveEnd=Math.min(cursor+WAVE_SIZE,plan.targets.length);
   await Promise.all(Array.from({length:Math.min(concurrency,waveEnd-cursor)},()=>worker()));
  }
  const ordered=results.filter(Boolean);
  return {requestId:plan.requestId,searchTaskId:plan.searchTaskId,total:plan.targets.length,
   completed:ordered.filter(x=>x.status==='completed').length,
   opened:ordered.filter(x=>x.status==='opened').length,
   failed:ordered.filter(x=>x.status==='failed').length,
   stopped:stopped||ordered.some(x=>x.status==='stale'),results:ordered,...(observerFailures?{observerFailures}:{})};
 }

 function historyReceipt(plan,result){
  if(!validPlan(plan)||!result||result.requestId!==plan.requestId||result.searchTaskId!==plan.searchTaskId||result.total!==plan.targets.length||!Array.isArray(result.results)||typeof result.stopped!=='boolean')throw Error('历史任务回执身份无效');
  const targets=new Map(plan.targets.map(t=>[t.id,t])),outcomes=new Map();
  for(const row of Array.from(result.results)){
   const t=targets.get(row?.id);
   if(!t||outcomes.has(t.id)||row.targetRunId!==t.targetRunId||!['completed','opened','failed','stale'].includes(row.status)||row.status==='completed'&&t.searchMode!=='native'||row.status==='opened'&&t.searchMode!=='google-site')throw Error('历史站点回执无效');
   outcomes.set(t.id,row);
  }
  if(!result.stopped&&(outcomes.size!==targets.size||result.results.some(x=>x.status==='stale')))throw Error('未取消任务缺少完整终态回执');
  const rows=plan.targets.map(t=>{
   const status=outcomes.get(t.id)?.status||'stale';
   return {id:t.id,targetRunId:t.targetRunId,title:t.title,url:t.url,searchMode:t.searchMode,status,errorCode:status==='failed'?'TARGET_FAILED':status==='stale'?'PLAN_STALE':''};
  });
  const completed=rows.filter(x=>x.status==='completed').length,opened=rows.filter(x=>x.status==='opened').length,failed=rows.filter(x=>x.status==='failed').length,stale=rows.some(x=>x.status==='stale');
  if(completed!==result.completed||opened!==result.opened||failed!==result.failed||stale!==result.stopped)throw Error('历史任务终态计数不一致');
  return {targets:rows,status:stale?'cancelled':failed?(completed||opened?'partial':'failed'):opened?(completed?'partial':'opened'):'completed'};
 }
 return Object.freeze({MAX_TARGETS,WAVE_SIZE,safeTargetUrl,validNativeItems,validPreviewOrigin,previewSnapshot,historyReceipt,build,matches,validPlan,dispatch});
});