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
 const count=typeof entry?.count==="number"&&Number.isFinite(entry.count)?Math.max(0,entry.count):0;
 const diagnosis=String(entry?.diagnosis||"");
 const error=String(entry?.error||"");
 const status=String(entry?.status||"").toLowerCase();
 const text=(diagnosis+" "+error).replace(/https?:\/\/[^\s"\x27<>]+/gi," ").replace(/data:image\/[^\s"\x27<>]+/gi," ").toLowerCase();
 const human=/captcha|verification.required|human verification|login|登录|验证码|site_requires_verification/.test(text);
 const congestion=/timeout|timed out|throttl|rate.limit|429|503|502|page.load.timeout|err_.|network|unreachable|search_tab_removed|upload_not_confirmed|upload_failed|result_parse_empty|site_unreachable/i.test(text);
 if(/\b(?:TASK_CHANGED|SEARCH_TASK_CHANGED|TASK_INTERRUPTED|UPLOAD_CANCELLED|USER_STOPPED|RESULT_CONTEXT_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED)\b/i.test(text)||status==="cancelled"||status==="interrupted")return "neutral";
 if(human||/\b(?:ACCESS_BLOCKED|ACCESS_DENIED|PERMISSION_REQUIRED)\b/i.test(text)||status==="verification-required")return "site-blocked";
 if(status==="success"&&count>0)return "positive";
 if(status==="success"||status==="no-results"||status==="partial")return "neutral"; // a completed or partial run is not verified full success
 if((status==="failed"&&congestion)||status==="site-unreachable")return "congestion";
 return "other-failure";
}
function usableLogs(logs,now=Date.now(),allowed=null){
 const seen=new Set();
 return (Array.isArray(logs)?logs:[])
  .filter(e=>e&&typeof e.engineId==="string"&&(!allowed||allowed.has(e.engineId))&&
    typeof e.createdAt==="number"&&Number.isFinite(e.createdAt)&&e.createdAt<=now&&e.createdAt>=now-HISTORY_MS&&
    ["success","no-results","partial","failed","cancelled","interrupted","verification-required","site-unreachable"].includes(e.status))
  .sort((a,b)=>b.createdAt-a.createdAt)
  .filter(e=>{if(typeof e.id!=="string"||!e.id)return true;if(seen.has(e.id))return false;seen.add(e.id);return true;})
  .slice(0,120);
}
function evidence(logs,engineIds,now=Date.now()){
 const allowed=new Set(engineIds),perEngine=new Map();
 for(const entry of usableLogs(logs,now,allowed)){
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
// V3: only terminal observations from the same browser and direct strategy
// influence initial scheduling. A duplicate/conflicting task is not evidence.
function verifiedEvidence(logs,engineIds,{now=Date.now(),browserFamily='unknown'}={}){
 const ids=new Set(engineIds),byTask=new Map(),ambiguous=new Set(),validKey=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,80}$/.test(x);
 const rows=Array.isArray(logs)?logs.slice(0,500):[];
 for(const row of rows){
  if(!row||!ids.has(row.engineId)||!validKey(row.taskId)||!validKey(row.id)||!Number.isFinite(row.createdAt)||row.createdAt>now||row.createdAt<now-HISTORY_MS||!['Chrome','Edge'].includes(browserFamily)||row.browserFamily!==browserFamily||row.searchStrategy!=='adaptive-direct'||row.stage==='RETRY'||row.stage==='batch-search')continue;
  const e=row.healthObservation;if(!e||e.version!=='m01-health-v1')continue;
  let kind=null;
  if(e.outcome==='success'&&e.failure==='none'&&e.code===''&&Number.isInteger(e.count)&&e.count>0&&e.count<=100000&&row.status==='success'&&row.count===e.count)kind='positive';
  else if(e.outcome==='failed'&&e.failure==='navigation'&&['PAGE_LOAD_TIMEOUT','PAGE_NAVIGATION_FAILED','SITE_UNREACHABLE','NETWORK_ERROR','RATE_LIMITED','PINTEREST_NAVIGATION_TIMEOUT','KEYWORD_RETRY_NAVIGATION_TIMEOUT'].includes(e.code)&&row.status==='failed'&&e.count===0)kind='congestion';
  else if(e.outcome==='blocked'&&e.failure==='blocked'&&e.count===0)kind='site-blocked';
  else if(['partial','empty','cancelled'].includes(e.outcome))kind='neutral';
  else if(e.outcome==='failed'&&e.count===0)kind='other-failure';
  if(!kind)continue;
  const key=JSON.stringify([row.taskId,row.engineId]),prev=byTask.get(key);
  if(prev){if(prev.id!==row.id||prev.kind!==kind||prev.at!==row.createdAt)ambiguous.add(key);continue;}
  byTask.set(key,{id:row.id,kind,at:row.createdAt,engineId:row.engineId});
 }
 const groups=new Map();for(const [key,row] of [...byTask].sort((a,b)=>b[1].at-a[1].at)){if(ambiguous.has(key))continue;const group=groups.get(row.engineId)||[];if(group.length<6){group.push(row.kind);groups.set(row.engineId,group);}}
 const reports=engineIds.map(id=>{const events=groups.get(id)||[];return {id,events,positive:events.filter(x=>x==='positive').length,congestion:events.filter(x=>x==='congestion').length,blocked:events.filter(x=>x==='site-blocked').length};});
 const total=reports.reduce((n,x)=>n+x.congestion,0),blocked=reports.some(x=>x.blocked>0),healthy=reports.filter(x=>x.events.length>=4&&x.events.every(e=>e==='positive')).length;
 let directLimit=DEFAULT_DIRECT,reason='同浏览器直搜终态证据不足，保持 2 并发';
 if(reports.some(x=>x.congestion>=2)||total>=3){directLimit=MIN_DIRECT;reason='已核验多次导航或网络失败，直搜降为 1 并发';}
 else if(healthy>=3&&total===0&&!blocked){directLimit=MAX_DIRECT;reason='三个以上引擎各有至少四次完整命中，直搜试探 3 并发';}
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
async function runProgressive(engines,{initialLimit=DEFAULT_DIRECT,onWave,onProgress,domainKey=()=>null,isCurrent=()=>true}={}){
 const jobs=Array.isArray(engines)?engines:[];
 if(typeof onWave!=="function")throw new TypeError("onWave is required");
 const completed=[],skipped=[],pending=jobs.map(engine=>({engine,key:domainKey(engine)||null}));
 const domains=new Set();let active=0;
 let limit=initialConcurrency(initialLimit);
 let maxObservedConcurrency=0,positiveStreak=0;
 let progressQueue=Promise.resolve(),finishing=false;
 return await new Promise(resolve=>{
  const pump=()=>{
   if(!isCurrent())skipped.push(...pending.splice(0).map(x=>x.engine.id));
   while(active<limit&&pending.length&&isCurrent()){
    const index=pending.findIndex(x=>!x.key||!domains.has(x.key));
    if(index<0)break;
    const {engine,key}=pending.splice(index,1)[0];
    if(key)domains.add(key);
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
      // Each completion affects the controller once; reset success credit on
      // any non-positive result. Old congestion must not be replayed.
      if(outcome.outcome==="congestion"){limit=nextLimit(limit,["congestion"]);positiveStreak=0;}
      else if(outcome.outcome==="positive"){
        positiveStreak++;
        if(positiveStreak>=Math.max(2,limit)){limit=nextLimit(limit,Array(positiveStreak).fill("positive"));positiveStreak=0;}
      }else positiveStreak=0;
      const progress={completed:completed.length,total:jobs.length,previousLimit:before,nextLimit:limit,results:[outcome]};
      if(onProgress)progressQueue=progressQueue.then(()=>onProgress(progress)).catch(()=>{console.warn("DIRECT_ENGINE_PROGRESS_FAILED");});
      // Progress delivery is serialized independently of network slots.
      if(key)domains.delete(key);
      active--;
      pump();
    })();
   }
   if(!isCurrent())skipped.push(...pending.splice(0).map(x=>x.engine.id));
   if(!active&&!pending.length&&!finishing){
     finishing=true;
     void progressQueue.then(()=>resolve({completed,finalLimit:limit,maxObservedConcurrency,skipped,stopped:skipped.length>0||!isCurrent()}));
   }
  };
  pump();
 });
}

