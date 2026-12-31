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
const isKeywordSearchCategory=category=>category==="keyword"||category==="design";
function stopFor(error,isStopped,fallback){
 if(isStopped())return "USER_STOPPED";
 const code=String(error?.code||error?.message||error||"");
 if(/\b(?:RESULT_CONTEXT_CHANGED|SEARCH_TASK_CHANGED|TASK_CHANGED|SEARCH_TAB_REMOVED|SEARCH_TAB_CLOSED|TASK_INTERRUPTED)\b/.test(code))return "RESULT_CONTEXT_CHANGED";
 return fallback;
}
// A single terminal classification for every caller. Unknown or blocked
// reasons must not become a completed engine checkpoint.
const COMPLETE_STOPS=new Set(["PAGE_LIMIT","REPEATED_PAGE","DYNAMIC_NO_NEW_RESULTS","NO_NEXT_PAGE","NO_MORE_RESULTS","NO_SCROLL_SURFACE","SCROLL_AT_END","DYNAMIC_NO_CHANGE"]);
function isPartialStop(reason){return !COMPLETE_STOPS.has(reason);}
function boundedPages(value){
  const n=Number(value);
  return Number.isInteger(n)?Math.max(1,Math.min(5,n)):5;
}
// Newly discovered sites have no verified dynamic control adapter. Explicit links
// may be followed with the normal context guard; never click/scroll by assumption.
function continuationPolicy(engine){
 const id=typeof engine?.id==='string'?engine.id:'';
 const rule=globalThis.JingSouResolveResultRule ? globalThis.JingSouResolveResultRule(id) : (Object.hasOwn(globalThis.JingSouResultRules||{},id)?globalThis.JingSouResultRules[id]:null);
 const configured=rule?.continuation;
 if(['explicit-link-only','scroll-only','expand-then-scroll','expand-only','legacy-guarded'].includes(configured))return configured;
 return /^custom-v4-imu-[a-z0-9-]+-design$/.test(id)?'explicit-link-only':'legacy-guarded';
}
// Conservative pagination: the explicit link must preserve every non-page
// query field (including duplicate values). Unknown cursor formats fall back
// to the existing guarded dynamic collector rather than guessing a URL.
const PAGE_KEYS=new Set(['page','start','first','offset','pn','pageno','pageindex','pagenumber','pg','p']);
function paginationContext(a,b){
 const numeric=(u,k)=>{const vs=u.searchParams.getAll(k);return vs.length===1&&/^(0|[1-9]\d{0,8})$/.test(vs[0])?Number(vs[0]):null;};
 const keys=new Set([...a.searchParams.keys(),...b.searchParams.keys()]);let changed=0;
 for(const u of [a,b]){const seen=new Set();for(const k of u.searchParams.keys()){const low=k.toLowerCase();if(!PAGE_KEYS.has(low))continue;if(seen.has(low)||numeric(u,k)===null)return false;seen.add(low);}}
 for(const k of keys){const av=a.searchParams.getAll(k),bv=b.searchParams.getAll(k);if(JSON.stringify(av)===JSON.stringify(bv))continue;if(!PAGE_KEYS.has(k.toLowerCase()))return false;const before=av.length===0?0:numeric(a,k),after=numeric(b,k);if(before===null||after===null||after<=before)return false;changed++;}
 return changed===1;
}
// Isolated-world read-only DOM probe. No external lexical references.
function inspectLinks(expected){if(expected!==undefined&&location.href!==expected)throw Error('RESULT_CONTEXT_CHANGED');
    const candidates=[];let scanned=0;
    for(const node of document.querySelectorAll('a[href],link[rel~="next"][href]')){
      if(++scanned>4000)throw Error("PAGINATION_PROBE_INVALID");
      const rel=(node.getAttribute("rel")||"").toLowerCase().split(/\s+/);
      const label=(node.getAttribute("aria-label")||node.textContent||node.title||"").trim().slice(0,80);
      const className=typeof node.className==="string"?node.className:"";
      const explicit=rel.includes("next")||
        /^(?:下一页|下页|下一頁|next(?:\s+page)?|weiter|suivant|далее|следующая|次へ|次のページ|다음|siguiente|próxima|sonraki|›|»|→)(?:\s*[›»→>])?$/i.test(label)||
        /(?:^|[\s_-])(?:next-page|pagination-next|pager-next|nextbtn|nextpage)(?:$|[\s_-])/i.test(className)||
        /(?:^|[\s_-])(?:next-page|nextpage)(?:$|[\s_-])/i.test(node.id||"");
      if(explicit&&(node.localName==="link"||(!node.closest('[hidden],[aria-hidden="true"],[aria-disabled="true"],nav[aria-label="breadcrumb" i]')&&node.getClientRects().length>0&&getComputedStyle(node).visibility!=="hidden"))){if(candidates.length>=80)throw Error("PAGINATION_PROBE_INVALID");candidates.push({href:node.href,next:true});}
    }
    return candidates;
 }
