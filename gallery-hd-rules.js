/* Local candidate-only URL rules, inspired by Image Max URL 2026.11.0
 * qsniyg/maxurl, Apache-2.0. Restricted to explicit public CDN paths.
 * No authentication, query stripping, watermark removal or auto promotion.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouHDRules=api;})(globalThis,function(){'use strict';
const LIMIT=6;
// Reviewed batch of public path-only transformations; source line in IMU 2026.11.0.
// Exact host dispatch, anchored pathname, fixed replacement; never interpret downloaded rules.
const PUBLIC_PATH_RULES=[
 ['imageevent-public-size',26577,['photos.imageevent.com'],/^\/(?:[a-z0-9_-]+\/){1,6}(?:small|large|huge|giant|icons|websize)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i,/\/(?:small|large|huge|giant|icons|websize)\/([^/]+)$/,'/$1'],
 ['productionparadise-public-size',38057,['productionparadise.com','www.productionparadise.com'],/^\/photos\/\d+\/(?:small|medium|large|thumb)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i,/^(\/photos\/\d+\/)[a-z]+\//,'$1original/'],
 ['sarajevo-public-photo',36855,['sarajevo.travel','www.sarajevo.travel'],/^\/assets\/photos\/[a-z0-9_-]+\/(?:small|medium|large|thumb)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i,/^(\/assets\/photos\/[^/]+\/)[a-z]+\//,'$1original/'],
 ['comedywildlife-public-photo',51523,['comedywildlifephoto.com','www.comedywildlifephoto.com'],/^\/images\/gallery\/\d+\/\d+_t\.(?:jpe?g|png|webp)$/i,/_t(\.[^.]+)$/,'_p$1'],
 ['byzantine-museum-public-size',70949,['byzantinemuseum.gr','www.byzantinemuseum.gr'],/^\/pictures\/[sm]_\d+_[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i,/^(\/pictures\/)[sm]_(\d+_)/,'$1b_$2'],
 ['crexi-public-size',74190,['images.crexi.com'],/^\/lease-assets\/\d+\/[a-f0-9]{10,64}_\d{1,4}x\d{1,4}(?:_resize)?\.(?:jpe?g|png|webp)$/i,/_(?:\d{1,4}x\d{1,4})(?:_resize)?\./,'.'],
 ['streetart-public-size',75345,['streetart.media','www.streetart.media'],/^\/[a-f0-9]\/[a-f0-9-]{10,64}\/\d{1,5}\.(?:jpe?g|png|webp)$/i,/\/\d+\./,'/orig.'],
 ['firstview-public-thumb',75330,['firstview.com','www.firstview.com'],/^\/files\/\d+\/thumb_[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i,/^(\/files\/\d+\/)thumb_/,'$1']
];
const PATH_BY_HOST=new Map(PUBLIC_PATH_RULES.flatMap(row=>row[2].map(host=>[host,row])));
function pathRuleInventory(){return PUBLIC_PATH_RULES.map(([id,sourceLine,hosts])=>({id,sourceLine,hosts:[...hosts]}));}

function validDimensions(w,h){return Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=8192&&h<=8192&&w*h<=24000000;}
function candidates(raw){let u;try{if(typeof raw!=='string'||raw.length>2048)return [];u=new URL(raw);}catch{return [];}if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||/%|\\/.test(u.pathname))return [];
 let paths=[],rule='';const p=u.pathname;
 if(u.hostname==='i.pinimg.com'&&/^\/(?:\d{2,4}x\d{0,4})\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{16,64}\.(?:jpe?g|png|gif|webp)$/i.test(p)){
  rule='pinimg-originals';const base=p.replace(/^\/[^/]+\//,'/originals/');paths=[base,...['jpg','png','webp','gif'].map(ext=>base.replace(/\.[^.]+$/,'.'+ext))];
 }else if(u.hostname==='mir-s3-cdn-cf.behance.net'&&/^\/project_modules\/(?:[0-9]{2,4}|max_[0-9]{2,4}|disp|fs)\/[a-z0-9_-]+\.(?:jpe?g|png|webp|gif)$/i.test(p)){
  rule='behance-source';paths=['source','fs'].map(size=>p.replace(/^\/project_modules\/[^/]+\//,'/project_modules/'+size+'/'));
 }else if(/^cdn[0-9]*\.artstation\.com$/.test(u.hostname)&&/^\/assets\/images\/images\/\d{3}\/\d{3}\/\d{3}\/(?:\d+\/)?(?:micro|smaller|small|medium|large|4k)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='artstation-size';const pattern=/^(\/assets\/images\/images\/\d{3}\/\d{3}\/\d{3}\/)(?:\d+\/)?(?:micro|smaller|small|medium|large|4k)(\/[^/]+)$/;paths=['original','4k','large'].map(size=>p.replace(pattern,'$1'+size+'$2'));
 }else if(u.hostname==='images.adsttc.com'&&/^\/media\/images\/(?:[0-9a-f]{4}\/){6}(?:medium_jpg|large_jpg|small_jpg|thumb)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='archdaily-original';paths=[p.replace(/^(\/media\/images\/(?:[0-9a-f]{4}\/){6})[^/]+\//,'$1original/')];
 }else if(u.hostname==='i.imgur.com'&&/^\/[a-zA-Z0-9]{7}[sbtmhl]\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='imgur-size-suffix';paths=[p.replace(/^(\/[a-zA-Z0-9]{7})[sbtmhl](\.[^.]+)$/i,'$1$2')];
 }else if(/^(?:[0-9]+\.)?media\.tumblr\.com$/.test(u.hostname)&&/^\/(?:[a-zA-Z0-9_-]+\/){0,2}tumblr_[a-zA-Z0-9]+(?:_r[0-9]+)?_(?:75|100|250|400|500|540)\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='tumblr-legacy-size';paths=[p.replace(/_\d+(\.[^.]+)$/,'_1280$1')];
 }else if(u.hostname==='cdn.pixabay.com'&&/^\/photo\/(?:\d{4}\/\d{2}\/\d{2}\/\d{2}\/\d{2}\/)[a-z0-9_-]+_(?:640|960_720)\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='pixabay-public-size';paths=[p.replace(/_(?:640|960_720)(\.[^.]+)$/,'_1280$1')];
 }else if(u.hostname==='cdn.britannica.com'&&/^\/(?:s:)?\d{1,4}x\d{1,4}\/[a-z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='britannica-size';paths=[p.replace(/^\/(?:s:)?\d{1,4}x\d{1,4}\//,'/')];
 }else if(u.hostname==='cdn.dribbble.com'&&/^\/users\/\d+\/screenshots\/\d+\/[a-z0-9_.-]+_(?:[0-9]{2,4}x|teaser)\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='dribbble-public-screenshot';paths=[p.replace(/_(?:[0-9]{2,4}x|teaser)(\.[^.]+)$/i,'$1')];
 }else if(/^(?:img[0-9]*\.)?(?:duitang\.com|dtstatic\.com)$/.test(u.hostname)&&/^\/uploads\/[a-z0-9_/-]+\/[a-z0-9_.-]+\.thumb\.[0-9]{2,4}_[0-9]{2,4}\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='duitang-public-thumb';paths=[p.replace(/\.thumb\.[0-9]{2,4}_[0-9]{2,4}(\.[^.]+)$/i,'$1')];
 }else if(u.hostname==='cloud.refsheet.net'&&/^\/images\/\d{3}\/\d{3}\/\d{3}\/(?:small|medium)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='refsheet-public-size';paths=[p.replace(/^(\/images\/\d{3}\/\d{3}\/\d{3}\/)(?:small|medium)\//,'$1large/')];
 }else if(u.hostname==='images.metmuseum.org'&&/^\/CRDImages\/[a-z0-9_-]+\/(?:web-large|web-additional|mobile-large|mobile-additional|thumbnail)\/[a-z0-9_.-]+\.(?:jpe?g|png)$/i.test(p)){
  rule='met-public-size';paths=[p.replace(/^(\/CRDImages\/[^/]+\/)[^/]+\//,'$1original/')];
 }else if(u.hostname==='images-assets.nasa.gov'&&/^\/image\/[a-z0-9_-]+\/[a-z0-9_.-]+~(?:thumb|small|medium|large)\.(?:jpe?g|png)$/i.test(p)){
  rule='nasa-public-size';paths=[p.replace(/~(?:thumb|small|medium|large)(\.[^.]+)$/i,'~orig$1')];
 }else if(u.hostname==='collections.museumvictoria.com.au'&&/^\/content\/media\/[a-z0-9_-]+\/\d+-(?:thumbnail|medium)\.(?:jpe?g|png)$/i.test(p)){
  rule='museum-victoria-public-size';paths=[p.replace(/-(?:thumbnail|medium)(\.[^.]+)$/i,'-large$1')];
 }else if(u.hostname==='coimages.sciencemuseumgroup.org.uk'&&/^\/\d+\/\d+\/(?:(?:large|small)_thumbnail|medium)_[a-z0-9_.-]+\.(?:jpe?g|png)$/i.test(p)){
  rule='science-museum-public-size';paths=[p.replace(/^(\/\d+\/\d+\/)(?:(?:large|small)_thumbnail|medium)_/,'$1large_')];
 }else if(u.hostname==='cdn.syngency.com'&&/^\/galleries\/\d+\/(?:small|medium|large)\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='syngency-gallery-size';paths=[p.replace(/^(\/galleries\/\d+\/)(?:small|medium|large)\//,'$1')];
 }else if(['whitneymedia.org','www.whitneymedia.org'].includes(u.hostname)&&/^\/assets\/image\/\d+\/(?:small|large)_[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='whitney-media-size';paths=[p.replace(/^(\/assets\/image\/\d+\/)(?:small|large)_/,'$1')];
 }else if(u.hostname==='media.snl.no'&&/^\/media\/\d+\/(?:standard(?:_compressed)?|featured_article_image|thumb)_[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i.test(p)){
  rule='snl-public-media-size';paths=[p.replace(/^(\/media\/\d+\/)(?:standard(?:_compressed)?|featured_article_image|thumb)_/,'$1')];
 }else if(['worldhistory.org','www.worldhistory.org'].includes(u.hostname)&&/^\/img\/[cr]\/p\/\d{1,5}x\d{1,5}\/\d+\.(?:jpe?g|png)(?:\.webp)?$/i.test(p)){
  rule='worldhistory-public-size';paths=[p.replace(/^\/img\/[cr]\/p\/\d+x\d+\/(\d+\.(?:jpe?g|png))(?:\.webp)?$/i,'/uploads/images/$1')];
 }else if(u.hostname==='upload.wikimedia.org'){
  const match=p.match(/^\/wikipedia\/commons\/thumb\/([a-f0-9])\/([a-f0-9]{2})\/([a-z0-9_.-]+\.(?:jpe?g|png|webp))\/\d{1,5}px-([^/]+)$/i);
  if(match&&match[2][0].toLowerCase()===match[1].toLowerCase()&&match[3]===match[4]){rule='wikimedia-thumb';paths=['/wikipedia/commons/'+match[1]+'/'+match[2]+'/'+match[3]];}

 }
 if(!rule){const row=PATH_BY_HOST.get(u.hostname);if(row&&row[3].test(p)){rule=row[0];paths=[p.replace(row[4],row[5])];}}
 return [...new Set(paths)].filter(path=>path!==p).slice(0,LIMIT).map(path=>({url:u.origin+path,rule,status:'candidate'}));
}
function forImage(image){const out=new Map();for(const raw of [image?.url,image?.originalCandidateUrl,image?.originalUrl])for(const row of candidates(raw))if(!out.has(row.url))out.set(row.url,row);return [...out.values()].slice(0,LIMIT);}
// Exact URL evidence only. No fuzzy filenames or cross-task results.
function peerCandidates(image,all){const Q=globalThis.JingSouGalleryQuality||(typeof module==='object'&&module.exports?require('./gallery-quality.js'):null);const safe=raw=>{try{const u=Q?.publicHttpsUrl(raw);return u&&!u.port&&!u.hash&&u.href===raw?raw:'';}catch{return '';}};const known=x=>[x?.url,x?.originalCandidateUrl,x?.originalUrl].map(safe).filter(Boolean),base=new Set(known(image)),out=new Map();if(!image?.engineId||!base.size)return [];const explicit=x=>safe(x.originalCandidateUrl||x.originalUrl);const a=explicit(image);for(const peer of Array.isArray(all)?all:[]){if(!peer?.engineId||peer.engineId===image.engineId||!known(peer).some(u=>base.has(u)))continue;const b=explicit(peer);if(a&&a!==image.url&&b&&b!==peer.url&&a!==b)continue;for(const url of known(peer)){if(!base.has(url)&&!out.has(url))out.set(url,{url,rule:'跨引擎同址线索 · '+String(peer.engineId).slice(0,60),status:'candidate'});if(out.size>=LIMIT)return [...out.values()];}}return [...out.values()];}
// Shared detail-page evidence is weaker than same URL. Only offer a candidate for
// actual pixel comparison, never auto-promote a peer on filenames or page alone.
function sourcePeerCandidates(image,all){const Q=globalThis.JingSouGalleryQuality||(typeof module==='object'&&module.exports?require('./gallery-quality.js'):null);const safe=raw=>{try{const u=Q?.publicHttpsUrl(raw);return u&&!u.port&&!u.hash&&u.href===raw?raw:'';}catch{return '';}};const page=safe(image?.sourcePage);if(!page||new URL(page).pathname==='/'||!image?.engineId||!validDimensions(image.width,image.height))return [];const base=new Set([image.url,image.originalUrl,image.originalCandidateUrl]),out=new Map();for(const peer of (Array.isArray(all)?all:[]).slice(0,20000)){if(!peer?.engineId||peer.engineId===image.engineId||safe(peer.sourcePage)!==page||!validDimensions(peer.width,peer.height)||peer.width<image.width||peer.height<image.height||peer.width*peer.height<=image.width*image.height||Math.abs(Math.log(peer.width/peer.height/(image.width/image.height)))>0.05)continue;const url=safe(peer.url);if(url&&!base.has(url)&&!out.has(url))out.set(url,{url,rule:'跨引擎同详情页线索（内容待核验）',status:'candidate'});if(out.size>=LIMIT)break;}return [...out.values()];}
function combinedCandidates(image,all){return [...new Map([...forImage(image),...peerCandidates(image,all),...sourcePeerCandidates(image,all)].map(r=>[r.url,r])).values()].slice(0,LIMIT);}
// Batch-only lookup index. Preserve the original peer order and source-page 20k cap.
function candidateIndex(all){const rows=Array.isArray(all)?all:[],byUrl=new Map(),byPage=new Map();const keys=x=>[x?.url,x?.originalCandidateUrl,x?.originalUrl].filter(u=>typeof u==='string');const add=(map,key,i)=>{if(!key)return;let bucket=map.get(key);if(!bucket)map.set(key,bucket=[]);bucket.push(i);};for(let i=0;i<rows.length;i++){for(const key of new Set(keys(rows[i])))add(byUrl,key,i);if(i<20000)add(byPage,rows[i]?.sourcePage,i);}return {forImage(image){const ids=new Set();for(const key of keys(image))for(const i of byUrl.get(key)||[])ids.add(i);const peers=[...ids].sort((a,b)=>a-b).map(i=>rows[i]);const sources=(byPage.get(image?.sourcePage)||[]).map(i=>rows[i]);return [...new Map([...forImage(image),...peerCandidates(image,peers),...sourcePeerCandidates(image,sources)].map(r=>[r.url,r])).values()].slice(0,LIMIT);},stats:()=>({rows:rows.length,urlKeys:byUrl.size,pageKeys:byPage.size})};}
// Budgeted per-image comparison. 20 references + at most 60 candidate probes.
// Allocation is fixed per image so early rows cannot exhaust the whole batch.
async function bestCandidate(rows,reference,loader,similarity,{allowed=()=>true,limit=3}={}){if(!Array.isArray(rows)||!Number.isInteger(limit)||limit<1||limit>LIMIT)throw Error('INVALID_CANDIDATE_LIMIT');let best=null,checked=0,failed=0,review=0;for(const row of rows.slice(0,limit)){if(!allowed())break;let candidate;try{candidate=await loader(row.url);if(!allowed())break;const evidence=comparePreview(reference,candidate,similarity);checked++;if(evidence.status==='SIMILAR_CANDIDATE'){const score=candidate.width*candidate.height;if(!best||score>best.width*best.height||score===best.width*best.height&&evidence.visual>best.visual)best={url:row.url,width:candidate.width,height:candidate.height,visual:evidence.visual};}else review++;}catch{if(!allowed())break;failed++;}}return {best,checked,failed,review,pending:rows.length-checked-failed};}
// Advisory comparison of actual decoded previews; never certifies original identity.
function comparePreview(reference,candidate,similarity){if(!validDimensions(reference?.width,reference?.height)||!validDimensions(candidate?.width,candidate?.height)||typeof similarity!=='function')throw Error('INVALID_DIMENSIONS');const visual=similarity(reference.features,candidate.features);if(![visual.visual,visual.shape,visual.color,visual.spatial].every(x=>Number.isFinite(x)&&x>=0&&x<=100))throw Error('INVALID_SIMILARITY');const aspectDelta=Math.abs(Math.log((candidate.width/candidate.height)/(reference.width/reference.height)));const larger=candidate.width>=reference.width&&candidate.height>=reference.height&&candidate.width*candidate.height>reference.width*reference.height;return {larger,aspectDelta,visual:visual.visual,status:!larger?'NOT_LARGER':aspectDelta>0.05||visual.visual<80?'DIFFERENT_OR_CROPPED':visual.visual>=95&&visual.shape>=90&&visual.spatial>=95?'SIMILAR_CANDIDATE':'REVIEW_REQUIRED'};}
// Serial, bounded, cancellation-aware probe runner; a busy gallery always wins.
async function runBatch(rows,loader,{allowed=()=>true,onResult=()=>{},limit=6}={}){if(!Array.isArray(rows)||!Number.isSafeInteger(limit)||limit<1||limit>6||typeof loader!=='function')throw Error('INVALID_BATCH');let completed=0,failed=0,stopped=false;for(const row of rows.slice(0,limit)){if(!allowed()){stopped=true;break;}let result;try{result={row,value:await loader(row),ok:true};}catch{result={row,ok:false};}if(!allowed()){stopped=true;break;}if(result.ok)completed++;else failed++;await onResult(result);}return {completed,failed,stopped,pending:Math.max(0,rows.length-completed-failed)};}
// Only successful pixel measurements cached in this page session. No claim of identity.
function createProbeCache({max=64,ttl=300000,now=()=>Date.now()}={}){const store=new Map();return {async measure(url,loader){const hit=store.get(url);if(hit&&now()-hit.at<ttl)return {...hit.value,cached:true};store.delete(url);const v=await loader(url);if(!Number.isSafeInteger(v?.width)||!Number.isSafeInteger(v?.height)||v.width<=0||v.height<=0||!Number.isSafeInteger(v.width*v.height))throw Error('INVALID_DIMENSIONS');const value={width:v.width,height:v.height};store.set(url,{at:now(),value});while(store.size>max)store.delete(store.keys().next().value);return {...value,cached:false};}};}
// Batch-scoped successful descriptor reuse. No cross-task or cross-batch persistence.
function batchLoader(loader,allowed=()=>true,max=80){if(typeof loader!=='function'||!Number.isSafeInteger(max)||max<1||max>80)throw Error('INVALID_BATCH_CACHE');const cache=new Map(),pending=new Map();let requests=0,hits=0;const load=async url=>{if(!allowed())throw Error('BATCH_STOPPED');if(cache.has(url)){hits++;return cache.get(url);}let work=pending.get(url);if(work){hits++;}else{if(requests>=max)throw Error('BATCH_BUDGET');requests++;work=Promise.resolve().then(async()=>{if(!allowed())throw Error('BATCH_STOPPED');const value=await loader(url);if(!allowed())throw Error('BATCH_STOPPED');if(!validDimensions(value?.width,value?.height))throw Error('INVALID_DIMENSIONS');cache.set(url,value);return value;});pending.set(url,work);}try{const value=await work;if(!allowed())throw Error('BATCH_STOPPED');return value;}finally{if(pending.get(url)===work)pending.delete(url);}};return {load,stats:()=>({requests,hits})};}
return {LIMIT,pathRuleInventory,candidates,forImage,peerCandidates,sourcePeerCandidates,combinedCandidates,candidateIndex,bestCandidate,createProbeCache,validDimensions,comparePreview,runBatch,batchLoader};});