const MAX_MANAGED=6,DEFAULT_MANAGED=4;
const DEFAULT_KIND_LIMITS=Object.freeze({keyword:3,upload:1});
function managedConcurrency(value,fallback=DEFAULT_MANAGED){const n=Number(value);return Number.isFinite(n)?clamp(Math.floor(n),1,MAX_MANAGED):fallback;}
function managedKind(kind){return kind==="upload"?"upload":"keyword";}
function readKindCaps(source,fallback=DEFAULT_KIND_LIMITS){
 const value=source&&typeof source==="object"?source:{};
 return {keyword:managedConcurrency(value.keyword,fallback.keyword),upload:managedConcurrency(value.upload,fallback.upload)};
}
async function runManaged(jobs,{maxConcurrency=DEFAULT_MANAGED,getMaxConcurrency=null,kindMaxConcurrency=DEFAULT_KIND_LIMITS,getKindMaxConcurrency=null,initialKindConcurrency=null,initialLimit=null,onProgress,registerWake=null,isCurrent=()=>true}={}){
 if(typeof isCurrent!=="function")throw new TypeError("isCurrent must be a function");
 let maximum=managedConcurrency(maxConcurrency);
 let configuredKinds=readKindCaps(kindMaxConcurrency);
 const initial=clamp(initialLimit==null?maximum:managedConcurrency(initialLimit,maximum),1,maximum);
 const pending=(Array.isArray(jobs)?jobs:[]).map((job,index)=>({...job,index,kind:managedKind(job.kind),key:typeof job.domainKey==="string"&&job.domainKey?job.domainKey:null,priority:Number.isFinite(job.priority)?job.priority:0,waitTicks:0}));
 const completed=[],skipped=[],domains=new Set(),activeByKind={keyword:0,upload:0};
 const adaptiveKinds=readKindCaps(initialKindConcurrency,configuredKinds);
 const kindPositive={keyword:0,upload:0};
 let active=0,limit=initial,globalPositive=0,maxObservedConcurrency=0,finishing=false,progressQueue=Promise.resolve(),lastStartedKind="upload";
 const snapshotKindLimits=()=>({keyword:Math.min(configuredKinds.keyword,adaptiveKinds.keyword),upload:Math.min(configuredKinds.upload,adaptiveKinds.upload)});
 return await new Promise(resolve=>{
  const pump=()=>{
   if(typeof getMaxConcurrency==="function"){maximum=managedConcurrency(getMaxConcurrency(),maximum);limit=Math.min(limit,maximum);}
   if(typeof getKindMaxConcurrency==="function"){
    const nextKinds=readKindCaps(getKindMaxConcurrency(),configuredKinds);
    for(const kind of ["keyword","upload"]){
     if(nextKinds[kind]>configuredKinds[kind])adaptiveKinds[kind]=nextKinds[kind];
     else adaptiveKinds[kind]=Math.min(adaptiveKinds[kind],nextKinds[kind]);
    }
    configuredKinds=nextKinds;
   }
   for(const kind of ["keyword","upload"])adaptiveKinds[kind]=Math.min(adaptiveKinds[kind],configuredKinds[kind]);
   if(!isCurrent())skipped.push(...pending.splice(0).map(x=>x.engine?.id||""));
   while(active<Math.min(limit,maximum)&&pending.length&&isCurrent()){
    const caps=snapshotKindLimits();
    for(const job of pending)job.waitTicks++;
    const candidates=pending.map((job,index)=>({job,index,score:job.priority+Math.min(20,Math.floor(job.waitTicks/3))}))
      .filter(x=>activeByKind[x.job.kind]<caps[x.job.kind]&&(!x.job.key||!domains.has(x.job.key)));
    if(!candidates.length)break;
    candidates.sort((a,b)=>b.score-a.score||
      Number(a.job.kind===lastStartedKind)-Number(b.job.kind===lastStartedKind)||
      a.job.index-b.job.index);
    const {job}=candidates[0],index=pending.indexOf(job);
    pending.splice(index,1);if(job.key)domains.add(job.key);
    active++;activeByKind[job.kind]++;lastStartedKind=job.kind;
    maxObservedConcurrency=Math.max(maxObservedConcurrency,active);
    void(async()=>{
     let outcome;
     try{const value=await job.run();outcome={engineId:job.engine?.id||"",kind:job.kind,outcome:value?.outcome||"neutral",globalCongestion:value?.globalCongestion===true,error:""};}
     catch(error){const message=String(error?.message||error);outcome={engineId:job.engine?.id||"",kind:job.kind,outcome:normalize({status:"failed",error:message}),globalCongestion:false,error:message.slice(0,180),...safeErrorReceipt(error)};}
     completed.push(outcome);const before=limit;
     if(outcome.globalCongestion){limit=Math.max(1,limit-1);globalPositive=0;}
     else if(outcome.outcome==="congestion"){adaptiveKinds[job.kind]=Math.max(1,adaptiveKinds[job.kind]-1);kindPositive[job.kind]=0;globalPositive=0;}
     else if(outcome.outcome==="positive"){
      kindPositive[job.kind]++;
      if(kindPositive[job.kind]>=Math.max(2,adaptiveKinds[job.kind])){
       adaptiveKinds[job.kind]=Math.min(configuredKinds[job.kind],adaptiveKinds[job.kind]+1);kindPositive[job.kind]=0;
      }
      globalPositive++;
      if(globalPositive>=Math.max(2,limit)){limit=Math.min(maximum,limit+1);globalPositive=0;}
     }else{kindPositive[job.kind]=0;globalPositive=0;}
     const progress={completed:completed.length,total:jobs.length,previousLimit:before,nextLimit:limit,active:active-1,maximum,maxObservedConcurrency,activeByKind:{...activeByKind,[job.kind]:activeByKind[job.kind]-1},kindLimits:snapshotKindLimits(),results:[outcome]};
     if(onProgress)progressQueue=progressQueue.then(()=>onProgress(progress)).catch(()=>{console.warn("ENGINE_MANAGER_PROGRESS_FAILED");});
     if(job.key)domains.delete(job.key);activeByKind[job.kind]--;active--;pump();
    })();
   }
   if(!isCurrent())skipped.push(...pending.splice(0).map(x=>x.engine?.id||""));
   if(!active&&!pending.length&&!finishing){finishing=true;void progressQueue.then(()=>resolve({completed,skipped,finalLimit:limit,maximum,maxObservedConcurrency,kindLimits:snapshotKindLimits(),stopped:skipped.length>0||!isCurrent()}));}
  };
  if(typeof registerWake==="function")registerWake(pump);
  pump();
 });
}