function learnNumericPage(current,candidates,template){const next=nextPage(current,candidates);if(!next||typeof template!=='string'||template.split('{query}').length!==2)return null;let a,b,t;try{a=new URL(current);b=new URL(next);t=new URL(template.replace('{query}','JINGSOU_RULE_TEST'));}catch{return null;}if(t.origin!==a.origin||t.hash!==a.hash||t.username||t.password)return null;const token='JINGSOU_RULE_TEST',keys=new Set([...t.searchParams.keys(),...a.searchParams.keys()]);let substitutions=0;if(t.pathname!==a.pathname){const tp=t.pathname.split('/'),ap=a.pathname.split('/');if(tp.length!==ap.length)return null;for(let i=0;i<tp.length;i++){if(tp[i]===token){try{if(!/^[\p{L}\p{N} _-]{1,160}$/u.test(decodeURIComponent(ap[i])))return null;}catch{return null;}substitutions++;}else if(tp[i]!==ap[i])return null;}}for(const key of keys){const tv=t.searchParams.getAll(key),av=a.searchParams.getAll(key);if(tv.length!==av.length)return null;for(let i=0;i<tv.length;i++){if(tv[i].includes(token)){if(PAGE_KEYS.has(key.toLowerCase())||tv[i].split(token).length!==2)return null;const [prefix,suffix]=tv[i].split(token);if(!av[i].startsWith(prefix)||!av[i].endsWith(suffix)||av[i].length<=prefix.length+suffix.length)return null;substitutions++;}else if(tv[i]!==av[i])return null;}}if(substitutions!==1)return null;for(const [k,v] of a.searchParams.entries()){const bv=b.searchParams.getAll(k),tv=t.searchParams.getAll(k);if(PAGE_KEYS.has(k.toLowerCase())&&a.searchParams.getAll(k).length===1&&bv.length===1&&tv.length===1&&tv[0]===v&&/^\d{1,6}$/.test(v)&&Number(bv[0])===Number(v)+1)return {param:k,pages:2};}return null;}
function nextPageChoices(current,candidates,visited=[]){
  let page;
  try{page=new URL(current);}catch{return [];}
  if(!["http:","https:"].includes(page.protocol)||page.username||page.password)return [];
  const seen=new Set(visited.map(u=>{try{const v=new URL(u);v.hash="";return v.href;}catch{return String(u);}}));
  seen.add(page.href.split("#")[0]);
  const valid=new Set();
  for(const entry of Array.isArray(candidates)?candidates:[]){
    const href=typeof entry==="string"?entry:entry?.href;
    if(typeof href!=="string"||href.length>2048)continue;
    let u;try{u=new URL(href,page);}catch{continue;}
    u.hash="";
    if(u.username||u.password||u.protocol!==page.protocol||u.origin!==page.origin||u.pathname!==page.pathname||seen.has(u.href))continue;
    // Only an explicitly marked next-page result link qualifies. No guessing
    // from page=, first/last links or arbitrary publisher links.
    if(typeof entry!=="object"||entry.next!==true)continue;
    if(!paginationContext(page,u))continue;
    valid.add(u.href);
  }
  return [...valid];
}
function nextPage(current,candidates,visited=[]){const choices=nextPageChoices(current,candidates,visited);return choices.length===1?choices[0]:null;}
const SENSITIVE_QUERY_KEY=/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i;
function canonicalResourceIdentity(raw){
  if(typeof raw!=="string"||raw.length>8192)return "";
  try{const u=new URL(raw);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return "";
    for(const key of [...u.searchParams.keys()])if(SENSITIVE_QUERY_KEY.test(key))u.searchParams.delete(key);
    u.hash="";return u.href;
  }catch{return "";}
}
function identity(image){
  const raw=String(image?.originalCandidateUrl||image?.originalUrl||image?.url||"");
  if(/^data:image\//i.test(raw))return raw;
  // Invalid schemes, malformed URLs and embedded credentials are not stable
  // resource identities; do not let opaque strings enter replay/dedupe proofs.
  return canonicalResourceIdentity(raw);
}
function knownSources(image){
  const values=[image?.sourcePage,...(Array.isArray(image?.sourcePages)?image.sourcePages:[])];
  const sensitive=SENSITIVE_QUERY_KEY;
  return [...new Set(values.map(value=>{if(typeof value!=="string"||value.length>8192)return "";try{
    const u=new URL(value),host=u.hostname.toLowerCase().replace(/\.+$/,"");
    if(!["https:","http:"].includes(u.protocol)||u.username||u.password||
      /(^|\.)(?:bing\.com|google\.[a-z.]+|yandex\.[a-z.]+|ya\.ru|sogou\.com|tineye\.com|lenso\.ai|saucenao\.com|ascii2d\.net|iqdb\.org|(?:www\.)?baidu\.com(?:\.cn)?|image\.baidu\.com|graph\.baidu\.com|so\.com|(?:[a-z0-9-]+\.)*search\.yahoo\.com|startpage\.com|dogpile\.com|qwant\.com|oscobo\.com|gibiru\.com|swisscows\.com|leptons\.xyz|paulgo\.io|search\.naver\.com|duckduckgo\.com)$/.test(host))return "";
    for(const key of [...u.searchParams.keys()])if(sensitive.test(key))u.searchParams.delete(key);
    u.hash="";return u.href;
  }catch{return "";}}).filter(Boolean))];
}
function explicitCandidateValues(image){
  return [image?.originalCandidateUrl,image?.originalUrl,...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[])]
    .filter(value=>typeof value==="string"&&value.trim());
}
function candidateUrls(image){
  const explicit=explicitCandidateValues(image);
  // The preview URL is only a fallback when no explicit original candidate
  // exists; never contaminate the HD/original pool with a known thumbnail.
  const values=explicit.length?explicit:[image?.url];
  const byIdentity=new Map();
  for(const value of values){if(typeof value!=="string"||value.length>8192)continue;
    try{const u=new URL(value);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)continue;
      const key=canonicalResourceIdentity(value)||u.href;byIdentity.set(key,value);
    }catch{}
  }
  // Keep provenance bounded without discarding valid original candidates after entry 32.
  return [...byIdentity.values()].slice(-48);
}
function joinProvenance(existing,incoming){
  const sourcePages=[...new Set([...knownSources(existing),...knownSources(incoming)])];
  const explicitCandidates=[...explicitCandidateValues(existing),...explicitCandidateValues(incoming)];
  const candidateValues=explicitCandidates.length?explicitCandidates:[existing?.url,incoming?.url];
  const originalCandidateUrls=candidateUrls({originalCandidateUrls:candidateValues});
  const sourcePage=sourcePages.includes(existing.sourcePage)?existing.sourcePage:sourcePages[0]||"";
  // A newer signed URL may have the same canonical identity and candidate
  // list while still being the only currently fetchable URL. Refresh primary
  // candidates independently of provenance-array changes.
  const sameResource=value=>typeof value==="string"&&canonicalResourceIdentity(value)!==""&&
    canonicalResourceIdentity(value)===identity(existing);
  const incomingCandidate=sameResource(incoming?.originalCandidateUrl)?incoming.originalCandidateUrl:existing.originalCandidateUrl;
  const incomingOriginal=sameResource(incoming?.originalUrl)?incoming.originalUrl:existing.originalUrl;
  const sourcePageStatus=sourcePages.length?"found":"missing";
  const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(existing.sourcePage===sourcePage&&same(existing.sourcePages,sourcePages)&&
    same(existing.originalCandidateUrls,originalCandidateUrls)&&existing.sourcePageStatus===sourcePageStatus&&
    existing.originalCandidateUrl===incomingCandidate&&existing.originalUrl===incomingOriginal)return existing;
  const {sourcePageStatus:discardedStatus,...base}=existing;
  return {...base,
    ...(typeof incomingCandidate==="string"&&incomingCandidate?{originalCandidateUrl:incomingCandidate}:{}),
    ...(typeof incomingOriginal==="string"&&incomingOriginal?{originalUrl:incomingOriginal}:{}),
    sourcePage,sourcePages,originalCandidateUrls,
    ...(sourcePageStatus?{sourcePageStatus}:{})};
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
  for(const item of Array.isArray(pageImages)?pageImages:[]){
    if((!item?.url&&!item?.originalUrl)||(item.engineId&&item.engineId!==engineId))continue;
    const key=identity(item);
    if(!key)continue;
    if(seen.has(key)){
      const index=seen.get(key);
      items[index]=joinProvenance(items[index],item);
      continue;
    }
    seen.set(key,items.length);
    const sourcePages=knownSources(item);
    items.push({...item,engineId,searchPageNumber:page,sourcePage:sourcePages[0]||"",
      sourcePages,originalCandidateUrls:candidateUrls(item)});
    added++;
  }
  return {items,added};
}
// Store only a bounded digest of the observed cumulative image identities.
// Replaying a dynamic page is allowed only if every saved prefix matches.
async function replayFingerprint(items){
 const keys=[...new Set(items.map(identity).filter(Boolean))].sort();
 if(!keys.length||keys.length>2048||keys.some(x=>x.length>8192)||!globalThis.crypto?.subtle)return null;
 const bytes=new TextEncoder().encode(JSON.stringify(keys));
 if(bytes.length>4*1024*1024)return null;
 const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
}
function validReplayProofs(proofs,url){
 return typeof url==="string"&&url.length<=8192&&Array.isArray(proofs)&&proofs.length>=1&&proofs.length<=MAX_PAGES&&proofs.every((p,i)=>p&&p.page===i+1&&p.url===url&&(i===0?p.mode==="first":["load-more","infinite-scroll"].includes(p.mode))&&typeof p.digest==="string"&&/^[a-f0-9]{64}$/.test(p.digest));
}
async function collect(tabId,engine,api,{maxPages=5,onPage,onNext,onDynamic,resume=null,replay=null,captureReplayProof=false,allowReverseReplay=false,unlimited=false,isStopped=()=>false}={}){
  const startedAt=Date.now();
  const limit=unlimited?Infinity:boundedPages(maxPages),visited=new Set(),seen=new Map();
  const items=[],pages=[];
  let stoppedReason="PAGE_LIMIT",pendingDynamic=false,mode="first",initialOrigin="",initialPath="",expectedNext="",dynamicExpected="",contextPhase="";
  let previousDocument=null,nextDocument=null;
  const diagnoseContext=async(phase,url="",documentId=null)=>{
    contextPhase=phase;
    if(typeof api.contextProbe!=="function")return;
    try{
      const observed=await api.contextProbe(tabId,url,documentId);
      if(["TAB_REMOVED","URL_CHANGED","NAVIGATION_PENDING","PAGE_LOADING","DOCUMENT_REPLACED","DOCUMENT_UNREADABLE","ATTEMPT_CHANGED"].includes(observed))contextPhase=observed;
    }catch(error){contextPhase=/^(?:TASK_CHANGED|ATTEMPT_CHANGED)/.test(String(error?.message||error))?"ATTEMPT_CHANGED":"PROBE_FAILED";}
  };
  // Optional strict document fence supplied by the host; never silently
  // rebind a dynamic continuation to a reload of the same URL.
  const bound=typeof api.bindPage==="function";
  let startPage=1;
  if(replay!==null&&(!bound||unlimited||resume!==null||(!isKeywordSearchCategory(engine?.category)&&!(allowReverseReplay===true&&engine?.category==="reverse"))||!validReplayProofs(replay.proofs,replay.url)||replay.proofs.length>limit))throw Error("DYNAMIC_REPLAY_INVALID");
  const replayUntil=replay?.proofs.length||0;
  let replayVerified=!replay;
  if(resume!==null){
    if(!bound||unlimited||!Number.isInteger(resume.page)||resume.page<2||resume.page>limit||typeof resume.previousUrl!=="string"||nextPage(resume.previousUrl,[{href:resume.url,next:true}])!==resume.url)throw Error("RESUME_CHECKPOINT_INVALID");
    startPage=resume.page;mode="next-link";expectedNext=resume.url;visited.add(resume.previousUrl);
  }
  for(let page=startPage;page<=limit;page++){
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    const pageStartedAt=Date.now();
    let url;
    try{url=await api.currentUrl(tabId);}catch(error){stoppedReason=stopFor(error,isStopped,"PAGE_URL_UNAVAILABLE");break;}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    if(!url){stoppedReason="PAGE_URL_UNAVAILABLE";break;}
    if(page<=replayUntil&&(url!==replay.url||mode!==replay.proofs[page-1].mode))throw Error("DYNAMIC_REPLAY_CONTEXT_CHANGED");
    let pageUrl;try{pageUrl=new URL(url);}catch{stoppedReason="PAGE_URL_INVALID";break;}
    if(!["http:","https:"].includes(pageUrl.protocol)||pageUrl.username||pageUrl.password){stoppedReason="PAGE_URL_INVALID";break;}
    if(page===startPage){initialOrigin=pageUrl.origin;initialPath=pageUrl.pathname;}
    if(expectedNext&&pageUrl.href.split("#")[0]!==expectedNext){contextPhase="EXPECTED_NEXT_MISMATCH";stoppedReason="RESULT_CONTEXT_CHANGED";break;}
    expectedNext="";
    if(pendingDynamic&&dynamicExpected&&url!==dynamicExpected){contextPhase="DYNAMIC_URL_MISMATCH";stoppedReason="RESULT_CONTEXT_CHANGED";break;}
    if(pageUrl.origin!==initialOrigin||pageUrl.pathname!==initialPath){
      contextPhase="RESULT_ROUTE_MISMATCH";stoppedReason="RESULT_CONTEXT_CHANGED";break;
    }
    if(!pendingDynamic&&visited.has(url)){stoppedReason="REPEATED_PAGE";break;}
    let documentId=null;
    const assertPage=async()=>{
      if(await api.currentUrl(tabId)!==url){await diagnoseContext("URL_CHANGED",url,documentId);throw Error('RESULT_CONTEXT_CHANGED');}
      if(bound){
        let actual;try{actual=await api.bindPage(tabId,url,documentId);}catch(error){await diagnoseContext("BIND_CONTEXT_CHANGED",url,documentId);throw error;}
        if(typeof actual!=="string"||!actual||documentId!==null&&actual!==documentId){await diagnoseContext("DOCUMENT_REPLACED",url,documentId);throw Error('RESULT_CONTEXT_CHANGED');}
        documentId=actual;
      }
    };
    try{
      if(bound){documentId=pendingDynamic?previousDocument:nextDocument;await assertPage();previousDocument=documentId;nextDocument=null;}
    }catch(error){stoppedReason=stopFor(error,isStopped,"RESULT_CONTEXT_CHANGED");break;}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    visited.add(url);
    let images,interimAdded=0,interimParsed=0,interimTouched=false,acceptIntermediate=true,publicationError=null;
    const preservePartial=()=>{
      if(!interimAdded&&!interimTouched)return;
      pages.push({page,parsed:interimParsed,added:interimAdded,mode,partial:true,
        pageDurationMs:Math.max(0,Date.now()-pageStartedAt),elapsedMs:Math.max(0,Date.now()-startedAt)});
    };
    const eligible=item=>Boolean(item&&(item.url||item.originalUrl)&&(!item.engineId||item.engineId===engine.id)&&identity(item));
    const ingest=(batch,undo=null)=>{
      let added=0;const newIndices=new Set(),updatedIndices=new Set();
      for(const item of batch||[]){
        if(!eligible(item))continue;
        const key=identity(item);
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
      if(publicationError)throw publicationError;
      if(!acceptIntermediate||isStopped()||!Array.isArray(batch)||!batch.length)return;
      await assertPage();
      if(!acceptIntermediate||isStopped())return;
      batch=batch.filter(eligible);if(!batch.length)return;
      const update=ingest(batch);
      interimAdded+=update.added;
      interimParsed+=batch.length;
      if(update.updatedImages.length)interimTouched=true;
      if(page>replayUntil&&(update.added||update.updatedImages.length)&&onPage&&!isStopped()){
        const pageDurationMs=Math.max(0,Date.now()-pageStartedAt);
        try{await onPage({page,parsed:batch.length,added:update.added,
          total:items.length,maxPages:unlimited?null:limit,
          newImages:update.newImages,updatedImages:update.updatedImages,mode:mode==="first"?"early-visible":mode,
          intermediate:true,pageDurationMs,
          elapsedMs:Math.max(0,Date.now()-startedAt)});}catch(error){publicationError=error||Error("PAGE_PUBLICATION_FAILED");throw publicationError;}
      }
    };
    try{
      images=await api.collect(tabId,engine,{page,mode,onIntermediate,...(bound?{expectedUrl:url,documentId}:{})});
      acceptIntermediate=false;
      if(publicationError)throw publicationError;
      if(!Array.isArray(images))throw new TypeError("Search collector must return an image array");
      images=images.filter(eligible);
      if(!isStopped())await assertPage();
    }catch(error){
      if(publicationError)throw publicationError;
      stoppedReason=stopFor(error,isStopped,"PAGE_COLLECTION_FAILED");if(stoppedReason==="RESULT_CONTEXT_CHANGED")await diagnoseContext("COLLECT_CONTEXT_CHANGED",url,documentId);
      preservePartial();
      if(page===1&&!interimAdded&&stoppedReason==="PAGE_COLLECTION_FAILED")throw error;
      break;
    }finally{acceptIntermediate=false;}
    if(isStopped()){preservePartial();stoppedReason="USER_STOPPED";break;}
    // An empty final parse is not evidence of a completed result page or
    // a legitimate end of results. Keep published slices but do not advance
    // or mint a completed receipt until a nonempty final sample is observed.
    if(!images.some(item=>item&&(item.url||item.originalUrl)&&identity(item))){
      preservePartial();stoppedReason="RESULT_PARSE_EMPTY";break;
    }
    const undo={length:items.length,previous:new Map()};
    const finalUpdate=ingest(images,undo);
    const discardFinal=()=>{
      // Retain earlier intermediate slices but remove the unpublished final delta.
      items.length=undo.length;
      for(const [index,record] of undo.previous)items[index]=record;
      for(const [key,index] of seen)if(index>=undo.length)seen.delete(key);
    };
    if(isStopped()){
      discardFinal();preservePartial();stoppedReason="USER_STOPPED";break;
    }
    const pageAdded=interimAdded+finalUpdate.added;
    const pageDurationMs=Math.max(0,Date.now()-pageStartedAt);
    const elapsedMs=Math.max(0,Date.now()-startedAt);
    // A click/scroll with no newly identified image is not a completed page.
    // Preserve the last proven prefix; a later manual/resumed read can retry
    // without minting a receipt that cannot be reproduced by dynamic replay.
    if(pendingDynamic&&!pageAdded){
      if(page<=replayUntil)throw Error("DYNAMIC_REPLAY_EVIDENCE_CHANGED");
      if(onPage&&finalUpdate.updatedImages.length)await onPage({page,parsed:images.length,added:0,total:items.length,
        maxPages:unlimited?null:limit,newImages:[],updatedImages:finalUpdate.updatedImages,mode,
        intermediate:true,pageDurationMs,elapsedMs});
      stoppedReason="DYNAMIC_RESULTS_UNCONFIRMED";break;
    }
    let replayProof=null;
    if(bound&&(captureReplayProof||page<=replayUntil)&&pageAdded>0&&mode!=="next-link"){
      const digest=await replayFingerprint(items);
      if(isStopped()){discardFinal();preservePartial();stoppedReason="USER_STOPPED";break;}
      await assertPage();
      if(isStopped()){discardFinal();preservePartial();stoppedReason="USER_STOPPED";break;}
      if(digest)replayProof={page,url,mode,digest};
    }
    if(page<=replayUntil){
      if(!replayProof||replayProof.digest!==replay.proofs[page-1].digest)throw Error("DYNAMIC_REPLAY_EVIDENCE_CHANGED");
      if(page===replayUntil)replayVerified=true;
    }
    pages.push({page,parsed:images.length,added:pageAdded,mode,pageDurationMs,elapsedMs});
    if(onPage&&page>=replayUntil)await onPage({page,
      parsed:page<=replayUntil?0:Math.max(finalUpdate.added,images.length-interimParsed),
      added:page<=replayUntil?0:finalUpdate.added,total:items.length,
      maxPages:unlimited?null:limit,newImages:page<=replayUntil?[]:finalUpdate.newImages,updatedImages:page<=replayUntil?[]:finalUpdate.updatedImages,
      mode,intermediate:false,pageDurationMs,elapsedMs,...(bound?{documentId,pageUrl:url}:{}),...(replayProof?{replayProof}:{}),...(page===replayUntil?{replayed:true}:{})});
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    if(page>=limit)break;
    let candidates=[];
    try{candidates=await api.pagination(tabId,url,...(bound?[{documentId}]:[]));}catch(error){
      stoppedReason=stopFor(error,isStopped,"PAGINATION_PROBE_INVALID");break;
    }
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    // A navigation or button click may not run against a page replaced during the read-only probe.
    try{await assertPage();}catch(error){stoppedReason=stopFor(error,isStopped,'PAGE_URL_UNAVAILABLE');break;}
    if(isStopped()){stoppedReason='USER_STOPPED';break;}
    if(!Array.isArray(candidates)||candidates.length>80||candidates.some(x=>!x||typeof x!=="object"||typeof x.href!=="string"||!x.href.trim()||x.href.length>2048||x.next!==true)){stoppedReason="PAGINATION_PROBE_INVALID";break;}
    const policy=continuationPolicy(engine);
    const choices=nextPageChoices(url,candidates,[...visited]);
    if(choices.length>1){stoppedReason="AMBIGUOUS_NEXT_PAGE";break;}
    const next=choices[0];
    if(next&&["scroll-only","expand-then-scroll","expand-only"].includes(policy)){stoppedReason="SITE_POLICY_DYNAMIC_ONLY";break;}
    if(next){
      if(!replayVerified)throw Error("DYNAMIC_REPLAY_MODE_CHANGED");
      // Persist the observed link before navigation; a failed write must
      // abort, not be converted into a provider/navigation failure.
      if(bound&&onNext){await onNext({page,url,documentId,nextUrl:next});await assertPage();}
      if(isStopped()){stoppedReason="USER_STOPPED";break;}
      try{
        await api.navigate(tabId,next,url,...(bound?[{documentId}]:[]));
        if(isStopped()){stoppedReason="USER_STOPPED";break;}
        const ready=await api.ready(tabId,...(bound?[next,url,{documentId}]:[]));
        if(ready===false)throw Error('PAGE_NAVIGATION_FAILED');
        // A document-bound caller must provide a fresh document receipt.
        // Rebinding without one would accept an unrelated same-URL replacement.
        if(bound){
          if(!ready||typeof ready!=='object'||typeof ready.documentId!=='string'||!ready.documentId||ready.documentId===documentId)throw Error('RESULT_CONTEXT_CHANGED');
          nextDocument=ready.documentId;
        }
        if(isStopped()){stoppedReason="USER_STOPPED";break;}
        if(api.delay)await api.delay(page);
      }catch(error){
        stoppedReason=stopFor(error,isStopped,"PAGE_NAVIGATION_FAILED");if(stoppedReason==="RESULT_CONTEXT_CHANGED")await diagnoseContext("NAVIGATION_RECEIPT_INVALID",url,documentId);break;
      }
      expectedNext=next;pendingDynamic=false;mode="next-link";
      continue;
    }
    // Only perform bounded, page-local interactions: a visible "load more"
    // control or a measurable scroll-based expansion. The adapter must prove
    // it saw a change, rather than claiming an extra search result page.
    if(policy==="explicit-link-only"){stoppedReason="PAGINATION_POLICY_REVIEW";break;}
    if(!api.advanceDynamic){stoppedReason="NO_NEXT_PAGE";break;}
    // Journal the impending dynamic interaction before any click/scroll.
    if(bound&&onDynamic&&replayVerified){await onDynamic({page,url,documentId});await assertPage();}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    let advance;
    try{advance=await api.advanceDynamic(tabId,engine,{page,url,continuationPolicy:policy,...(page<replayUntil?{expectedDynamicMode:replay.proofs[page].mode}:{}),...(bound?{documentId}:{})});}
    catch(error){stoppedReason=stopFor(error,isStopped,"DYNAMIC_ADVANCE_FAILED");if(stoppedReason==="RESULT_CONTEXT_CHANGED")await diagnoseContext("DYNAMIC_ADVANCE_CONTEXT_CHANGED",url,documentId);break;}
    if(isStopped()){stoppedReason="USER_STOPPED";break;}
    if(!advance||typeof advance.advanced!=="boolean"||(advance.advanced&&advance.mode!==undefined&&!["load-more","infinite-scroll"].includes(advance.mode))||(!advance.advanced&&advance.reason!==undefined&&(typeof advance.reason!=="string"||advance.reason.length>100))){stoppedReason="DYNAMIC_ADVANCE_FAILED";break;}
    if(!advance.advanced){
      stoppedReason=advance?.reason||"NO_MORE_RESULTS";
      break;
    }
    pendingDynamic=true;dynamicExpected=url;
    mode=advance.mode==="load-more"?"load-more":"infinite-scroll";
    try{if(api.delay)await api.delay(page);}catch(error){stoppedReason=stopFor(error,isStopped,"DYNAMIC_ADVANCE_FAILED");break;}
  }
  if(!replayVerified)throw Error("DYNAMIC_REPLAY_INCOMPLETE");
  return {images:items,pages,stoppedReason,visitedPages:pages.length?pages[pages.length-1].page:startPage-1,...(contextPhase?{contextPhase}:{})};
}

return {MAX_PAGES,boundedPages,isPartialStop,continuationPolicy,nextPage,paginationContext,inspectLinks,learnNumericPage,identity,joinProvenance,mergePageResults,validReplayProofs,collect};
});
