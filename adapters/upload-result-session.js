/* M01.3B: bind local-upload result evidence to one task, engine and tab.
 * Raw URLs and baseline card identities remain in memory, never in snapshots.
 * A recognized result route plus novel valid cards is not server acknowledgement.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouUploadResultSession=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function make({taskId,engineId,tabId,entryUrl,baseline=[],identity,validImage,resultRoute,isCurrent,readTab}){
  if(!taskId||!engineId||!Number.isInteger(tabId)||!entryUrl)throw Error("UPLOAD_SESSION_INVALID");
  const known=new Set(baseline.map(identity).filter(Boolean));
  const seen=new Set();let attempted=false,writeAttemptEvidence=false,handoff="not-started",lastRoute="",routeObserved=false;
  async function current(){
   if(!await isCurrent())throw Error("TASK_CHANGED: upload result session ended");
   const tab=await readTab(tabId);
   if(tab?.id!==tabId||!tab.url)throw Error("SEARCH_TAB_REMOVED");
   if(!await isCurrent())throw Error("TASK_CHANGED: upload result session ended");
   return tab.url;
  }
  function observe(value){
   if(attempted)throw Error("DUPLICATE_UPLOAD_SESSION");
   if(!value||!["input-set","input-replaced","input-empty-unverified","unverified"].includes(value.status))
    throw Error("UPLOAD_HANDOFF_UNVERIFIED");
   attempted=true;writeAttemptEvidence=value.evidence?.handoffAttempted===true;handoff=value.status;
  }
  async function route(){
   if(!attempted)throw Error("UPLOAD_SESSION_NOT_STARTED");
   const url=await current();
   if(!resultRoute(engineId,url))throw Error("RESULT_ROUTE_UNCONFIRMED");
   return url;
  }
  async function accept(images,expectedUrl){
   const url=await route();
   if(url!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
   const filtered=(Array.isArray(images)?images:[]).filter(image=>{
    const key=identity(image);
    return validImage(image)&&Boolean(key)&&(!image.engineId||image.engineId===engineId)&&
      !(url===entryUrl&&known.has(key));
   });
   for(const image of filtered)seen.add(identity(image));
   lastRoute=url;routeObserved=true;
   return filtered;
  }
  async function assertPublish(){
   const url=await route();
   if(!lastRoute||lastRoute!==url)throw Error("RESULT_CONTEXT_CHANGED");
  }
  function snapshot(){return {handoffMayHaveOccurred:attempted,writeAttemptEvidence,handoffStatus:handoff,
   siteAcknowledged:null,resultRouteObserved:routeObserved,validUniqueImages:seen.size,
   resultEvidenceConfirmed:routeObserved&&seen.size>0};}
  return {current,observe,route,accept,assertPublish,snapshot};
 }
 function wrap(api,session){
  if(!session)return api;
  return {...api,
   currentUrl:async()=>session.route(),
   collect:async(tabId,engine,context)=>{
    const expected=await session.route();
    const images=await api.collect(tabId,engine,{...context,onIntermediate:async batch=>{
      const filtered=await session.accept(batch,expected);
      if(filtered.length)await context?.onIntermediate?.(filtered);
    }});
    return session.accept(images,expected);
   },
   pagination:async(...args)=>{await session.route();return api.pagination(...args);},
   advanceDynamic:async(...args)=>{await session.route();return api.advanceDynamic(...args);},
   navigate:async(tabId,url)=>{await session.route();return api.navigate(tabId,url);}
  };
 }
 return {make,wrap};
});