function safeErrorReceipt(error){
 const code=String(error?.code||"").toUpperCase();
 const errorCode=/^[A-Z][A-Z0-9_]{2,60}$/.test(code)?code:"";
 const allowed=new Set(["runtime-version","run-id","runtime-state","runtime-updated-at","manager-state","manager-identity","evidence-refs","attempt-history","result-evidence-refs"]);
 const errorDetails=Array.isArray(error?.details)
  ?[...new Set(error.details.filter(value=>typeof value==="string"&&allowed.has(value)))].slice(0,12):[];
 return {errorCode,errorDetails};
}
function createGlobalManager({maxConcurrency=DEFAULT_MANAGED,kindMaxConcurrency=DEFAULT_KIND_LIMITS}={}){
 let maximum=managedConcurrency(maxConcurrency),configuredMaximum=maximum,configuredKinds=readKindCaps(kindMaxConcurrency),adaptiveKinds={...configuredKinds};
 const pending=[],tasks=new Map(),domains=new Set(),activeSerialKeys=new Set(),activeJobs=new Set(),enginePriorities=new Map(),activeByKind={keyword:0,upload:0};
 const telemetry={started:0,completed:0,failed:0,cancelled:0,rateLimited:0,timeouts:0,resourcePressureEvents:0,queueWaitMsTotal:0,runMsTotal:0,maxQueueWaitMs:0,maxRunMs:0,lastError:"",lastOutcomeAt:0};
 let longTaskCount=0,longTaskDurationMs=0,longTaskObserver="unsupported";const longTaskTimes=[];
 try{
  if(typeof PerformanceObserver==="function"&&Array.isArray(PerformanceObserver.supportedEntryTypes)&&PerformanceObserver.supportedEntryTypes.includes("longtask")){
   const observer=new PerformanceObserver(list=>{for(const entry of list.getEntries()){longTaskCount++;longTaskDurationMs+=Math.max(0,Number(entry.duration)||0);longTaskTimes.push(Date.now());}});
   observer.observe({type:"longtask",buffered:true});longTaskObserver="observing";
  }
 }catch{longTaskObserver="unavailable";}
 const readResourceSignals=()=>{
  let heap=null;try{const memory=globalThis.performance?.memory;if(memory&&Number.isFinite(memory.usedJSHeapSize)&&Number.isFinite(memory.jsHeapSizeLimit))heap={usedBytes:memory.usedJSHeapSize,limitBytes:memory.jsHeapSizeLimit,source:"non-standard performance.memory"};}catch{}
  const now=Date.now();while(longTaskTimes.length&&now-longTaskTimes[0]>30000)longTaskTimes.shift();
  return {cpuUsage:null,heap,heapRatio:heap?heap.usedBytes/Math.max(1,heap.limitBytes):null,longTaskObserver,longTaskCount,longTaskDurationMs,recentLongTaskCount:longTaskTimes.length,
   unavailable:["CPU utilization is not exposed reliably in this service-worker context",...(heap?[]:["performance.memory unavailable"]),...(longTaskObserver==="observing"?[]:["longtask PerformanceObserver unavailable"])]};
 };
 let active=0,sequence=0,lastTaskKey="",maxObservedConcurrency=0,globalPositive=0;const kindPositive={keyword:0,upload:0};
 const hasGeneration=generation=>(typeof generation==="number"&&Number.isSafeInteger(generation)&&generation>=0)||(typeof generation==="string"&&Number.isSafeInteger(Number(generation))&&Number(generation)>=0&&String(Number(generation))===generation);
 const taskKey=(id,generation)=>JSON.stringify([id,Number(generation)]);
 const kindLimits=()=>({keyword:Math.min(configuredKinds.keyword,adaptiveKinds.keyword),upload:Math.min(configuredKinds.upload,adaptiveKinds.upload)});
 const taskFor=(id,g)=>hasGeneration(g)?tasks.get(taskKey(id,g)):undefined;
 const taskCurrent=task=>{
  if(task.currentCheckFailed)return false;
  try{return task.externalCurrent()===true;}
  catch(error){task.currentCheckFailed=true;task.currentCheckError=String(error?.message||error).slice(0,160);telemetry.lastError="TASK_CURRENT_CHECK_FAILED:"+task.currentCheckError;return false;}
 };
 const finish=task=>{
  if(task.finished||task.groupOpen||task.pendingCount||task.activeCount)return;
  task.finished=true;
  const result={taskId:task.taskId,generation:task.generation,completed:task.completed,skipped:task.skipped,
   finalLimit:maximum,maximum,maxObservedConcurrency,kindLimits:kindLimits(),stopped:task.cancelled||task.skipped.length>0||!taskCurrent(task),currentCheckError:task.currentCheckError||""};
  void task.progressQueue.then(()=>task.resolve(result));
  if(tasks.size>256){for(const [key,row] of tasks){if(row.finished&&key!==task.key){tasks.delete(key);break;}}}
 };
 const pump=()=>{
  for(const task of tasks.values()){
   if(task.finished)continue;
   const current=taskCurrent(task);
   if(task.cancelled||!current){
    task.cancelled=task.cancelled||!current;if(task.cancelled)task.groupOpen=false;
    for(let i=pending.length-1;i>=0;i--)if(pending[i].task===task){const job=pending.splice(i,1)[0];task.pendingCount--;task.skipped.push(job.engine?.id||"");if(typeof job.resolve==="function")job.resolve({outcome:"skipped",reason:"task-not-current"});}
   }
  }
  while(active<maximum&&pending.length){
   const caps=kindLimits();
   for(const job of pending)job.waitTicks++;
   const laneHeads=new Map();for(const queued of pending)if(queued.serialKey){const previous=laneHeads.get(queued.serialKey);if(previous===undefined||queued.sequence<previous)laneHeads.set(queued.serialKey,queued.sequence);}
   const candidates=pending.map((job,index)=>({job,index,score:job.priority+Math.min(20,Math.floor(job.waitTicks/3))}))
    .filter(x=>!x.job.task.paused&&!x.job.task.cancelled&&!x.job.paused&&taskCurrent(x.job.task)&&activeByKind[x.job.kind]<caps[x.job.kind]&&(!x.job.domainKey||!domains.has(x.job.domainKey))&&(!x.job.serialKey||(!activeSerialKeys.has(x.job.serialKey)&&laneHeads.get(x.job.serialKey)===x.job.sequence)));
   if(!candidates.length)break;
   candidates.sort((a,b)=>b.score-a.score||Number(a.job.task.key===lastTaskKey)-Number(b.job.task.key===lastTaskKey)||a.job.sequence-b.job.sequence);
   const job=candidates[0].job,at=pending.indexOf(job);pending.splice(at,1);
   const task=job.task;task.pendingCount--;task.activeCount++;activeJobs.add(job);if(job.domainKey)domains.add(job.domainKey);if(job.serialKey)activeSerialKeys.add(job.serialKey);
   active++;activeByKind[job.kind]++;lastTaskKey=task.key;maxObservedConcurrency=Math.max(maxObservedConcurrency,active);
   const runStartedAt=Date.now(),queueWaitMs=Math.max(0,runStartedAt-(job.queuedAt||runStartedAt));
   telemetry.started++;telemetry.queueWaitMsTotal+=queueWaitMs;telemetry.maxQueueWaitMs=Math.max(telemetry.maxQueueWaitMs,queueWaitMs);
   void(async()=>{
    let outcome,checkpointed=false;
    const cancelled=()=>task.cancelled||job.cancelled===true||!taskCurrent(task);
    const safePoint=checkpoint=>{
     if(cancelled())throw Object.assign(Error("TASK_CANCELLED"),{code:"TASK_CANCELLED"});
     if(task.paused||job.paused===true||job.pauseRequested===true){
      const error=Error("MANAGER_SAFE_CHECKPOINT");error.code="MANAGER_SAFE_CHECKPOINT";error.checkpoint=checkpoint??job.checkpoint??null;throw error;
     }
     return false;
    };
    try{
     const value=await job.run({isCancelled:cancelled,isCurrent:()=>!cancelled(),isPaused:()=>task.paused||job.paused===true||job.pauseRequested===true||cancelled(),safePoint,checkpoint:job.checkpoint??null});
     if(cancelled())throw Object.assign(Error("TASK_CANCELLED"),{code:"TASK_CANCELLED"});
     outcome={engineId:job.engine?.id||"",kind:job.kind,outcome:value?.outcome||"neutral",globalCongestion:value?.globalCongestion===true,error:""};
    }catch(error){
     if(error?.code==="MANAGER_SAFE_CHECKPOINT"&&!cancelled()){
      job.checkpoint=error.checkpoint??job.checkpoint??null;job.paused=job.pauseRequested===true;job.pauseRequested=false;
      task.pendingCount++;pending.push(job);checkpointed=true;
     }else{
      const message=String(error?.message||error);
      outcome={engineId:job.engine?.id||"",kind:job.kind,outcome:cancelled()?"cancelled":normalize({status:"failed",error:message}),globalCongestion:false,error:message.slice(0,180),...safeErrorReceipt(error)};
     }
    }
    if(checkpointed){
     if(job.domainKey)domains.delete(job.domainKey);if(job.serialKey)activeSerialKeys.delete(job.serialKey);activeJobs.delete(job);activeByKind[job.kind]--;active--;task.activeCount--;
     pump();return;
    }
    const resourceSignals=readResourceSignals();
    const resourcePressure=(resourceSignals.heapRatio!==null&&resourceSignals.heapRatio>=0.85)||resourceSignals.recentLongTaskCount>=3;
    if(resourcePressure){outcome.globalCongestion=true;telemetry.resourcePressureEvents=(telemetry.resourcePressureEvents||0)+1;}
    task.completed.push(outcome);if(typeof job.resolve==="function")job.resolve(outcome);
    if(outcome.outcome==="cancelled")telemetry.cancelled++;else if(outcome.error){telemetry.failed++;telemetry.lastError=outcome.error;}
    else telemetry.completed++;
    if(/\b429\b|rate.?limit|too many requests/i.test(outcome.error||""))telemetry.rateLimited++;
    if(/timeout|timed out|ERR_TIMED_OUT/i.test(outcome.error||""))telemetry.timeouts++;
    telemetry.lastOutcomeAt=Date.now();
    const previousLimit=maximum;
    if(outcome.globalCongestion){maximum=Math.max(1,maximum-1);globalPositive=0;kindPositive[job.kind]=0;}
    else if(outcome.outcome==="congestion"){adaptiveKinds[job.kind]=Math.max(1,adaptiveKinds[job.kind]-1);globalPositive=0;kindPositive[job.kind]=0;}
    else if(outcome.outcome==="positive"){
     kindPositive[job.kind]++;if(kindPositive[job.kind]>=Math.max(2,adaptiveKinds[job.kind])){adaptiveKinds[job.kind]=Math.min(configuredKinds[job.kind],adaptiveKinds[job.kind]+1);kindPositive[job.kind]=0;}
     globalPositive++;if(globalPositive>=Math.max(2,maximum)){maximum=Math.min(configuredMaximum,maximum+1);globalPositive=0;}
    }else{globalPositive=0;kindPositive[job.kind]=0;}
    const progress={completed:task.completed.length,total:task.total,previousLimit,nextLimit:maximum,active:Math.max(0,active-1),maximum,maxObservedConcurrency,
     activeByKind:{...activeByKind,[job.kind]:Math.max(0,activeByKind[job.kind]-1)},kindLimits:kindLimits(),results:[outcome]};
    if(task.onProgress)task.progressQueue=task.progressQueue.then(()=>task.onProgress(progress)).catch(()=>{});
    if(job.domainKey)domains.delete(job.domainKey);if(job.serialKey)activeSerialKeys.delete(job.serialKey);activeJobs.delete(job);activeByKind[job.kind]--;active--;task.activeCount--;
    const runMs=Math.max(0,Date.now()-runStartedAt);telemetry.runMsTotal+=runMs;telemetry.maxRunMs=Math.max(telemetry.maxRunMs,runMs);
    finish(task);pump();
   })();
  }
  for(const task of tasks.values())finish(task);
 };
 function enqueueTask({taskId,generation,jobs,onProgress,isCurrent=()=>true,initialKindConcurrency=null}={}){
  if(typeof taskId!=="string"||!taskId||!hasGeneration(generation)||typeof isCurrent!=="function"||!Array.isArray(jobs))throw Error("GLOBAL_MANAGER_TASK_INVALID");
  const key=taskKey(taskId,generation);if(tasks.has(key))throw Error("GLOBAL_MANAGER_TASK_DUPLICATE");
  if(jobs.some(row=>!row||typeof row.run!=="function"))throw Error("GLOBAL_MANAGER_JOB_INVALID");
  let resolve;const promise=new Promise(r=>resolve=r);
  const task={key,taskId,generation:Number(generation),externalCurrent:isCurrent,paused:false,cancelled:false,finished:false,
   pendingCount:jobs.length,activeCount:0,total:jobs.length,completed:[],skipped:[],groupOpen:false,onProgress,progressQueue:Promise.resolve(),resolve,promise};
  if(initialKindConcurrency){const initial=readKindCaps(initialKindConcurrency,configuredKinds);adaptiveKinds.keyword=Math.min(adaptiveKinds.keyword,initial.keyword);adaptiveKinds.upload=Math.min(adaptiveKinds.upload,initial.upload);}
  tasks.set(key,task);
  for(const row of jobs){
   pending.push({task,engine:row.engine,kind:managedKind(row.kind),domainKey:typeof row.domainKey==="string"&&row.domainKey?row.domainKey:null,serialKey:typeof row.serialKey==="string"&&row.serialKey?row.serialKey:null,
    priority:Number.isFinite(row.priority)?row.priority:(enginePriorities.get(row.engine?.id)||0),waitTicks:0,queuedAt:Date.now(),sequence:sequence++,run:row.run,paused:false,pauseRequested:false,cancelled:false,checkpoint:null});
  }
  pump();return promise;
 }
 function openTaskGroup({taskId,generation,onProgress,isCurrent=()=>true,initialKindConcurrency=null}={}){
  if(typeof taskId!=="string"||!taskId||!hasGeneration(generation)||typeof isCurrent!=="function")throw Error("GLOBAL_MANAGER_GROUP_INVALID");
  const key=taskKey(taskId,generation);if(tasks.has(key))throw Error("GLOBAL_MANAGER_TASK_DUPLICATE");
  let resolve;const promise=new Promise(r=>resolve=r);
  const task={key,taskId,generation:Number(generation),externalCurrent:isCurrent,paused:false,cancelled:false,finished:false,pendingCount:0,activeCount:0,total:0,completed:[],skipped:[],groupOpen:true,onProgress,progressQueue:Promise.resolve(),resolve,promise};
  if(initialKindConcurrency){const initial=readKindCaps(initialKindConcurrency,configuredKinds);adaptiveKinds.keyword=Math.min(adaptiveKinds.keyword,initial.keyword);adaptiveKinds.upload=Math.min(adaptiveKinds.upload,initial.upload);}
  tasks.set(key,task);return {accepted:true,taskPromise:promise};
 }
 function addTaskGroupJob(taskId,generation,row){
  const task=taskFor(taskId,generation);
  if(!task||task.finished||!task.groupOpen||task.cancelled||!taskCurrent(task))return {accepted:false,reason:"GROUP_NOT_OPEN_OR_CURRENT"};
  if(!row||typeof row.run!=="function")throw Error("GLOBAL_MANAGER_JOB_INVALID");
  let resolve;const jobPromise=new Promise(r=>resolve=r);task.pendingCount++;task.total++;
  pending.push({task,engine:row.engine,kind:managedKind(row.kind),domainKey:typeof row.domainKey==="string"&&row.domainKey?row.domainKey:null,serialKey:typeof row.serialKey==="string"&&row.serialKey?row.serialKey:null,priority:Number.isFinite(row.priority)?row.priority:(enginePriorities.get(row.engine?.id)||0),waitTicks:0,queuedAt:Date.now(),sequence:sequence++,run:row.run,paused:false,pauseRequested:false,cancelled:false,checkpoint:null,resolve});
  pump();return {accepted:true,jobPromise};
 }
 function closeTaskGroup(taskId,generation){const task=taskFor(taskId,generation);if(!task||task.finished||!task.groupOpen)return {accepted:false,taskPromise:task?.promise||Promise.resolve(null)};task.groupOpen=false;finish(task);pump();return {accepted:true,taskPromise:task.promise};}
 function setLimits({maxConcurrency:nextMax=maximum,kindMaxConcurrency:nextKinds=configuredKinds}={}){
  const prev={maximum,kindLimits:kindLimits()};configuredMaximum=managedConcurrency(nextMax,configuredMaximum);maximum=Math.min(configuredMaximum,Math.max(1,maximum));if(configuredMaximum>maximum)maximum=configuredMaximum;
  const normalized=readKindCaps(nextKinds,configuredKinds);
  for(const kind of ["keyword","upload"]){if(normalized[kind]>configuredKinds[kind])adaptiveKinds[kind]=normalized[kind];else adaptiveKinds[kind]=Math.min(adaptiveKinds[kind],normalized[kind]);}
  configuredKinds=normalized;adaptiveKinds.keyword=Math.min(adaptiveKinds.keyword,configuredKinds.keyword);adaptiveKinds.upload=Math.min(adaptiveKinds.upload,configuredKinds.upload);
  pump();return {previous:prev,maximum,kindLimits:kindLimits()};
 }
 function pause(taskId,generation){const t=taskFor(taskId,generation);if(!t||t.finished)return false;t.paused=true;return true;}
 function resume(taskId,generation){const t=taskFor(taskId,generation);if(!t||t.finished)return false;t.paused=false;pump();return true;}
 function cancel(taskId,generation){const t=taskFor(taskId,generation);if(!t||t.finished)return {accepted:false,pending:0,active:0};t.cancelled=true;t.groupOpen=false;let removed=0;
  for(let i=pending.length-1;i>=0;i--)if(pending[i].task===t){const job=pending.splice(i,1)[0];t.pendingCount--;t.skipped.push(job.engine?.id||"");if(typeof job.resolve==="function")job.resolve({outcome:"cancelled",reason:"task-cancelled"});removed++;}
  finish(t);pump();return {accepted:true,pending:removed,active:t.activeCount};
 }
 function setPriority(taskId,generation,engineId,priority){if(!Number.isFinite(priority)||priority< -100||priority>100)return false;const t=taskFor(taskId,generation);if(!t||t.finished)return false;let found=false;
  for(const job of pending)if(job.task===t&&job.engine?.id===engineId){job.priority=priority;found=true;}if(found)pump();return found;
 }
 function pauseEngine(taskId,generation,engineId){
  const t=taskFor(taskId,generation);if(!t||t.finished||!engineId)return {accepted:false,pending:0,active:0};
  let queued=0,running=0;
  for(const job of pending)if(job.task===t&&job.engine?.id===engineId){job.paused=true;queued++;}
  for(const job of activeJobs)if(job.task===t&&job.engine?.id===engineId){job.pauseRequested=true;running++;}
  return {accepted:queued+running>0,pending:queued,active:running};
 }
 function resumeEngine(taskId,generation,engineId){
  const t=taskFor(taskId,generation);if(!t||t.finished||!engineId)return {accepted:false,pending:0,active:0};
  let queued=0,running=0;
  for(const job of pending)if(job.task===t&&job.engine?.id===engineId){job.paused=false;queued++;}
  for(const job of activeJobs)if(job.task===t&&job.engine?.id===engineId){job.pauseRequested=false;running++;}
  pump();return {accepted:queued+running>0,pending:queued,active:running};
 }
 function cancelEngine(taskId,generation,engineId){
  const t=taskFor(taskId,generation);if(!t||t.finished||!engineId)return {accepted:false,pending:0,active:0};
  let queued=0,running=0;
  for(let i=pending.length-1;i>=0;i--){const job=pending[i];if(job.task===t&&job.engine?.id===engineId){pending.splice(i,1);job.cancelled=true;t.pendingCount--;t.skipped.push(engineId);if(typeof job.resolve==="function")job.resolve({outcome:"cancelled",reason:"engine-cancelled"});queued++;}}
  for(const job of activeJobs)if(job.task===t&&job.engine?.id===engineId){job.cancelled=true;running++;}
  finish(t);pump();return {accepted:queued+running>0,pending:queued,active:running};
 }
 function setEnginePriority(engineId,priority){
  if(typeof engineId!=="string"||!engineId||!Number.isFinite(priority)||priority< -100||priority>100)throw Error("GLOBAL_ENGINE_PRIORITY_INVALID");
  enginePriorities.set(engineId,priority);let changed=0;
  for(const job of pending)if(job.engine?.id===engineId){job.priority=priority;changed++;}
  if(changed)pump();return changed;
 }
 function setEnginePriorities(values){
  if(!values||typeof values!=="object"||Array.isArray(values)||Object.keys(values).length>1000)throw Error("GLOBAL_ENGINE_PRIORITIES_INVALID");
  const next=new Map();
  for(const [id,value] of Object.entries(values)){if(!id||id.length>180||!Number.isFinite(value)||value< -100||value>100)throw Error("GLOBAL_ENGINE_PRIORITY_INVALID");if(value!==0)next.set(id,value);}
  enginePriorities.clear();for(const [id,value] of next)enginePriorities.set(id,value);
  for(const job of pending)job.priority=enginePriorities.get(job.engine?.id)||0;
  pump();return enginePriorities.size;
 }
 function isTaskCurrent(taskId,generation){const t=taskFor(taskId,generation);return Boolean(t)&&!t.cancelled&&taskCurrent(t);}
 function snapshot(){return {maximum,active,activeByKind:{...activeByKind},kindLimits:kindLimits(),pending:pending.length,maxObservedConcurrency,
  pendingJobs:pending.map(j=>({taskId:j.task.taskId,generation:j.task.generation,engineId:j.engine?.id||"",engineName:j.engine?.name||"",kind:j.kind,priority:j.priority,domainKey:j.domainKey||"",serialKey:j.serialKey||"",paused:j.paused===true})),
  activeJobs:[...activeJobs].map(j=>({taskId:j.task.taskId,generation:j.task.generation,engineId:j.engine?.id||"",engineName:j.engine?.name||"",kind:j.kind,priority:j.priority,domainKey:j.domainKey||"",pauseRequested:j.pauseRequested===true,cancelled:j.cancelled===true})),
  enginePriorities:Object.fromEntries(enginePriorities),telemetry:{...telemetry,source:"observed queue/run durations and failure classes"},
  resourceSignals:readResourceSignals(),
  tasks:[...tasks.values()].map(t=>({taskId:t.taskId,generation:t.generation,paused:t.paused,cancelled:t.cancelled,finished:t.finished,groupOpen:t.groupOpen===true,pending:t.pendingCount,active:t.activeCount,completed:t.completed.length,total:t.total}))};}
 return {enqueueTask,openTaskGroup,addTaskGroupJob,closeTaskGroup,setLimits,pause,resume,cancel,pauseEngine,resumeEngine,cancelEngine,setPriority,setEnginePriority,setEnginePriorities,isTaskCurrent,snapshot,wake:pump};
}

return {MAX_DIRECT,MIN_DIRECT,DEFAULT_DIRECT,UPLOAD_LIMIT,normalize,usableLogs,evidence,verifiedEvidence,order,nextLimit,runWaves,runProgressive,MAX_MANAGED,DEFAULT_MANAGED,managedConcurrency,runManaged,createGlobalManager};
});
