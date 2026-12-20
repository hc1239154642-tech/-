(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGalleryRetryQueue=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function create({onChange=()=>{}}={}){
  const queues=new Map(),pausedTasks=new Set();
  const queueKey=(taskId,generation)=>JSON.stringify([String(taskId),Number(generation)]);
  const findQueue=(taskId,generation)=>{
   if(Number.isSafeInteger(Number(generation)))return queues.get(queueKey(taskId,generation))||null;
   let found=null;for(const row of queues.values())if(row.taskId===taskId)found=row;return found;
  };
  const notify=(q,phase,entry,extra={})=>{
   try{onChange({phase,taskId:q.taskId,generation:entry?.generation??q.generation,
    engineId:entry?.engineId??"",engineName:entry?.engineName??"",position:q.items.length+(q.active?1:0),
    pending:q.items.length,active:q.active?.engineId||"",...extra});}catch{}
  };
  const identity=e=>String(e.generation)+"\u0000"+e.engineId;
  const resolveIdle=q=>{for(const resolve of q.waiters)resolve();q.waiters.clear();};
  async function pump(q){
   if(q.running||q.paused)return;
   q.running=true;
   try{
    while(q.items.length&&!q.paused){
     const entry=q.items.shift();q.active=entry;
     let current=false,currentError="";
     try{current=entry.isCurrent()===true;}catch(error){currentError=String(error?.message||error).slice(0,160);}
     if(!current){
      q.known.delete(identity(entry));
      notify(q,"skipped",entry,currentError?{reason:"current-check-threw",error:currentError}:{reason:"stale-generation"});
      q.active=null;continue;
     }
     notify(q,"started",entry);
     try{
      const cancelEpoch=q.cancelEpoch;
      const result=await entry.run({isCancelled:()=>q.cancelEpoch!==cancelEpoch});
      if(q.cancelEpoch!==cancelEpoch)notify(q,"cancelled",entry,{active:true});
      else notify(q,"succeeded",entry,{result});
     }catch(error){
      if(error?.code==="TASK_CANCELLED"||error?.name==="AbortError")notify(q,"cancelled",entry,{active:true});
      else notify(q,"failed",entry,{error:String(error?.message||error).slice(0,240)});
     }finally{
      q.known.delete(identity(entry));q.active=null;if(q.cancelling&&!q.items.length)q.cancelling=false;
     }
    }
   }finally{
    q.running=false;
    if(!q.items.length&&!q.active&&!q.paused){
     if(queues.get(q.key)===q)queues.delete(q.key);
     notify(q,"idle",q.active);
     resolveIdle(q);
    }
   }
  }
  function enqueue(entry){
   if(!entry||typeof entry.taskId!=="string"||!entry.taskId||!Number.isSafeInteger(Number(entry.generation))||
      typeof entry.engineId!=="string"||!entry.engineId||typeof entry.isCurrent!=="function"||typeof entry.run!=="function")
    throw Error("图库重搜队列参数无效");
   const queueId=queueKey(entry.taskId,entry.generation);let q=queues.get(queueId);
   if(!q){q={key:queueId,taskId:entry.taskId,generation:Number(entry.generation),items:[],active:null,running:false,paused:pausedTasks.has(queueId)||pausedTasks.has(entry.taskId),known:new Set(),waiters:new Set(),cancelEpoch:0,cancelling:false};queues.set(queueId,q);}
   if(q.cancelling)return {accepted:false,duplicate:false,cancelled:true,position:0};
   const identityKey=identity(entry);
   if(q.known.has(identityKey)){const index=q.items.findIndex(x=>identity(x)===identityKey);return {accepted:false,duplicate:true,position:q.active&&identity(q.active)===identityKey?1:index>=0?index+1:0};}
   q.generation=Number(entry.generation);
   q.known.add(identityKey);q.items.push({...entry,generation:Number(entry.generation)});
   const position=q.items.length+(q.active?1:0);
   notify(q,"queued",q.items[q.items.length-1]);
   void pump(q);
   return {accepted:true,duplicate:false,position};
  }
  function pause(taskId,generation){if(typeof taskId!=="string"||!taskId)return false;const key=Number.isSafeInteger(Number(generation))?queueKey(taskId,generation):taskId;pausedTasks.add(key);const q=findQueue(taskId,generation);if(q){q.paused=true;notify(q,"paused",q.active);}return true;}
  function resume(taskId,generation){if(typeof taskId!=="string"||!taskId)return false;const key=Number.isSafeInteger(Number(generation))?queueKey(taskId,generation):taskId;pausedTasks.delete(key);const q=findQueue(taskId,generation);if(q){q.paused=false;notify(q,"resumed",q.active);void pump(q);}return true;}
  function cancelPending(taskId,generation){const q=findQueue(taskId,generation);if(!q)return 0;const removed=q.items.splice(0);for(const e of removed){q.known.delete(identity(e));notify(q,"cancelled",e,{active:false});}q.paused=false;pausedTasks.delete(queueKey(q.taskId,q.generation));if(!Number.isSafeInteger(Number(generation)))pausedTasks.delete(taskId);if(!q.running&&!q.active){queues.delete(q.key);notify(q,"idle",null);resolveIdle(q);}return removed.length;}
  function cancel(taskId,generation){const q=findQueue(taskId,generation);if(!q)return {accepted:false,pending:0,active:false};q.cancelEpoch++;q.cancelling=true;const removed=q.items.splice(0);for(const e of removed){q.known.delete(identity(e));notify(q,"cancelled",e,{active:false});}q.paused=false;pausedTasks.delete(queueKey(q.taskId,q.generation));if(!Number.isSafeInteger(Number(generation)))pausedTasks.delete(taskId);notify(q,"cancelling",q.active,{pendingCancelled:removed.length,active:!!q.active});if(!q.running&&!q.active){queues.delete(q.key);notify(q,"idle",null);resolveIdle(q);}return {accepted:true,pending:removed.length,active:!!q.active};}
  function waitForIdle(taskId,generation){const q=findQueue(taskId,generation);if(!q)return Promise.resolve();return new Promise(resolve=>q.waiters.add(resolve));}
  function snapshot(taskId,generation){const q=findQueue(taskId,generation);return q?{running:q.running,paused:q.paused,active:q.active?.engineId||"",cancelling:q.cancelling===true,pending:q.items.map(x=>x.engineId)}:{running:false,paused:false,active:"",pending:[]};}
  return {enqueue,pause,resume,cancelPending,cancel,waitForIdle,snapshot};
 }
 return {create};
});
