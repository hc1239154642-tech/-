/* JingSou v1.19.30 optional result-page continuation.
 * Follow actual same-origin pagination links, never fabricate query parameters,
 * bypass login walls or treat upload pages as result pages.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.JingSouSearchContinuation=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MAX_PAGES=5;
function stopFor(error,isStopped,fallback){
 if(isStopped())return "USER_STOPPED";
 const code=String(error?.code||error?.message||error||"");
 if(/\b(?:RESULT_CONTEXT_CHANGED|SEARCH_TASK_CHANGED|TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|TASK_INTERRUPTED)\b/.test(code))return "RESULT_CONTEXT_CHANGED";
 return fallback;
}
function boundedPages(value){
  const n=Number(value);
  return Number.isInteger(n)?Math.max(1,Math.min(5,n)):5;
}
function nextPage(current,candidates,visited=[]){
  let page;
  try{page=new URL(current);}catch{return null;}
  if(!["http:","https:"].includes(page.protocol))return null;
  const seen=new Set(visited.map(u=>{try{const v=new URL(u);v.hash="";return v.href;}catch{return String(u);}}));
  seen.add(page.href.split("#")[0]);
  for(const entry of candidates||[]){
    const href=typeof entry==="string"?entry:entry?.href;
    if(typeof href!=="string"||href.length>2048)continue;
    let u;try{u=new URL(href,page);}catch{continue;}
    u.hash="";
    if(u.protocol!==page.protocol||u.origin!==page.origin||u.pathname!==page.pathname||seen.has(u.href))continue;
    // Only an explicitly marked next-page result link qualifies. No guessing
    // from page=, first/last links or arbitrary publisher links.
    if(typeof entry!=="object"||!entry.next)continue;
    if(u.search===page.search)continue;
    return u.href;
  }
  return null;
}
function identity(image){
  // Preserve engine boundaries. Within one engine, avoid repeating the same
  // original URL on page 1, 2 and 3. Do not downgrade to thumbnail URLs.
  const raw=String(image?.originalCandidateUrl||image?.originalUrl||image?.url||"");
  try{const u=new URL(raw);u.hash="";return u.href;}catch{return raw;}
}
function knownSources(image){
  const values=[image?.sourcePage,...(Array.isArray(image?.sourcePages)?image.sourcePages:[])];
  return [...new Set(values.filter(value=>typeof value==="string"&&(value.startsWith("https://")||value.startsWith("http://"))))];
}
function candidateUrls(image){
  const values=[image?.originalCandidateUrl,image?.originalUrl,image?.url,...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[])];
  return [...new Set(values.filter(value=>typeof value==="string"&&(value.startsWith("https://")||value.startsWith("http://"))))];
}
function joinProvenance(existing,incoming){
  const sourcePages=[...new Set([...knownSources(existing),...knownSources(incoming)])];
  const originalCandidateUrls=[...new Set([...candidateUrls(existing),...candidateUrls(incoming)])];
  const sourcePage=existing.sourcePage||sourcePages[0]||"";
  const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(existing.sourcePage===sourcePage&&same(existing.sourcePages,sourcePages)&&same(existing.originalCandidateUrls,originalCandidateUrls))return existing;
  return {...existing,sourcePage,sourcePages,originalCandidateUrls};
}
function mergePageResults(all,pageImages,page,engineId){
  const items=Array.isArray(all)?all:[];
  const seen=new Map();
  items.forEach((item,index)=>{
    if(item?.engineId===engineId){
      const key=identity(item);
      if(key&&!seen.has(key))seen.set(key,index);
    }
  });
  let added=0;
  for(const item of pageImages||[]){
    if(!item?.url&&!item?.originalUrl)continue;
    const key=identity(item);
    if(!key)continue;
    if(seen.has(key)){
      const index=seen.get(key);
      items[index]=joinProvenance(items[index],item);
      continue;
    }
    seen.set(key,items.length);
    items.push({...item,engineId,searchPageNumber:page,
      sourcePages:knownSources(item),originalCandidateUrls:candidateUrls(item)});
    added++;
  }
  return {items,added};
}
async function collect(tabId,engine,api,{maxPages=5,onPage,unlimited=false,isStopped=()=>false}={}){
  const startedAt=Date.now();
  const limit=unlimited?Infinity:boundedPages(maxPages),visited=new Set(),seen=new Map();
  const items=[],pages=[];
  let stoppedReason="PAGE_LIMIT",pendingDynamic=false,mode="first",initialOrigin="",initialPath="";
  let emptyDynamicBatches=0;
  const delayedLens=typeof engine?.id==="string"&&/^(google-lens|bing-visual|pinterest-lens)/.test(engine.id);
  for(let page=1;page<=limit;page++){
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    const pageStartedAt=Date.now();
    let url;
    try{url=await api.currentUrl(tabId);}catch(error){stoppedReason=stopFor(error,isStopped,"PAGE_URL_UNAVAILABLE");break;}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    if(!url){stoppedReason="PAGE_URL_UNAVAILABLE";break;}
    let pageUrl;try{pageUrl=new URL(url);}catch{stoppedReason="PAGE_URL_INVALID";break;}
    if(page===1){initialOrigin=pageUrl.origin;initialPath=pageUrl.pathname;}
    if(pageUrl.origin!==initialOrigin||pageUrl.pathname!==initialPath){
      stoppedReason="RESULT_CONTEXT_CHANGED";break;
    }
    if(!pendingDynamic&&visited.has(url)){stoppedReason="REPEATED_PAGE";break;}
    visited.add(url);
    let images,interimAdded=0,interimParsed=0,interimTouched=false,acceptIntermediate=true;
    const preservePartial=()=>{
      if(!interimAdded&&!interimTouched)return;
      pages.push({page,parsed:interimParsed,added:interimAdded,mode,partial:true,
        pageDurationMs:Math.max(0,Date.now()-pageStartedAt),elapsedMs:Math.max(0,Date.now()-startedAt)});
    };
    const ingest=(batch,undo=null)=>{
      let added=0;const newIndices=new Set(),updatedIndices=new Set();
      for(const item of batch||[]){
        if(!item?.url&&!item?.originalUrl)continue;
        const key=identity(item);if(!key)continue;
        if(seen.has(key)){
          const index=seen.get(key);
          const prior=items[index],merged=joinProvenance(prior,item);
          if(merged!==prior){
            if(undo&&index<undo.length&&!undo.previous.has(index))undo.previous.set(index,prior);
            items[index]=merged;
            if(!newIndices.has(index))updatedIndices.add(index);
          }
          continue;
        }
        seen.set(key,items.length);
        const found={...item,searchPageNumber:page,searchBatchMode:mode,
          sourcePages:knownSources(item),originalCandidateUrls:candidateUrls(item)};
        newIndices.add(items.length);items.push(found);added++;
      }
      return {added,newImages:[...newIndices].map(i=>items[i]),updatedImages:[...updatedIndices].map(i=>items[i])};
    };
    // Publish the first genuinely visible image records before a long lazy
    // scroll sweep ends. The collector calls this only for bounded DOM batches.
    const onIntermediate=async batch=>{
      if(!acceptIntermediate||isStopped()||!Array.isArray(batch)||!batch.length)return;
      const update=ingest(batch);
      interimAdded+=update.added;
      interimParsed+=batch.length;
      if(update.updatedImages.length)interimTouched=true;
      if((update.added||update.updatedImages.length)&&onPage&&!isStopped()){
        const pageDurationMs=Math.max(0,Date.now()-pageStartedAt);
        await onPage({page,parsed:batch.length,added:update.added,
          total:items.length,maxPages:unlimited?null:limit,
          newImages:update.newImages,updatedImages:update.updatedImages,mode:mode==="first"?"early-visible":mode,
          intermediate:true,pageDurationMs,
          elapsedMs:Math.max(0,Date.now()-startedAt)});
      }
    };
    try{
      images=await api.collect(tabId,engine,{page,mode,onIntermediate});
      if(!Array.isArray(images))throw new TypeError("Search collector must return an image array");
    }catch(error){
      stoppedReason=stopFor(error,isStopped,"PAGE_COLLECTION_FAILED");
      preservePartial();
      if(page===1&&!interimAdded&&stoppedReason==="PAGE_COLLECTION_FAILED")throw error;
      break;
    }finally{acceptIntermediate=false;}
    if(isStopped()){preservePartial();stoppedReason="USER_STOPPED";break;}
    const undo={length:items.length,previous:new Map()};
    const finalUpdate=ingest(images,undo);
    if(isStopped()){
      // Previously published intermediate slices are intentionally preserved.
      // This unpublished final delta is removed before returning.
      items.length=undo.length;
      for(const [index,record] of undo.previous)items[index]=record;
      preservePartial();stoppedReason="USER_STOPPED";break;
    }
    const pageAdded=interimAdded+finalUpdate.added;
    const pageDurationMs=Math.max(0,Date.now()-pageStartedAt);
    const elapsedMs=Math.max(0,Date.now()-startedAt);
    pages.push({page,parsed:images.length,added:pageAdded,mode,pageDurationMs,elapsedMs});
    if(onPage)await onPage({page,
      parsed:Math.max(finalUpdate.added,images.length-interimParsed),
      added:finalUpdate.added,total:items.length,
      maxPages:unlimited?null:limit,newImages:finalUpdate.newImages,updatedImages:finalUpdate.updatedImages,
      mode,intermediate:false,pageDurationMs,elapsedMs});
    // DOM still exposing exactly the old results after a dynamic advance
    // means the control did not load new results; never loop indefinitely.
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    emptyDynamicBatches=pendingDynamic&&!pageAdded?emptyDynamicBatches+1:0;
    if(emptyDynamicBatches>=(delayedLens?3:1)){stoppedReason="DYNAMIC_NO_NEW_RESULTS";break;}
    if(page>=limit)break;
    let candidates=[];
    try{candidates=await api.pagination(tabId);}catch(error){
      const reason=stopFor(error,isStopped,"");if(reason){stoppedReason=reason;break;}
    }
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    const next=nextPage(url,candidates,[...visited]);
    if(next){
      try{
        await api.navigate(tabId,next);
        if(isStopped()){stoppedReason="USER_STOPPED";break;}
        await api.ready(tabId);
        if(isStopped()){stoppedReason="USER_STOPPED";break;}
        if(api.delay)await api.delay(page);
      }catch(error){
        stoppedReason=stopFor(error,isStopped,"PAGE_NAVIGATION_FAILED");break;
      }
      pendingDynamic=false;mode="next-link";
      continue;
    }
    // Only perform bounded, page-local interactions: a visible "load more"
    // control or a measurable scroll-based expansion. The adapter must prove
    // it saw a change, rather than claiming an extra search result page.
    if(!api.advanceDynamic){stoppedReason="NO_NEXT_PAGE";break;}
    let advance;
    try{advance=await api.advanceDynamic(tabId,engine,{page,url});}
    catch(error){stoppedReason=stopFor(error,isStopped,"DYNAMIC_ADVANCE_FAILED");break;}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    if(!advance?.advanced){
      stoppedReason=advance?.reason||"NO_MORE_RESULTS";
      break;
    }
    pendingDynamic=true;
    mode=advance.mode==="load-more"?"load-more":"infinite-scroll";
    try{if(api.delay)await api.delay(page);}catch(error){stoppedReason=stopFor(error,isStopped,"DYNAMIC_ADVANCE_FAILED");break;}
  }
  return {images:items,pages,stoppedReason,visitedPages:pages.length};
}

return {MAX_PAGES,boundedPages,nextPage,identity,joinProvenance,mergePageResults,collect};
});
