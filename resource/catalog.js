/* Conservative catalog: match only explicit identifiers, keep source URLs. */
(function(root){'use strict';
const Identity=root.JingSouIdentity||(typeof require==='function'?require('./identity.js'):null);if(!Identity)throw Error('JingSouIdentity unavailable');
const types=['book','film','music','ppt','paper','model','software','image','other'];
function identity(type,value){const s=String(value||'').trim();if(type==='book'){const n=s.replace(/[-\s]/g,'').toUpperCase();if(/^\d{13}$/.test(n)&&/^97[89]/.test(n)&&[...n].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10===0)return 'isbn:'+n;if(/^\d{9}[\dX]$/.test(n)&&[...n].reduce((a,c,i)=>a+(c==='X'?10:Number(c))*(10-i),0)%11===0){const p='978'+n.slice(0,9);return 'isbn:'+p+((10-[...p].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10)%10);}}if(type==='film'&&/^tt\d{7,12}$/.test(s))return 'imdb:'+s;if(type==='music'&&/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(s.replace(/-/g,'')))return 'isrc:'+s.replace(/-/g,'').toUpperCase();if(type==='paper'&&/^10\.\d{4,9}\/\S+$/i.test(s))return 'doi:'+s.toLowerCase();return null;}
function url(raw){try{if(typeof raw!=='string'||raw.length>8192)return null;const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192)return null;return u.href;}catch{return null;}}
const metadataFields=['author','publisher','year','artist','album','duration','format','pages','edition','editable','license'];
function metadata(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};return Object.fromEntries(metadataFields.filter(k=>Object.hasOwn(raw,k)&&typeof raw[k]==='string'&&raw[k].trim()).map(k=>[k,raw[k].trim().slice(0,256).trimEnd()]));}
function publisherImage(raw,sourcePage){
 if(!raw||raw.sourcePage!==sourcePage||raw.authorityVerified!==false||raw.originalVerified!==false||raw.reads!==2||raw.state!=='publisher-declaration-byte-matched'||!Number.isSafeInteger(raw.width)||raw.width<1||!Number.isSafeInteger(raw.height)||raw.height<1||!Number.isSafeInteger(raw.width*raw.height)||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256)||typeof raw.checkedAt!=='string'||!Number.isFinite(Date.parse(raw.checkedAt)))return null;
 if(!Array.isArray(raw.claims)||!raw.claims.length||raw.claims.length>2||new Set(raw.claims).size!==raw.claims.length||raw.claims.some(x=>!['image-src','imageobject-content-url'].includes(x)))return null;
 const valid=value=>{const href=url(value);if(!href||href!==value||value.length>2048)return null;const u=new URL(href);return u.protocol==='https:'&&!u.port&&!u.search&&!u.hash?u:null;};
 const page=valid(sourcePage),image=valid(raw.url);
 if(!page||page.pathname==='/'||!image||page.origin!==image.origin)return null;
 return {state:raw.state,sourcePage,url:raw.url,claims:[...raw.claims],width:raw.width,height:raw.height,sha256:raw.sha256,reads:2,authorityVerified:false,originalVerified:false,checkedAt:raw.checkedAt};
}
// Preserve first-result and source order, but index source identity instead of
// scanning a growing source list for every duplicate or additional source.
function aggregate(batches){const map=new Map(),sourcesByKey=new Map();for(const b of batches){for(const x of b.items){const href=url(x.url);if(!href||typeof x.title!=='string'||!x.title.trim())continue;const type=types.includes(x.type)?x.type:'other',id=identity(type,x.identifier),key=id||'url:'+href;let r=map.get(key);if(!r){r={key,type,title:x.title.slice(0,512),identifier:id,cover:url(x.cover),sources:[]};map.set(key,r);sourcesByKey.set(key,new Map());}const bySite=sourcesByKey.get(key);let seen=bySite.get(b.siteId);if(!seen){seen=new Set();bySite.set(b.siteId,seen);}if(seen.has(href))continue;seen.add(href);const meta=metadata(x.metadata),image=publisherImage(x.publisherImage,href);r.sources.push({siteId:b.siteId,site:String(b.site),url:href,title:x.title.slice(0,512),...(b.sourceIdentity?{sourceIdentity:b.sourceIdentity}:{}),...(b.searchTaskId?{searchTaskId:b.searchTaskId,targetRunId:b.targetRunId}:{}),...(Object.keys(meta).length?{metadata:meta}:{}),...(image?{publisherImage:image}:{})});}}return [...map.values()];}
function filter(rows,type,q){const needle=String(q||'').normalize('NFKC').toLowerCase().trim();return rows.filter(r=>(type==='all'||r.type===type)&&(!needle||[r.title,r.identifier,...r.sources.flatMap(s=>[s.title,...Object.values(s.metadata||{})])].some(x=>String(x||'').normalize('NFKC').toLowerCase().includes(needle))));}
// Validate persisted snapshots before displaying; reject malformed or oversized input.
// Optional capture-time bookmark provenance; old snapshots remain readable without it.
function sourceIdentity(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='browserId,namespace,origin'||typeof raw.namespace!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(raw.namespace)||typeof raw.browserId!=='string'||!raw.browserId||raw.browserId.length>128||/[\x00-\x1f\x7f]/.test(raw.browserId))return null;
 try{const u=new URL(raw.origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==raw.origin)return null;}catch{return null;}
 return {namespace:raw.namespace,browserId:raw.browserId,origin:raw.origin};
}
function bookmarkTargetOrNull(taskId,siteId){try{return Identity.bookmarkTargetRunId(taskId,siteId);}catch{return null;}}
function restore(raw){if(!raw||typeof raw!=='object'||typeof raw.query!=='string'||!raw.query.trim()||raw.query.length>512||!Number.isInteger(raw.requested)||raw.requested<1||raw.requested>(raw.searchTaskId!==undefined?30:10)||!Array.isArray(raw.batches)||!raw.batches.length||raw.batches.length>raw.requested||!Array.isArray(raw.errors)||raw.errors.length!==raw.requested-raw.batches.length||Array.from(raw.errors).some(x=>typeof x!=='string')||typeof raw.createdAt!=='string'||!Number.isFinite(Date.parse(raw.createdAt)))return null;
 let searchTaskId=null;
 if(raw.searchTaskId!==undefined){try{searchTaskId=Identity.bookmarkSearchTaskId(raw.searchTaskId);}catch{return null;}}
 // Search-bound snapshots must retain the exact plan that created their target identities.
 // Legacy snapshots without a searchTaskId remain readable without a plan.
 if(searchTaskId&&raw.plan===undefined)return null;
 const ids=new Set(),batches=[];for(const b of raw.batches){if(!b||typeof b.siteId!=='string'||!b.siteId||b.siteId.length>256||ids.has(b.siteId)||typeof b.site!=='string'||!Array.isArray(b.items)||!b.items.length||b.items.length>200)return null;ids.add(b.siteId);const items=[];for(const x of b.items){if(!x||typeof x.title!=='string'||!x.title.slice(0,512).trim()||!url(x.url)||x.url.length>8192)return null;const image=publisherImage(x.publisherImage,x.url);items.push({title:x.title.slice(0,512),url:url(x.url),cover:url(x.cover),type:types.includes(x.type)?x.type:'other',identifier:typeof x.identifier==='string'?x.identifier.slice(0,256):'',...(Object.keys(metadata(x.metadata)).length?{metadata:metadata(x.metadata)}:{}),...(image?{publisherImage:image}:{})});}const identity=b.sourceIdentity===undefined?null:sourceIdentity(b.sourceIdentity);if(b.sourceIdentity!==undefined&&(!identity||items.some(x=>new URL(x.url).origin!==identity.origin)))return null;const targetRunId=searchTaskId?bookmarkTargetOrNull(searchTaskId,b.siteId):null;if(searchTaskId&&(!targetRunId||b.searchTaskId!==searchTaskId||b.targetRunId!==targetRunId)||!searchTaskId&&(b.searchTaskId!==undefined||b.targetRunId!==undefined))return null;batches.push({siteId:b.siteId.slice(0,256),site:b.site.slice(0,512),items,...(identity?{sourceIdentity:identity}:{}),...(searchTaskId?{searchTaskId,targetRunId}:{})});}
 const result={query:raw.query,requested:raw.requested,batches,errors:raw.errors.map(x=>String(x).slice(0,1024)),createdAt:raw.createdAt,...(searchTaskId?{searchTaskId}:{})};
 if(raw.plan!==undefined){if(!Array.isArray(raw.plan)||raw.plan.length!==raw.requested)return null;const seen=new Set();for(const p of raw.plan){if(!p||typeof p.id!=='string'||!p.id||p.id.length>256||seen.has(p.id)||!url(p.url)||typeof p.ruleKey!=='string'||p.ruleKey.length>4096||searchTaskId&&(!bookmarkTargetOrNull(searchTaskId,p.id)||p.targetRunId!==bookmarkTargetOrNull(searchTaskId,p.id))||!searchTaskId&&p.targetRunId!==undefined)return null;seen.add(p.id);}if([...ids].some(id=>!seen.has(id)))return null;const planned=new Map(raw.plan.map(p=>[p.id,new URL(p.url).origin]));if(batches.some(b=>b.items.some(x=>new URL(x.url).origin!==planned.get(b.siteId))))return null;result.plan=raw.plan.map(p=>({id:p.id,url:url(p.url),ruleKey:p.ruleKey,...(searchTaskId?{targetRunId:p.targetRunId}:{})}));}
 return result;}
