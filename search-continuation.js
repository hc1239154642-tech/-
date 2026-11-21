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
function mergePageResults(all,pageImages,page,engineId){
  const items=Array.isArray(all)?all:[];
  const seen=new Set(items.filter(i=>i.engineId===engineId).map(identity));
  let added=0;
  for(const item of pageImages||[]){
    if(!item?.url&&!item?.originalUrl)continue;
    const key=identity(item);
    if(!key||seen.has(key))continue;
    seen.add(key);
    items.push({...item,engineId,searchPageNumber:page});
    added++;
  }
  return {items,added};
}
async function collect(tabId,engine,api,{maxPages=5,onPage}={}){
  const limit=boundedPages(maxPages),visited=new Set(),seen=new Set();
  const items=[],pages=[];
  let stoppedReason="PAGE_LIMIT";
  for(let page=1;page<=limit;page++){
    const url=await api.currentUrl(tabId);
    if(!url||visited.has(url)){stoppedReason="REPEATED_PAGE";break;}
    visited.add(url);
    let images;
    try{images=await api.collect(tabId,engine);}
    catch(error){
      if(page===1)throw error;
      stoppedReason="PAGE_COLLECTION_FAILED";break;
    }
    let added=0;const newImages=[];
    for(const item of images){
      const key=identity(item);if(!key||seen.has(key))continue;
      seen.add(key);const found={...item,searchPageNumber:page};items.push(found);newImages.push(found);added++;
    }
    pages.push({page,parsed:images.length,added});
    if(onPage)await onPage({page,parsed:images.length,added,total:items.length,maxPages:limit,newImages});
    if(page>=limit)break;
    const candidates=await api.pagination(tabId);
    const next=nextPage(url,candidates,[...visited]);
    if(!next){stoppedReason="NO_NEXT_PAGE";break;}
    await api.navigate(tabId,next);
    await api.ready(tabId);
    if(api.delay)await api.delay(page);
  }
  return {images:items,pages,stoppedReason,visitedPages:pages.length};
}
return {MAX_PAGES,boundedPages,nextPage,identity,mergePageResults,collect};
});
