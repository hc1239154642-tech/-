/* M01.4A: serialize explicit gallery mutations and bind existing result tabs.
 * Leases are in-memory; MV3 restart recovery is a separate gate.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouRecoveryGuard=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function make(){
  const tasks=new Map(),tabs=new Map();
  async function run(taskId,kind,action,engineId=null){
   if(typeof taskId!=="string"||!taskId.trim())throw Error("SEARCH_TASK_CHANGED");
   const key=JSON.stringify([taskId,engineId]);
   if([...tasks.values()].some(x=>x.taskId===taskId&&(engineId===null||x.engineId===null||x.engineId===engineId)))throw Error("GALLERY_OPERATION_BUSY: 此搜索引擎正在重搜或续采");
   const token=Symbol(kind),record={token,taskId,engineId};tasks.set(key,record);
   let tabId=null;
   const lease={
    current:()=>tasks.get(key)?.token===token,
    bind(id){
     if(tasks.get(key)?.token!==token||!Number.isInteger(id))throw Error("SEARCH_TASK_CHANGED");
     if(tabId!==null&&tabId!==id)throw Error("ENGINE_RESULT_TAB_MISMATCH");
     if(tabs.has(id)&&tabs.get(id)!==token)throw Error("RESULT_TAB_BUSY");
     tabs.set(id,token);tabId=id;
    }
   };
   try{return await action(lease);}
   finally{if(tabId!==null&&tabs.get(tabId)===token)tabs.delete(tabId);
    if(tasks.get(key)?.token===token)tasks.delete(key);}
  }
  return {run,busy:taskId=>[...tasks.values()].some(x=>x.taskId===taskId)};
 }
 function choose(candidates,trackedId,chosenId,otherIds=[]){
  const occupied=new Set(otherIds.filter(Number.isInteger));
  const valid=candidates.filter(t=>Number.isInteger(t?.id)&&!occupied.has(t.id));
  if(chosenId!==null&&chosenId!==undefined){
   const id=Number(chosenId);
   if(!Number.isInteger(id))throw Error("ENGINE_TAB_SELECTION_INVALID");
   const chosen=valid.find(t=>t.id===id);
   if(!chosen)throw Error("ENGINE_RESULT_TAB_MISMATCH");
   return {target:chosen};
  }
  const tracked=valid.find(t=>t.id===trackedId);
  if(tracked)return {target:tracked};
  // Even one unbound page is not proof of this task's search.
  return {candidates:valid};
 }
 async function check({taskId,engineId,tabId,expectedUrl,readTask,readTab,validRoute,lease,allowRunning=false}){
  if(!lease?.current())throw Error("SEARCH_TASK_CHANGED");
  const task=await readTask(taskId);
  if(task?.taskId!==taskId||(!allowRunning&&task.running))throw Error("SEARCH_TASK_CHANGED");
  if(Object.entries(task.engineTabs||{}).some(([id,tab])=>id!==engineId&&tab===tabId))
   throw Error("ENGINE_RESULT_TAB_MISMATCH");
  const tab=await readTab(tabId);
  if(tab?.id!==tabId||!validRoute(tab.url)||expectedUrl!==undefined&&tab.url!==expectedUrl)
   throw Error("RESULT_CONTEXT_CHANGED");
  if(!lease.current())throw Error("SEARCH_TASK_CHANGED");
  return {task,url:tab.url};
 }
 return {make,choose,check};
});
