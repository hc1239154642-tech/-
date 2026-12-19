/* M01.3B: bind local-upload result evidence to one task, engine and tab.
 * Raw URLs and baseline card identities remain in memory, never in snapshots.
 * A recognized result route plus novel valid cards is not server acknowledgement.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouUploadResultSession=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function make({taskId,engineId,tabId,entryUrl,baseline=[],identity,validImage,resultRoute,isCurrent,readTab,readDocument=null,projectReceipt=null}){
  if(!taskId||!engineId||!Number.isInteger(tabId)||!entryUrl)throw Error("UPLOAD_SESSION_INVALID");
  const known=new Set(baseline.filter(validImage).map(identity).filter(Boolean));
  function bind(id,engine){
   if(id!==tabId||engine&&engine.id!==engineId)throw Error("UPLOAD_SESSION_BINDING_MISMATCH");
  }
  const seen=new Set();let attempted=false,writeAttemptEvidence=false,handoff="not-started",lastRoute="",lastDocument=null,routeObserved=false,sourceReceipt=null;
  async function current({stable=false}={}){
   if(!await isCurrent())throw Error("TASK_CHANGED: upload result session ended");
   const tab=await readTab(tabId);
   if(tab?.id!==tabId||!tab.url)throw Error("SEARCH_TAB_REMOVED");
   // Readiness may inspect a loading tab, but evidence must not be accepted
   // or published while a navigation (including same-URL reload) is pending.
   if(stable&&(tab.pendingUrl||tab.status!=="complete"))throw Error("RESULT_CONTEXT_CHANGED: RESULT_NAVIGATION_PENDING");
   if(!await isCurrent())throw Error("TASK_CHANGED: upload result session ended");
   return tab.url;
  }
  function observe(value){
   if(attempted)throw Error("DUPLICATE_UPLOAD_SESSION");
   if(!value||!["input-set","input-replaced","input-empty-unverified","unverified"].includes(value.status))
    throw Error("UPLOAD_HANDOFF_UNVERIFIED");
   attempted=true;writeAttemptEvidence=value.evidence?.handoffAttempted===true;handoff=value.status;
   if(typeof projectReceipt==='function')sourceReceipt=projectReceipt(value.evidence?.handoffContract,{taskId,engineId,handoffStatus:handoff,writeAttemptEvidence});
  }
  async function route(){
   if(!attempted)throw Error("UPLOAD_SESSION_NOT_STARTED");
   const url=await current({stable:true});
   if(!resultRoute(engineId,url))throw Error("RESULT_ROUTE_UNCONFIRMED");
   return url;
  }
  // A stable URL alone is not a document identity: a reload can complete
  // between collection and publication. Bind before reading, then recheck the
  // exact receipt, never acquire a replacement document for an old batch.
  async function capture(expectedUrl,documentId=null){
   const url=await route();
   if(url!==expectedUrl)throw Error("RESULT_CONTEXT_CHANGED");
   if(!readDocument)return {url,documentId};
   const expected=documentId||(lastRoute===url?lastDocument:null);
   const actual=await readDocument(tabId,url,expected);
   if(typeof actual!=="string"||!actual||expected&&actual!==expected||await route()!==url)throw Error("RESULT_CONTEXT_CHANGED");
   return {url,documentId:actual};
  }
  async function accept(images,expectedUrl,receipt=null,assertActive=null){
   if(readDocument&&(!receipt?.documentId||receipt.url!==expectedUrl))throw Error("RESULT_CONTEXT_CHANGED: RESULT_DOCUMENT_UNBOUND");
   // Bind the actual candidate evidence at invocation, before asynchronous
   // document verification can yield to a producer modifying its batch.
   const candidates=Array.isArray(images)?structuredClone(images):[];
   const {url,documentId}=await capture(expectedUrl,receipt?.documentId);
   if(readDocument&&lastRoute===url&&lastDocument&&lastDocument!==documentId)throw Error("RESULT_CONTEXT_CHANGED");
   const batchKeys=new Set();
   const filtered=candidates.filter(image=>{
    if(!validImage(image)||image.engineId&&image.engineId!==engineId)return false;
    const key=identity(image);
    if(!key||known.has(key)||batchKeys.has(key))return false;
    batchKeys.add(key);return true;
   });
   // A timed-out read may settle after the caller has abandoned it.
   // Check the caller's lease synchronously immediately before changing state.
   assertActive?.();
   // TR may replace its initial empty CBIR document during hydration. An empty
   // read is progress, not a publishable document receipt. Never rebind an
   // already accepted result or relax the exact receipt check above.
   if(engineId==="yandex-tr"&&seen.size===0&&filtered.length===0){routeObserved=true;return filtered;}
   for(const image of filtered)seen.add(identity(image));
   lastRoute=url;lastDocument=documentId;routeObserved=true;
   return filtered;
  }
  async function confirmUnpublishedDocumentReplacement(receipt){
   if(engineId!=="yandex-tr"||!attempted||!writeAttemptEvidence||handoff!=="input-set"||seen.size||lastDocument||!readDocument||!receipt?.documentId||!receipt.url)return false;
   const expected=receipt.url;
   if(await route()!==expected)return false;
   const fresh=await capture(expected);
   if(!fresh.documentId||fresh.documentId===receipt.documentId)return false;
   const verified=await capture(expected,fresh.documentId);
   return verified.documentId===fresh.documentId&&seen.size===0&&!lastDocument?verified:false;
  }
  async function assertPublish(){
   const expectedUrl=lastRoute,expectedDocument=lastDocument;
   const unchanged=()=>lastRoute===expectedUrl&&lastDocument===expectedDocument;
   if(!expectedUrl||await route()!==expectedUrl||!unchanged())throw Error("RESULT_CONTEXT_CHANGED");
   await capture(expectedUrl,expectedDocument);
   if(!unchanged())throw Error("RESULT_CONTEXT_CHANGED");
  }
  function snapshot(){
   const handoffContract=sourceReceipt&&projectReceipt(sourceReceipt,{taskId,engineId,handoffStatus:handoff,writeAttemptEvidence,routeObserved,resultImages:seen.size});
   return {handoffMayHaveOccurred:attempted,writeAttemptEvidence,handoffStatus:handoff,
    siteAcknowledged:null,baselineCount:known.size,resultRouteObserved:routeObserved,validUniqueImages:seen.size,
    resultEvidenceConfirmed:routeObserved&&seen.size>0,...(handoffContract?{handoffContract}:{})};
  }
  return {bind,current,observe,route,capture,accept,assertPublish,snapshot,confirmUnpublishedDocumentReplacement};
 }
 function wrap(api,session){
  if(!session)return api;
  return {...api,
   currentUrl:async tabId=>{session.bind(tabId);return session.route();},
   collect:async(tabId,engine,context)=>{
    session.bind(tabId,engine);
    const expected=await session.route();
    if(context?.expectedUrl!==undefined&&context.expectedUrl!==expected)throw Error("RESULT_CONTEXT_CHANGED");
    const receipt=await session.capture?.(expected,context?.documentId);
    // The producer may settle or reject before a delayed callback completes.
    // A closed read must not add evidence or publish an abandoned batch.
    let active=true,images;
    const assertActive=()=>{if(!active)throw Error("RESULT_CONTEXT_CHANGED: COLLECTION_READ_CLOSED");};
    try{
     images=await api.collect(tabId,engine,{...context,...(receipt?.documentId?{expectedUrl:expected,documentId:receipt.documentId}:{}),onIntermediate:async batch=>{
       if(!active)return;
       let filtered;
       try{filtered=await session.accept(batch,expected,receipt,assertActive);}
       catch(error){if(!active)return;throw error;}
       if(active&&filtered.length)await context?.onIntermediate?.(filtered);
     }});
    }finally{active=false;}
    return session.accept(images,expected,receipt);
   },
   pagination:async(tabId,...args)=>{session.bind(tabId);const before=await session.route();const result=await api.pagination(tabId,...args);if(await session.route()!==before)throw Error("RESULT_CONTEXT_CHANGED");return result;},
   advanceDynamic:async(tabId,engine,...args)=>{session.bind(tabId,engine);const before=await session.route();const result=await api.advanceDynamic(tabId,engine,...args);if(await session.route()!==before)throw Error("RESULT_CONTEXT_CHANGED");return result;},
   ...(typeof api.bindPage==="function"?{bindPage:async(tabId,url,documentId)=>{session.bind(tabId);if(await session.route()!==url)throw Error("RESULT_CONTEXT_CHANGED");const bound=await api.bindPage(tabId,url,documentId);if(await session.route()!==url)throw Error("RESULT_CONTEXT_CHANGED");return bound;}}:{}),
   navigate:async(tabId,url,expected,context)=>{session.bind(tabId);const actual=await session.route(),before=new URL(actual),next=new URL(url);if(expected&&actual!==expected||before.origin!==next.origin||before.pathname!==next.pathname)throw Error("RESULT_CONTEXT_CHANGED");return api.navigate(tabId,url,actual,context);},
   ready:async(tabId,...args)=>{session.bind(tabId);await session.current();const result=await api.ready(tabId,...args);await session.current();return result;}
  };
 }
 return {make,wrap};
});
