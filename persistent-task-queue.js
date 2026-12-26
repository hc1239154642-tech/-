/*
 * JingSou persistent task index for MV3 service-worker recovery.
 * Stores identifiers, progress and recovery state only. Never stores URLs,
 * search terms, image bytes, API credentials or upload payloads.
 * Network work is NEVER replayed by this module; interrupted jobs require an
 * explicit module-specific user action before they can run again.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouPersistentTaskQueue=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const KEY='jingsouPersistentTaskQueueV1';
 const LOCK='jingsou:persistent-task-queue:v1';
 const ALARM='jingsou-persistent-task-queue-heartbeat';
 const LIMIT=256,TERMINAL_TTL=30*86400000;
 const KINDS=new Set(['batch','gallery','resource','visual-review']);
 const STATUSES=new Set(['queued','running','checkpoint','paused','interrupted','done','cancelled','failed']);
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
 const exact=(x,keys)=>plain(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
 const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{3,180}$/.test(x);
 const safeText=x=>typeof x==='string'&&x.length<=180&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)&&!/(?:https?:\/\/|data:image\/|Bearer\s)/i.test(x);
 const nowInt=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
 function canonical(value){if(Array.isArray(value))return value.map(canonical);if(plain(value))return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
 function equal(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b));}
 function empty(){return {version:1,entries:[]};}
 function validate(raw,now=Date.now()){
  if(raw===undefined||raw===null)return empty();
  if(!exact(raw,['version','entries'])||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>LIMIT)throw Error('PERSISTENT_QUEUE_INVALID');
  const seen=new Set(),entries=[];
  for(const x of raw.entries){
   if(!exact(x,['id','kind','ownerId','status','createdAt','updatedAt','progress','workerId','requiresUserAction','lastError','checkpoint'])||
    !safeId(x.id)||seen.has(x.id)||!KINDS.has(x.kind)||!safeId(x.ownerId)||!STATUSES.has(x.status)||
    !nowInt(x.createdAt)||!nowInt(x.updatedAt)||x.updatedAt<x.createdAt||x.updatedAt>now+5000||
    !exact(x.progress,['completed','total'])||!Number.isSafeInteger(x.progress.completed)||!Number.isSafeInteger(x.progress.total)||x.progress.completed<0||x.progress.total<0||x.progress.completed>x.progress.total||
    !(x.workerId===null||safeId(x.workerId))||typeof x.requiresUserAction!=='boolean'||!safeText(x.lastError)||
    !(x.checkpoint===null||Number.isSafeInteger(x.checkpoint)&&x.checkpoint>=0&&x.checkpoint<=1000000))throw Error('PERSISTENT_QUEUE_ENTRY_INVALID');
   if(x.status==='running'&&(x.workerId===null||x.requiresUserAction))throw Error('PERSISTENT_QUEUE_RUNNING_INVALID');
   if(['checkpoint','paused','interrupted','failed','cancelled','done'].includes(x.status)&&x.workerId!==null)throw Error('PERSISTENT_QUEUE_LEASE_INVALID');
   if(['checkpoint','paused','interrupted'].includes(x.status)&&!x.requiresUserAction)throw Error('PERSISTENT_QUEUE_ACTION_GATE_INVALID');
   seen.add(x.id);entries.push({...x,progress:{completed:x.progress.completed,total:x.progress.total}});
  }
  entries.sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
  return {version:1,entries};
 }
 function make(input,workerId,now=Date.now()){
  if(!plain(input)||!safeId(input.id)||!KINDS.has(input.kind)||!safeId(input.ownerId)||!STATUSES.has(input.status))throw Error('PERSISTENT_QUEUE_INPUT_INVALID');
  const completed=Number(input.progress?.completed),total=Number(input.progress?.total);
  if(!Number.isSafeInteger(completed)||!Number.isSafeInteger(total)||completed<0||total<0||completed>total)throw Error('PERSISTENT_QUEUE_PROGRESS_INVALID');
  const status=input.status,requiresUserAction=['checkpoint','paused','interrupted'].includes(status)||input.requiresUserAction===true;
  const lease=status==='running'?(safeId(workerId)?workerId:null):null;
  if(status==='running'&&!lease)throw Error('PERSISTENT_QUEUE_WORKER_REQUIRED');
  const createdAt=nowInt(input.createdAt)?input.createdAt:now;
  const updatedAt=nowInt(input.updatedAt)?Math.max(createdAt,Math.min(now,input.updatedAt)):now;
  const checkpoint=input.checkpoint===null||input.checkpoint===undefined?null:Number(input.checkpoint);
  if(checkpoint!==null&&(!Number.isSafeInteger(checkpoint)||checkpoint<0||checkpoint>1000000))throw Error('PERSISTENT_QUEUE_CHECKPOINT_INVALID');
  const lastError=typeof input.lastError==='string'?input.lastError:'';
  if(!safeText(lastError))throw Error('PERSISTENT_QUEUE_ERROR_INVALID');
  return {id:input.id,kind:input.kind,ownerId:input.ownerId,status,createdAt,updatedAt,
   progress:{completed,total},workerId:lease,requiresUserAction,lastError,checkpoint};
 }
 function allowed(from,to){
  if(from===to)return true;
  const map={queued:['running','checkpoint','paused','interrupted','done','cancelled','failed'],running:['running','paused','interrupted','done','cancelled','failed'],checkpoint:['checkpoint','queued','running','cancelled','failed','done'],paused:['paused','queued','running','done','cancelled','failed'],interrupted:['interrupted','queued','running','paused','done','cancelled','failed'],failed:['failed','queued','done','cancelled'],done:['done'],cancelled:['cancelled']};
  return (map[from]||[]).includes(to);
 }
 async function transact(storage,locks,mutate,{now=Date.now()}={}){
  if(!storage?.get||!storage?.set||!locks?.request)throw Error('PERSISTENT_QUEUE_STORAGE_UNAVAILABLE');
  return locks.request(LOCK,async()=>{
   const raw=(await storage.get(KEY))[KEY],before=validate(raw,now),proposed=mutate(before),next=validate(proposed,now);
   if(equal(raw??empty(),next))return next;
   await storage.set({[KEY]:next});
   const actual=validate((await storage.get(KEY))[KEY],now);
   if(!equal(actual,next))throw Error('PERSISTENT_QUEUE_READBACK_FAILED');
   return actual;
  });
 }
 async function upsert(storage,locks,input,workerId,{now=Date.now(),explicitBatchRetry=false,explicitGalleryRecovery=false}={}){
  const next=make(input,workerId,now);
  return transact(storage,locks,before=>{
   const entries=before.entries.filter(x=>!(['done','cancelled','failed'].includes(x.status)&&now-x.updatedAt>TERMINAL_TTL)),i=entries.findIndex(x=>x.id===next.id);
   if(i<0){if(entries.length>=LIMIT)throw Error('PERSISTENT_QUEUE_LIMIT');entries.push(next);}
   else{
    const old=entries[i];
    if(old.kind!==next.kind||old.ownerId!==next.ownerId||old.createdAt!==next.createdAt)throw Error('PERSISTENT_QUEUE_ID_CONFLICT');
    // A live lease belongs to exactly one worker incarnation. A second
    // worker must first run recover(), which atomically converts the stale
    // lease to an interrupted, user-gated checkpoint. It may not overwrite
    // or silently release another worker's lease through upsert().
    if(old.status==='running'&&old.workerId!==workerId)throw Error('PERSISTENT_QUEUE_LEASE_HELD');
    // Recovery is deliberately not equivalent to a user retry. Interrupted
    // work can only become runnable through a module-specific, explicit
    // recovery path; generic index mirroring must preserve the action gate.
    if(old.status==='interrupted'&&next.status==='running')throw Error('PERSISTENT_QUEUE_USER_ACTION_REQUIRED');
    if(!allowed(old.status,next.status)&&!(explicitBatchRetry===true&&old.kind==='batch'&&old.status==='cancelled'&&next.status==='running')&&!(explicitGalleryRecovery===true&&old.kind==='gallery'&&old.status==='done'&&next.status==='interrupted'))throw Error('PERSISTENT_QUEUE_TRANSITION_REJECTED');
    const unchanged=old.status===next.status&&old.workerId===next.workerId&&old.requiresUserAction===next.requiresUserAction&&old.lastError===next.lastError&&old.checkpoint===next.checkpoint&&old.progress.completed===next.progress.completed&&old.progress.total===next.progress.total;
    if(unchanged)return {version:1,entries:before.entries};
    entries[i]={...next,createdAt:old.createdAt,updatedAt:Math.max(old.updatedAt,next.updatedAt)};
   }
   return {version:1,entries};
  },{now});
 }
 async function remove(storage,locks,id,{now=Date.now()}={}){
  if(!safeId(id))throw Error('PERSISTENT_QUEUE_ID_INVALID');
  return transact(storage,locks,before=>({version:1,entries:before.entries.filter(x=>x.id!==id)}),{now});
 }
 // Owner-scoped stale-lease recovery; caller must hold the owner's module lock.
 async function recoverOwner(storage,locks,ownerId,workerId,{kind=null,idPrefix='',now=Date.now()}={}){
  if(!safeId(ownerId)||!safeId(workerId)||kind!==null&&!KINDS.has(kind)||idPrefix!==''&&!safeId(idPrefix))throw Error('PERSISTENT_QUEUE_RECOVERY_SCOPE_INVALID');
  return transact(storage,locks,before=>({version:1,entries:before.entries.map(row=>row.ownerId===ownerId&&row.status==='running'&&row.workerId!==workerId&&(kind===null||row.kind===kind)&&(!idPrefix||row.id.startsWith(idPrefix))?{...row,status:'interrupted',workerId:null,requiresUserAction:true,lastError:'WORKER_RESTARTED',updatedAt:now}:row)}),{now});
 }
 async function recover(storage,locks,workerId,{now=Date.now()}={}){
  if(!safeId(workerId))throw Error('PERSISTENT_QUEUE_WORKER_INVALID');
  return transact(storage,locks,before=>{
   const entries=[];
   for(const row of before.entries){
    const expired=now-row.updatedAt>TERMINAL_TTL&&['done','cancelled','failed'].includes(row.status);
    if(expired)continue;
    if(row.status==='running'&&row.workerId!==workerId){entries.push({...row,status:'interrupted',workerId:null,requiresUserAction:true,lastError:'WORKER_RESTARTED',updatedAt:now});continue;}
    entries.push(row);
   }
   return {version:1,entries};
  },{now});
 }
 async function list(storage,{now=Date.now()}={}){if(!storage?.get)throw Error('PERSISTENT_QUEUE_STORAGE_UNAVAILABLE');return validate((await storage.get(KEY))[KEY],now);}
 async function ensureAlarm(alarms,state){
  if(!alarms?.create||!alarms?.clear)throw Error('PERSISTENT_QUEUE_ALARM_UNAVAILABLE');
  const active=(state?.entries||[]).some(x=>x.status==='running');
  if(active){const existing=await alarms.get?.(ALARM);if(!existing)await alarms.create(ALARM,{periodInMinutes:1});}
  else await alarms.clear(ALARM);
  return active;
 }
 function batchInput(task){
  const done=(task?.results||[]).filter(x=>x.status==='done').length,total=Number(task?.total)||task?.results?.length||0;
  const status=task?.status==='running'?'running':task?.status==='paused'?'paused':task?.status==='cancelled'?'cancelled':task?.status==='done'?'done':task?.status==='failed'?'failed':'interrupted';
  return {id:'batch:'+task.taskId,kind:'batch',ownerId:task.taskId,status,createdAt:task.createdAt,updatedAt:task.updatedAt,progress:{completed:done,total},checkpoint:Number.isSafeInteger(task.current)?task.current:done,requiresUserAction:status==='paused'||status==='interrupted',lastError:status==='paused'?'BATCH_PAUSED':status==='interrupted'?'BATCH_INTERRUPTED':''};
 }
 function galleryInput(snapshot){
  const statuses=Object.values(snapshot?.engineStatuses||{}),completed=statuses.filter(x=>['done','success','partial','no-results'].includes(x?.status)).length,total=statuses.length;
  // A partial or failed engine is terminal for this attempt, but not a
  // completed gallery task: the user still needs to inspect/retry that engine.
  // Keep the recovery index aligned with tasks.js, which treats both as
  // attention states. Only genuinely resolved outcomes may close the task.
  const terminal=new Set(['done','success','no-results','cancelled','skipped']);
  const runtimeAttention=new Set(['handoff-uncertain','result-timeout','partial','paused','recovering','interrupted','failed']);
  const interrupted=statuses.some(x=>!terminal.has(x?.status)||
   x?.managerJob?.version===1&&x.managerJob.state!=="done"||
   x?.managerJob?.runtimeVersion===2&&(runtimeAttention.has(x?.managerJob?.runtime?.state)||
    x.managerJob.state==="done"&&!["succeeded","cancelled"].includes(x?.managerJob?.runtime?.state)));
  // This is an advisory recovery index, never a lease for automatic replay.
  // Unknown and non-terminal engine states fail closed and require user action.
  const status=snapshot?.running===true||interrupted?'interrupted':'done';
  const safePhases=new Set(['collector-create-pending','upload-handoff-pending','upload-handoff-returned','result-readiness-pending','result-readiness-confirmed','page-collecting','page-committed','navigation-pending']);
  const recovery=[...statuses].map(x=>x?.recoveryCheckpoint).filter(x=>x&&x.taskId===snapshot.taskId&&x.taskCreatedAt===snapshot.createdAt&&
   typeof x.engineId==="string"&&x.engineId.length>0&&x.requiresUserAction===true&&x.replaySafe===false&&safePhases.has(x.phase))
   .sort((a,b)=>(Number(a.updatedAt)||0)-(Number(b.updatedAt)||0)).at(-1);
  const recoveryStage=recovery?recovery.phase.toUpperCase().replace(/-/g,'_'):'UNKNOWN';
  return {id:'gallery:'+snapshot.taskId,kind:'gallery',ownerId:snapshot.taskId,status,createdAt:snapshot.createdAt,updatedAt:snapshot.updatedAt||snapshot.createdAt,progress:{completed,total},checkpoint:completed,requiresUserAction:status==='interrupted',lastError:status==='interrupted'?'GALLERY_INTERRUPTED:'+recoveryStage:''};
 }
 function resourceInput(raw,now=Date.now()){
  if(!raw||!Array.isArray(raw.plan)||!Array.isArray(raw.completed)||!raw.plan.length)return null;
  const completed=raw.completed.length,total=raw.plan.length;
  if(completed>total||total>300)return null;
  const created=Date.parse(raw.startedAt);if(!Number.isSafeInteger(created)||created<=0)return null;
  return {id:'resource:'+created.toString(36),kind:'resource',ownerId:'resourceHubAlphaV1Pending',status:'checkpoint',createdAt:created,updatedAt:now,progress:{completed,total},checkpoint:completed,requiresUserAction:true,lastError:'RESOURCE_CHECKPOINT_SAVED'};
 }
 function reviewInput(group){
  if(!group||typeof group.id!=='string'||!/^v4g-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(group.id)||!Array.isArray(group.items)||!group.items.length||group.items.length>1000||!Number.isSafeInteger(group.created)||!Number.isSafeInteger(group.updated)||group.updated<group.created)return null;
  return {id:'visual-review:'+group.id,kind:'visual-review',ownerId:group.id,status:'done',createdAt:group.created,updatedAt:group.updated,progress:{completed:group.items.length,total:group.items.length},checkpoint:group.items.length,requiresUserAction:false,lastError:''};
 }
 return {KEY,LOCK,ALARM,LIMIT,TERMINAL_TTL,empty,validate,make,allowed,canonical,equal,transact,upsert,remove,recover,recoverOwner,list,ensureAlarm,batchInput,galleryInput,resourceInput,reviewInput};
});