function retryPlan(saved,query,plan,{extendSearchTaskId=null}={}){
 const exact=saved?.plan&&JSON.stringify(saved.plan)===JSON.stringify(plan);
 const extended=!!(saved?.searchTaskId&&extendSearchTaskId===saved.searchTaskId&&Array.isArray(saved.plan)&&Array.isArray(plan)&&plan.length>saved.plan.length&&plan.length<=30&&JSON.stringify(saved.plan)===JSON.stringify(plan.slice(0,saved.plan.length))&&new Set(plan.map(p=>p?.id)).size===plan.length&&plan.every(p=>p?.id&&p.targetRunId===Identity.bookmarkTargetRunId(saved.searchTaskId,p.id)));
 if(!saved?.plan||saved.query!==query||(!exact&&!extended)||(!saved.errors.length&&!extended))throw Error('重试要求原查询、网站及规则完全一致，并有失败站点；补采仅允许原任务已核验站点追加');
 const done=new Set(saved.batches.map(b=>b.siteId));return plan.filter(p=>!done.has(p.id));
}
// Resumable, data-only checkpoint. It binds every completed station to the exact plan
// and original resource snapshot; no network action is executed during validation.
function task(raw){
 if(!raw||![1,2].includes(raw.version)||!['new','retry'].includes(raw.mode)||typeof raw.base!=='string'||typeof raw.query!=='string'||!raw.query.trim()||raw.query.length>512||typeof raw.startedAt!=='string'||!Number.isFinite(Date.parse(raw.startedAt))||!Array.isArray(raw.plan)||raw.plan.length<1||raw.plan.length>(raw.version===2?30:10)||!Array.isArray(raw.completed)||raw.completed.length>raw.plan.length)throw Error('未完成任务记录损坏');
 const searchTaskId=raw.version===2?Identity.bookmarkSearchTaskId(raw.searchTaskId):null;if(raw.version===2&&!searchTaskId)throw Error('未完成任务搜索身份损坏');
 const byId=new Map(),plan=[];for(const p of raw.plan){if(!p||typeof p.id!=='string'||!p.id||p.id.length>256||byId.has(p.id)||url(p.url)!==p.url||typeof p.ruleKey!=='string'||!p.ruleKey||p.ruleKey.length>4096||searchTaskId&&p.targetRunId!==Identity.bookmarkTargetRunId(searchTaskId,p.id)||!searchTaskId&&p.targetRunId!==undefined)throw Error('未完成任务计划损坏');let key;try{key=JSON.parse(p.ruleKey);}catch{throw Error('未完成任务规则损坏');}if(!key||typeof key.scrolling!=='boolean'||!key.rule||typeof key.rule!=='object'||Array.isArray(key.rule))throw Error('未完成任务规则损坏');const row={id:p.id,url:p.url,ruleKey:p.ruleKey,...(searchTaskId?{targetRunId:p.targetRunId}:{})};byId.set(row.id,row);plan.push(row);}
 const done=new Set(),completed=[];for(const o of raw.completed){if(!o||!byId.has(o.id)||done.has(o.id)||((o.batch!==undefined)===(o.error!==undefined)))throw Error('未完成任务结果损坏');done.add(o.id);
  if(o.batch!==undefined){const valid=restore({query:raw.query,requested:1,batches:[o.batch],errors:[],createdAt:raw.startedAt,...(searchTaskId?{searchTaskId,plan:[byId.get(o.id)]}:{})});if(!valid||valid.batches[0].siteId!==o.id||valid.batches[0].items.some(x=>new URL(x.url).origin!==new URL(byId.get(o.id).url).origin))throw Error('未完成任务来源不匹配');completed.push({id:o.id,batch:valid.batches[0]});}
  else{if(typeof o.error!=='string'||!o.error.trim()||o.error.length>1024)throw Error('未完成任务错误记录损坏');completed.push({id:o.id,error:o.error});}
 }
 return {version:raw.version,mode:raw.mode,base:raw.base,query:raw.query,startedAt:raw.startedAt,plan,completed,...(searchTaskId?{searchTaskId}:{})};
}
// Bind a verified bookmark-search sample to the exact task, target and live result document before collection.
function assertBookmarkSample(row,sample){
 if(!row||typeof row!=='object')throw Error('书签采集行无效');
 if(!row.searchTaskId){
  if(row.targetRunId!==undefined)throw Error('书签采集目标缺少搜索任务身份');
  return true;
 }
 let expectedRunId=null;try{expectedRunId=Identity.bookmarkTargetRunId(row.searchTaskId,row.id);}catch{}
 const dispatch=root.ResourceBookmarkDispatch||(typeof require==='function'?require('./bookmark-dispatch.js'):null);
 if(typeof row.id!=='string'||expectedRunId===null||row.targetRunId!==expectedRunId||
    !sample||sample.searchTaskId!==row.searchTaskId||sample.targetRunId!==row.targetRunId||
    !Number.isSafeInteger(sample.id)||sample.id<0||typeof sample.documentId!=='string'||!sample.documentId||
    typeof sample.url!=='string'||!url(sample.url)||url(sample.url)!==url(Array.isArray(row.pages)&&row.pages.length?row.pages[0]:row.url)||
    !dispatch?.validNativeItems(sample.items))
  throw Error('书签搜索结果样本与采集任务身份或文档不匹配');
 return true;
}
// Shared origin and capture-time identity fence for restore and task recovery.
function assertBatchSource(b,site){if(!site||site.disabled||b.items.some(x=>new URL(x.url).origin!==new URL(site.url).origin)||b.sourceIdentity&&(b.sourceIdentity.namespace!==site.sourceNamespace||b.sourceIdentity.browserId!==site.browserId||b.sourceIdentity.origin!==new URL(site.url).origin))throw Error('采集来源与书签不一致');}
// Portable archive validation: no imported code, no implicit remapping of site IDs.
function archive(raw,hub,collector){
 if(!raw||raw.format!=='jingsou-resource-hub'||raw.version!==1||!raw.data||typeof raw.data!=='object')throw Error('不支持的资源库备份格式');
 return library(raw.data,hub,collector,false);
}
function library(d,hub,collector,legacy=false){
 if(!d||typeof d!=='object')throw Error('无效资源库');const tree=hub.normalize(d.tree);
 function checkIds(original,normalized){for(let i=0;i<normalized.length;i++){if(original[i].id!==normalized[i].id&&!(legacy&&original[i].id===undefined))throw Error('备份书签编号与层级不一致');if(normalized[i].children)checkIds(original[i].children,normalized[i].children);}}checkIds(d.tree,tree);
 const sites=new Map(hub.flatten(tree).map(n=>[n.id,n]));
 function validateMap(map,check){if(!map||typeof map!=='object'||Array.isArray(map))throw Error('无效规则表');const out={};for(const [id,v] of Object.entries(map)){const site=sites.get(id);if(!site||site.disabled)throw Error('规则未绑定有效书签：'+id);out[id]=check(site,v);}return out;}
 const rules=validateMap(d.rules,(site,v)=>{if(typeof v!=='string')throw Error('无效搜索模板');if(v)hub.searchUrl(site,v,'archive-test');return v;});
 const collectRules=validateMap(d.collectRules,(site,v)=>{const r=collector.rule(v);if(r.pagination)collector.pageUrls(hub.searchUrl(site,rules[site.id],"archive-test"),r,rules[site.id]);return r;});
 const collection=d.collection==null?null:restore(d.collection);if(d.collection!=null&&!collection)throw Error('无效资源快照');
 if(collection)for(const b of collection.batches)assertBatchSource(b,sites.get(b.siteId));
 if(collection?.plan)for(const p of collection.plan){const site=sites.get(p.id);if(!site||site.disabled||new URL(p.url).origin!==new URL(site.url).origin)throw Error('重试计划来源与书签不一致');}
 return {tree,rules,collectRules,collection};
}
// Explicit, local-only handoff of a saved bookmark collection to the existing gallery.
// A cover is a preview, never evidence that an original image was verified.
async function bookmarkGallerySnapshot(raw,history,quality,cryptoProvider=globalThis.crypto){
 const c=restore(raw);if(!c?.searchTaskId||!c.plan)throw Error('BOOKMARK_GALLERY_COLLECTION_INVALID');
 const taskId=Identity.bookmarkSearchTaskId(c.searchTaskId),createdAt=Date.parse(c.createdAt);
 if(!Number.isSafeInteger(createdAt)||createdAt<1||!quality?.externalDownloadUrl||!cryptoProvider?.subtle)throw Error('BOOKMARK_GALLERY_CONTEXT_INVALID');
 const records=Array.isArray(history)?history.filter(h=>h?.taskId===taskId||h?.id===taskId):[];
 const h=records[0];if(records.length!==1||h.id!==taskId||h.taskId!==taskId||h.searchTaskId!==taskId||h.bookmarkSearch!==true||!['completed','partial','cancelled'].includes(h.status)||h.value!==c.query||!Array.isArray(h.bookmarkTargets))throw Error('BOOKMARK_GALLERY_HISTORY_UNCONFIRMED');
 const sha=async value=>Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
 const imageRows=[],engineStatuses={},seen=new Set(),batches=[];let skipped=0;
 for(const b of c.batches){
  const planned=c.plan.find(p=>p.id===b.siteId),matches=h.bookmarkTargets.filter(t=>t?.bookmarkId===b.siteId),t=matches[0];
  if(!planned||matches.length!==1||t.targetRunId!==b.targetRunId||t.searchMode!=='native'||t.status!=='completed'||t.collectionStatus!=='collected'||t.collectedCount!==b.items.length||t.host!==new URL(planned.url).hostname.toLowerCase())throw Error('BOOKMARK_GALLERY_TARGET_UNCONFIRMED');
  const engineId='bookmark:'+await sha(b.siteId);batches.push({engineId,fingerprint:await sha(JSON.stringify(b))});let count=0;
  for(const item of b.items){
   const page=quality.externalDownloadUrl(item.url),cover=quality.externalDownloadUrl(item.cover);
   if(!page||!cover||page.protocol!=='https:'||cover.protocol!=='https:'||page.origin!==cover.origin||page.href===cover.href){skipped++;continue;}
   const resultId='bookmark:'+await sha(JSON.stringify([b.siteId,page.href,cover.href]));
   if(seen.has(resultId)){skipped++;continue;}seen.add(resultId);count++;
   imageRows.push({resultId,engineId,engineName:b.site,sourceEngineNames:[b.site],sourceEngines:[engineId],url:cover.href,sourcePage:page.href,sourcePages:[page.href],title:item.title,width:0,height:0,searchTaskId:taskId,engineRunId:Identity.engineRunId(taskId,engineId),galleryId:Identity.galleryId(taskId),galleryItemId:Identity.galleryItemId(taskId,createdAt,engineId,resultId,cover.href),bookmarkTargetRunId:b.targetRunId,originalVerified:false,originalBytesVerified:false,type:item.type,identifier:item.identifier,...(item.metadata?{metadata:structuredClone(item.metadata)}:{})});
  }
  engineStatuses[engineId]={name:b.site,status:'saved-results',count,resourceCount:b.items.length};
 }
 // Retain the historical per-site terminal view, even when a site supplied no covers.
 // A failed/empty receipt is never promoted to a successful search or executable engine.
 for(const planned of c.plan){
  const engineId='bookmark:'+await sha(planned.id);if(Object.hasOwn(engineStatuses,engineId))continue;
  const matches=h.bookmarkTargets.filter(t=>t?.bookmarkId===planned.id),t=matches[0],host=new URL(planned.url).hostname.toLowerCase();
  const exact=matches.length===1&&t.targetRunId===planned.targetRunId&&t.searchMode==='native'&&t.status==='completed'&&t.host===host&&t.collectedCount===0;
  const state=exact&&t.collectionStatus==='failed'?'failed':exact&&t.collectionStatus==='empty'?'no-results':'partial';
  const name=exact&&typeof t.title==='string'&&t.title.trim()?t.title.slice(0,180):host;
  engineStatuses[engineId]={name,status:state,count:0,resourceCount:0,diagnosis:state==='failed'?'BOOKMARK_COLLECTION_FAILED':state==='no-results'?'BOOKMARK_COLLECTION_EMPTY':'BOOKMARK_COLLECTION_STATUS_UNCONFIRMED'};
 }
 if(!imageRows.length)throw Error('BOOKMARK_GALLERY_NO_SAFE_COVERS');
 const fingerprint=await sha(JSON.stringify(c));
 return {taskId,createdAt,updatedAt:createdAt,pageTitle:'书签资源封面 · '+c.query,pageUrl:'',engineCategory:'keyword',searchValue:c.query,sourceImage:'',images:imageRows,engineStatuses,running:false,initialSearchRunning:false,status:c.errors.length?'partial':'completed',bookmarkGallery:{version:2,searchTaskId:taskId,fingerprint,planFingerprint:await sha(JSON.stringify([c.query,c.plan])),batches,previewCount:imageRows.length,skipped,partial:c.errors.length>0}};
}
// A previous v2 plan hash must match an exact ordered prefix. Every added
// target must also have an independent native history collection receipt.
async function bookmarkGalleryPlanCompatible(marker,collection,history,cryptoProvider){
 const plan=collection.plan,record=history.find(h=>h?.id===collection.searchTaskId&&h.searchTaskId===collection.searchTaskId);
 if(!Array.isArray(plan)||plan.length>30||!Array.isArray(record?.bookmarkTargets)||!cryptoProvider?.subtle)return false;
 for(let n=1;n<plan.length;n++){
  const digest=Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([collection.query,plan.slice(0,n)])))),v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==marker.planFingerprint)continue;
  return plan.slice(n).every(p=>{
   const matches=record.bookmarkTargets.filter(t=>t.bookmarkId===p.id),t=matches[0];
   return matches.length===1&&t.targetRunId===p.targetRunId&&t.searchMode==='native'&&t.status==='completed'&&t.host===new URL(p.url).hostname.toLowerCase()&&['collected','failed','empty'].includes(t.collectionStatus)&&Number.isSafeInteger(t.collectedCount)&&(t.collectionStatus==='collected'?t.collectedCount>0:t.collectedCount===0);
  });
 }
 return false;
}
function sameGalleryData(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>sameGalleryData(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameGalleryData(a[k],b[k]));}
async function publishBookmarkGallery({storage,locks,quality,expected,cryptoProvider=globalThis.crypto}){
 if(!storage?.get||!storage?.set||!locks?.request||!quality?.withGalleryStorage)throw Error('BOOKMARK_GALLERY_STORAGE_UNAVAILABLE');
 const key='resourceHubAlphaV1';
 return locks.request(key,()=>quality.withGalleryStorage(locks,async()=>{
  const current=await storage.get([key,key+'BookmarkCollectionReceiptPending','searchHistory']);
  if(current[key+'BookmarkCollectionReceiptPending']!=null)throw Error('BOOKMARK_GALLERY_HISTORY_PENDING');
  const actual=restore(current[key]?.collection),wanted=restore(expected);
  if(!actual||!wanted||!sameGalleryData(actual,wanted))throw Error('BOOKMARK_GALLERY_COLLECTION_CHANGED');
  const snapshot=await bookmarkGallerySnapshot(actual,current.searchHistory,quality,cryptoProvider),named='galleryTask:'+snapshot.taskId;
  const saved=await storage.get([named,'extractedImages','searchHistory']),prior=saved[named];
  if(!sameGalleryData(saved.searchHistory,current.searchHistory))throw Error('BOOKMARK_GALLERY_HISTORY_CHANGED');
  if(saved.extractedImages?.taskId===snapshot.taskId)throw Error('BOOKMARK_GALLERY_EXISTING_ALIAS');
  let next=snapshot;
  if(prior!==undefined){
   const marker=prior?.bookmarkGallery,fresh=snapshot.bookmarkGallery;
   if(prior?.taskId!==snapshot.taskId||!Number.isSafeInteger(prior.createdAt)||prior.createdAt<1||prior.searchValue!==snapshot.searchValue||prior.running||prior.initialSearchRunning||![1,2].includes(marker?.version)||marker.searchTaskId!==snapshot.taskId||!Array.isArray(prior.images))throw Error('BOOKMARK_GALLERY_EXISTING_CONFLICT');
   const exactReopen=marker.fingerprint===fresh.fingerprint&&marker.version===2;
   // A v1 snapshot can only be upgraded against its unchanged source. A v2
   // retry must prove that every previously saved successful batch is intact.
   const priorBatches=marker.version===1&&marker.fingerprint===fresh.fingerprint?fresh.batches:marker.batches;
   const byEngine=new Map(fresh.batches.map(b=>[b.engineId,b]));
   const planChanged=marker.version===2&&marker.planFingerprint!==fresh.planFingerprint;
   const planCompatible=!planChanged||await bookmarkGalleryPlanCompatible(marker,actual,current.searchHistory,cryptoProvider);
   const batchCompatible=Array.isArray(priorBatches)&&priorBatches.every((b,index)=>{
    const now=b&&byEngine.get(b.engineId);
    if(!b||!now||fresh.batches[index]?.engineId!==b.engineId)return false;
    if(now.fingerprint===b.fingerprint)return true;
    // Same-plan retry may append results to an existing engine, but it may
    // never replace, reorder or erase an already published result. Plan
    // extension remains a separate path and requires its own target receipts.
    if(planChanged)return false;
    const oldStatus=prior.engineStatuses?.[b.engineId],newStatus=snapshot.engineStatuses?.[b.engineId];
    if(!oldStatus||!newStatus||newStatus.resourceCount<oldStatus.resourceCount||newStatus.count<oldStatus.count)return false;
    const oldIds=prior.images.filter(i=>i?.engineId===b.engineId).map(i=>i.resultId);
    const newIds=snapshot.images.filter(i=>i?.engineId===b.engineId).map(i=>i.resultId);
    return oldIds.every((id,i)=>newIds[i]===id);
   });
   if(!Array.isArray(priorBatches)||!priorBatches.length||new Set(priorBatches.map(b=>b?.engineId)).size!==priorBatches.length||!batchCompatible||!planCompatible)throw Error('BOOKMARK_GALLERY_EXISTING_CONFLICT');
   const oldEngines=new Set(priorBatches.map(b=>b.engineId)),freshRows=new Map(snapshot.images.map(i=>[i.resultId,i])),seenIds=new Set();
   const samePublishedRow=(a,b)=>['resultId','engineId','engineName','sourceEngineNames','sourceEngines','url','sourcePage','sourcePages','title','width','height','searchTaskId','engineRunId','galleryId','galleryItemId','bookmarkTargetRunId','type','identifier'].every(k=>sameGalleryData(a?.[k],b?.[k]))&&sameGalleryData(a?.metadata??null,b?.metadata??null);
   for(const i of prior.images){const row=freshRows.get(i?.resultId);if(!row||seenIds.has(i.resultId)||!oldEngines.has(i.engineId)||!samePublishedRow(i,row)||i.galleryItemId!==Identity.galleryItemId(prior.taskId,prior.createdAt,i.engineId,i.resultId,i.url))throw Error('BOOKMARK_GALLERY_EXISTING_CONFLICT');seenIds.add(i.resultId);}
   for(const engineId of oldEngines){const oldIds=prior.images.filter(i=>i?.engineId===engineId).map(i=>i.resultId),newIds=snapshot.images.filter(i=>i?.engineId===engineId).map(i=>i.resultId);if(!oldIds.every((id,index)=>newIds[index]===id))throw Error('BOOKMARK_GALLERY_EXISTING_CONFLICT');}
   if(exactReopen){
    if(!priorBatches.every((b,index)=>b.engineId===fresh.batches[index]?.engineId&&b.fingerprint===fresh.batches[index]?.fingerprint))throw Error('BOOKMARK_GALLERY_EXISTING_CONFLICT');
    const final=await storage.get([key,key+'BookmarkCollectionReceiptPending','searchHistory',named,'extractedImages']);
    if(final[key+'BookmarkCollectionReceiptPending']!=null||!sameGalleryData(restore(final[key]?.collection),actual)||!sameGalleryData(final.searchHistory,current.searchHistory)||!sameGalleryData(final[named],prior)||final.extractedImages?.taskId===snapshot.taskId)throw Error('BOOKMARK_GALLERY_CONTEXT_CHANGED');
    return {taskId:snapshot.taskId,count:prior.images.length,skipped:fresh.skipped,reused:true};
   }
   const added=snapshot.images.filter(i=>planChanged?!oldEngines.has(i.engineId):!seenIds.has(i.resultId)).map(i=>({...i,galleryItemId:Identity.galleryItemId(prior.taskId,prior.createdAt,i.engineId,i.resultId,i.url)}));
   next={...prior,images:[...prior.images,...added],updatedAt:Date.now(),engineStatuses:{...prior.engineStatuses,...snapshot.engineStatuses},status:snapshot.status,bookmarkGallery:fresh};
  }
  // Recheck both authorities after asynchronous hashing and before writing.
  const final=await storage.get([key,key+'BookmarkCollectionReceiptPending','searchHistory',named,'extractedImages']);
  if(final[key+'BookmarkCollectionReceiptPending']!=null||!sameGalleryData(restore(final[key]?.collection),actual)||!sameGalleryData(final.searchHistory,current.searchHistory)||!sameGalleryData(final[named],prior)||final.extractedImages?.taskId===snapshot.taskId)throw Error('BOOKMARK_GALLERY_CONTEXT_CHANGED');
  await storage.set({[named]:next});
  const read=(await storage.get(named))[named];
  if(!sameGalleryData(read,next))throw Error('BOOKMARK_GALLERY_WRITE_UNCONFIRMED');
  return {taskId:snapshot.taskId,count:next.images.length,skipped:snapshot.bookmarkGallery.skipped,reused:false};
 }));
}
const api={bookmarkGallerySnapshot,publishBookmarkGallery,types,metadataFields,metadata,publisherImage,identity,sourceIdentity,assertBatchSource,assertBookmarkSample,aggregate,filter,restore,archive,library,retryPlan,task};if(typeof module==='object')module.exports=api;else root.ResourceCatalog=api;
})(globalThis);
