(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGalleryRetryQueue=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function create({onChange=()=>{}}={}){
  const queues=new Map(),pausedTasks=new Set(),SKIPPED=Symbol("stale-gallery-retry");
  const queueKey=(taskId,generation)=>JSON.stringify([String(taskId),Number(generation)]);
  const hasGeneration=generation=>(typeof generation==="number"&&Number.isSafeInteger(generation)&&generation>=0)||
   (typeof generation==="string"&&Number.isSafeInteger(Number(generation))&&Number(generation)>=0&&String(Number(generation))===generation);
  const taskWideScope=generation=>generation===undefined||generation===null||generation===""||typeof generation==="boolean";
  const validScope=generation=>hasGeneration(generation)||taskWideScope(generation);
  const findQueues=(taskId,generation)=>{
   if(hasGeneration(generation)){const q=queues.get(queueKey(taskId,generation));return q?[q]:[];}
   if(!taskWideScope(generation))return [];
   return [...queues.values()].filter(row=>row.taskId===taskId);
  };
  const identity=e=>String(e.generation)+"\u0000"+e.engineId;
  const notify=(q,phase,entry,extra={})=>{
   try{const pending=q.items.length+q.inFlight.size;onChange({phase,taskId:q.taskId,generation:entry?.generation??q.generation,
    engineId:entry?.engineId??"",engineName:entry?.engineName??"",position:pending,pending,active:"",...extra});}catch{}
  };
  const resolveIdle=q=>{for(const resolve of q.waiters)resolve();q.waiters.clear();};
  const settleIdle=q=>{
   if(q.items.length||q.inFlight.size||q.paused||q.idle)return;
   q.idle=true;if(queues.get(q.key)===q)queues.delete(q.key);
   notify(q,"idle",null);resolveIdle(q);
  };
  function launch(q,entry){
   const key=identity(entry),epoch=q.cancelEpoch;q.inFlight.set(key,entry);notify(q,"submitted",entry);
   Promise.resolve().then(()=>{
    if(q.cancelEpoch!==epoch){notify(q,"cancelled",entry,{active:false,notStarted:true});return SKIPPED;}
    let current=false,errorText="";
    try{current=entry.isCurrent()===true;}catch(error){errorText=String(error?.message||error).slice(0,160);}
    if(!current){notify(q,"skipped",entry,errorText?{reason:"current-check-threw",error:errorText}:{reason:"stale-generation"});return SKIPPED;}
    if(q.cancelEpoch!==epoch){notify(q,"cancelled",entry,{active:false,notStarted:true});return SKIPPED;}
    notify(q,"started",entry);
    if(q.cancelEpoch!==epoch){notify(q,"cancelled",entry,{active:false,notStarted:true});return SKIPPED;}
    return entry.run({isCancelled:()=>q.cancelEpoch!==epoch});
   }).then(result=>{
    if(result===SKIPPED)return;
    if(q.cancelEpoch!==epoch)notify(q,"cancelled",entry,{active:true});
    else notify(q,"succeeded",entry,{result});
   }).catch(error=>{
    if(q.cancelEpoch!==epoch||error?.code==="TASK_CANCELLED"||error?.name==="AbortError")notify(q,"cancelled",entry,{active:true});
    else notify(q,"failed",entry,{error:String(error?.message||error).slice(0,240)});
   }).finally(()=>{
    q.inFlight.delete(key);q.known.delete(key);
    if(q.cancelling&&!q.items.length&&!q.inFlight.size)q.cancelling=false;
    q.running=q.inFlight.size>0;settleIdle(q);
   });
  }
  function pump(q){
   if(q.paused||q.cancelling)return;
   while(q.items.length&&!q.paused&&!q.cancelling){
    const entry=q.items.shift();let current=false,errorText="";
    try{current=entry.isCurrent()===true;}catch(error){errorText=String(error?.message||error).slice(0,160);}
    if(!current){q.known.delete(identity(entry));notify(q,"skipped",entry,errorText?{reason:"current-check-threw",error:errorText}:{reason:"stale-generation"});continue;}
    launch(q,entry);
   }
   q.running=q.inFlight.size>0;settleIdle(q);
  }
  function enqueue(entry){
   if(!entry||typeof entry.taskId!=="string"||!entry.taskId||!hasGeneration(entry.generation)||
      typeof entry.engineId!=="string"||!entry.engineId||typeof entry.isCurrent!=="function"||typeof entry.run!=="function")
    throw Error("图库重搜队列参数无效");
   const queueId=queueKey(entry.taskId,entry.generation);let q=queues.get(queueId);
   if(!q){q={key:queueId,taskId:entry.taskId,generation:Number(entry.generation),items:[],inFlight:new Map(),running:false,paused:pausedTasks.has(queueId)||pausedTasks.has(entry.taskId),known:new Set(),waiters:new Set(),cancelEpoch:0,cancelling:false,idle:false};queues.set(queueId,q);}
   if(q.cancelling)return {accepted:false,duplicate:false,cancelled:true,position:0};
   const identityKey=identity(entry);
   if(q.known.has(identityKey)){const index=q.items.findIndex(x=>identity(x)===identityKey);return {accepted:false,duplicate:true,position:index>=0?index+1:[...q.inFlight.keys()].indexOf(identityKey)+1};}
   q.generation=Number(entry.generation);q.known.add(identityKey);q.items.push({...entry,generation:Number(entry.generation)});
   const position=q.items.length+q.inFlight.size;notify(q,"queued",q.items[q.items.length-1]);pump(q);
   return {accepted:true,duplicate:false,position};
  }
  function pause(taskId,generation){
   if(typeof taskId!=="string"||!taskId||!validScope(generation))return false;
   const key=hasGeneration(generation)?queueKey(taskId,generation):taskId;pausedTasks.add(key);
   for(const q of findQueues(taskId,generation)){q.paused=true;notify(q,"paused",null);}return true;
  }
  function resume(taskId,generation){
   if(typeof taskId!=="string"||!taskId||!validScope(generation))return false;
   const key=hasGeneration(generation)?queueKey(taskId,generation):taskId;pausedTasks.delete(key);
   for(const q of findQueues(taskId,generation)){q.paused=false;notify(q,"resumed",null);pump(q);}return true;
  }
  function cancelPending(taskId,generation){
   if(!validScope(generation))return 0;
   const rows=findQueues(taskId,generation);let total=0;
   if(hasGeneration(generation))pausedTasks.delete(queueKey(taskId,generation));
   else if(typeof taskId==="string"&&taskId)pausedTasks.delete(taskId);
   for(const q of rows){
    const removed=q.items.splice(0);total+=removed.length;
    for(const e of removed){q.known.delete(identity(e));notify(q,"cancelled",e,{active:false});}
    q.paused=false;pausedTasks.delete(queueKey(q.taskId,q.generation));settleIdle(q);
   }
   if(!hasGeneration(generation))pausedTasks.delete(taskId);
   return total;
  }
  function cancel(taskId,generation){
   if(!validScope(generation))return {accepted:false,pending:0,active:false,engineIds:[]};
   const rows=findQueues(taskId,generation);
   if(hasGeneration(generation))pausedTasks.delete(queueKey(taskId,generation));
   else if(typeof taskId==="string"&&taskId)pausedTasks.delete(taskId);
   if(!rows.length)return {accepted:false,pending:0,active:false,engineIds:[]};
   let pending=0,active=false;const engineIds=new Set();
   for(const q of rows){
    q.cancelEpoch++;q.cancelling=true;const removed=q.items.splice(0);
    for(const e of removed){q.known.delete(identity(e));notify(q,"cancelled",e,{active:false});}
    q.paused=false;pausedTasks.delete(queueKey(q.taskId,q.generation));
    const submitted=[...q.inFlight.values()];for(const e of submitted)engineIds.add(e.engineId);
    pending+=removed.length+q.inFlight.size;active=active||q.inFlight.size>0;
    notify(q,"cancelling",null,{pendingCancelled:removed.length,submittedCancelled:q.inFlight.size,active:q.inFlight.size>0});
    if(!q.inFlight.size){q.cancelling=false;settleIdle(q);}
   }
   if(!hasGeneration(generation))pausedTasks.delete(taskId);
   return {accepted:true,pending,active,engineIds:[...engineIds]};
  }
  function waitForIdle(taskId,generation){if(!validScope(generation))return Promise.reject(Error("图库重搜队列代次无效"));return Promise.all(findQueues(taskId,generation).map(q=>new Promise(resolve=>q.waiters.add(resolve))));}
  function snapshot(taskId,generation){
   const rows=findQueues(taskId,generation);return {running:rows.some(q=>q.running),paused:rows.some(q=>q.paused),active:"",
    cancelling:rows.some(q=>q.cancelling===true),pending:rows.flatMap(q=>[...q.items.map(x=>x.engineId),...Array.from(q.inFlight.values(),x=>x.engineId)])};
  }
  return {enqueue,pause,resume,cancelPending,cancel,waitForIdle,snapshot};
 }
 return {create};
});
