/* JingSou v1.19.32: cautious adaptive multi-engine search scheduling.
 * Pure policy, no browser APIs. Use only bounded per-engine diagnostic evidence.
 * Never infer success from "tab opened"; no retries/bypassing sites.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouAdaptiveSearch=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MAX_DIRECT=3, MIN_DIRECT=1, DEFAULT_DIRECT=2, UPLOAD_LIMIT=1;
const HISTORY_MS=14*24*60*60*1000;
function clamp(value,min,max){return Math.min(max,Math.max(min,value));}
// M02.1: malformed or fractional concurrency settings must never stall the pool.
function initialConcurrency(value){return typeof value==="number"&&Number.isFinite(value)?clamp(Math.floor(value),MIN_DIRECT,MAX_DIRECT):DEFAULT_DIRECT;}
function normalize(entry){
 const count=Math.max(0,Number(entry?.count)||0);
 const diagnosis=String(entry?.diagnosis||"");
 const error=String(entry?.error||"");
 const status=String(entry?.status||"").toLowerCase();
 const text=(diagnosis+" "+error).toLowerCase();
 const human=/captcha|verification.required|human verification|login|登录|验证码|site_requires_verification/.test(text);
 const congestion=/timeout|timed out|throttl|rate.limit|429|503|502|page.load.timeout|err_.|network|unreachable|search_tab_removed|upload_not_confirmed|upload_failed|result_parse_empty|site_unreachable/i.test(text);
 if(/\b(?:TASK_CHANGED|SEARCH_TASK_CHANGED|TASK_INTERRUPTED|UPLOAD_CANCELLED|USER_STOPPED|RESULT_CONTEXT_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED)\b/i.test(diagnosis)||status==="cancelled"||status==="interrupted")return "neutral";
 if(human||diagnosis==="ACCESS_BLOCKED")return "site-blocked";
 if(status==="success"&&count>0)return "positive";
 if(status==="success"||status==="no-results"||status==="partial")return "neutral"; // a completed or partial run is not verified full success
 if(status==="failed"&&congestion)return "congestion";
 return "other-failure";
}
function usableLogs(logs,now=Date.now()){
 return (Array.isArray(logs)?logs:[])
  .filter(e=>e&&typeof e.engineId==="string"&&
    Number(e.createdAt)<=now&&Number(e.createdAt)>=now-HISTORY_MS)
  .sort((a,b)=>Number(b.createdAt)-Number(a.createdAt))
  .slice(0,120);
}
function evidence(logs,engineIds,now=Date.now()){
 const allowed=new Set(engineIds),perEngine=new Map();
 for(const entry of usableLogs(logs,now)){
  if(!allowed.has(entry.engineId))continue;
  const set=perEngine.get(entry.engineId)||[];
  if(set.length>=6)continue;
  set.push(normalize(entry));perEngine.set(entry.engineId,set);
 }
 const reports=engineIds.map(id=>{
  const events=perEngine.get(id)||[];
  return {id,events,positive:events.filter(x=>x==="positive").length,
    congestion:events.filter(x=>x==="congestion").length,
    blocked:events.filter(x=>x==="site-blocked").length};
 });
 const fragile=reports.filter(x=>x.congestion>=2).length;
 const healthy=reports.filter(x=>x.events.length>=4&&x.positive>=4&&x.congestion===0).length;
 const recentCongestion=reports.reduce((sum,x)=>sum+x.congestion,0);
 let directLimit=DEFAULT_DIRECT,reason="未有充分证据，保持保守 2 并发";
 if(fragile>=1||recentCongestion>=3){
  directLimit=MIN_DIRECT;reason="最近存在明显超时/上传失败，直接搜索降为 1 并发";
 }else if(reports.length>=3&&healthy>=3&&recentCongestion===0){
  directLimit=MAX_DIRECT;reason="至少三个引擎有充分成功证据，试探提升为 3 并发";
 }
 return {directLimit,uploadLimit:UPLOAD_LIMIT,reason,reports};
}
function order(engines,reports){
 const map=new Map(reports.map(x=>[x.id,x]));
 // Known fragile domains isolated behind robust direct searches. Preserve
 // source order for equal scores and never omit or blacklist any engine.
 return [...engines].map((engine,i)=>{
  const e=map.get(engine.id);
  const risk=e?e.congestion*3+e.blocked:0;
  return {engine,i,risk};
 }).sort((a,b)=>a.risk-b.risk||a.i-b.i).map(x=>x.engine);
}
function nextLimit(current,results,{max=MAX_DIRECT,min=MIN_DIRECT}={}){
 const recent=Array.isArray(results)?results:[];
 const harmful=recent.some(x=>x==="congestion");
 const positive=recent.filter(x=>x==="positive").length;
 if(harmful)return clamp(current-1,min,max);
 if(positive>=Math.max(2,current)&&recent.every(x=>x==="positive"))
  return clamp(current+1,min,max);
 return clamp(current,min,max);
}
async function runWaves(engines,{initialLimit=DEFAULT_DIRECT,onWave,onProgress}={}){
 const jobs=Array.isArray(engines)?engines:[];
 const completed=[];let cursor=0,limit=initialConcurrency(initialLimit);
 while(cursor<jobs.length){
  const batch=jobs.slice(cursor,cursor+limit);cursor+=batch.length;
  // Individual worker errors are isolated; other engines continue.
  const outcome=await Promise.all(batch.map(async engine=>{
   try{
    const result=await onWave(engine);
    return {engineId:engine.id,outcome:result?.outcome||"neutral",error:""};
   }catch(error){
    return {engineId:engine.id,outcome:"other-failure",
      error:String(error?.message||error).slice(0,180)};
   }
  }));
  completed.push(...outcome);
  const next=nextLimit(limit,outcome.map(x=>x.outcome));
  if(onProgress)await onProgress({completed:completed.length,total:jobs.length,
    previousLimit:limit,nextLimit:next,results:outcome});
  limit=next;
 }
 return {completed,finalLimit:limit};
}
// RC5.1: bounded sliding window. A slow first engine must not block the
// third engine after a fast second engine has finished. Upload concurrency is
// unaffected; only the direct-search pool uses this function.
async function runProgressive(engines,{initialLimit=DEFAULT_DIRECT,onWave,onProgress}={}){
 const jobs=Array.isArray(engines)?engines:[];
 if(typeof onWave!=="function")throw new TypeError("onWave is required");
 const completed=[];let cursor=0,active=0;
 let limit=initialConcurrency(initialLimit);
 let maxObservedConcurrency=0;
 return await new Promise(resolve=>{
  const pump=()=>{
   while(active<limit&&cursor<jobs.length){
    const engine=jobs[cursor++];
    active++;
    maxObservedConcurrency=Math.max(maxObservedConcurrency,active);
    void (async()=>{
      let outcome;
      try{
        const result=await onWave(engine);
        outcome={engineId:engine.id,outcome:result?.outcome||"neutral",error:""};
      }catch(error){
        outcome={engineId:engine.id,outcome:"other-failure",
          error:String(error?.message||error).slice(0,180)};
      }
      completed.push(outcome);
      const before=limit;
      const recent=completed.slice(-Math.max(2,limit)).map(x=>x.outcome);
      limit=nextLimit(limit,recent);
      try{
        if(onProgress)await onProgress({completed:completed.length,total:jobs.length,
          previousLimit:before,nextLimit:limit,results:[outcome]});
      }catch(error){
        // A display/storage update can fail independently of an engine result.
        // Continue remaining engines; the caller audits first-result delivery.
        console.warn("DIRECT_ENGINE_PROGRESS_FAILED",String(error?.code||"storage-failure").slice(0,50));
      }
      active--;
      pump();
    })();
   }
   if(!active&&cursor>=jobs.length)
     resolve({completed,finalLimit:limit,maxObservedConcurrency});
  };
  pump();
 });
}
return {MAX_DIRECT,MIN_DIRECT,DEFAULT_DIRECT,UPLOAD_LIMIT,normalize,usableLogs,evidence,order,nextLimit,runWaves,runProgressive};
});
