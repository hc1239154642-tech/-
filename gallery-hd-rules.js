/* Local candidate-only URL rules, inspired by Image Max URL 2026.11.0
 * qsniyg/maxurl, Apache-2.0. Restricted to explicit public CDN paths.
 * No authentication, query stripping, watermark removal or auto promotion.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouHDRules=api;})(globalThis,function(){'use strict';
const LIMIT=6;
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
 }else if(u.hostname==='upload.wikimedia.org'){
  const match=p.match(/^\/wikipedia\/commons\/thumb\/([a-f0-9])\/([a-f0-9]{2})\/([a-z0-9_.-]+\.(?:jpe?g|png|webp))\/\d{1,5}px-([^/]+)$/i);
  if(match&&match[2][0].toLowerCase()===match[1].toLowerCase()&&match[3]===match[4]){rule='wikimedia-thumb';paths=['/wikipedia/commons/'+match[1]+'/'+match[2]+'/'+match[3]];}

 }
 return [...new Set(paths)].filter(path=>path!==p).slice(0,LIMIT).map(path=>({url:u.origin+path,rule,status:'candidate'}));
}
function forImage(image){const out=new Map();for(const raw of [image?.url,image?.originalCandidateUrl,image?.originalUrl])for(const row of candidates(raw))if(!out.has(row.url))out.set(row.url,row);return [...out.values()].slice(0,LIMIT);}
// Advisory comparison of actual decoded previews; never certifies original identity.
function comparePreview(reference,candidate,similarity){if(!validDimensions(reference?.width,reference?.height)||!validDimensions(candidate?.width,candidate?.height)||typeof similarity!=='function')throw Error('INVALID_DIMENSIONS');const visual=similarity(reference.features,candidate.features);if(![visual.visual,visual.shape,visual.color,visual.spatial].every(x=>Number.isFinite(x)&&x>=0&&x<=100))throw Error('INVALID_SIMILARITY');const aspectDelta=Math.abs(Math.log((candidate.width/candidate.height)/(reference.width/reference.height)));const larger=candidate.width>=reference.width&&candidate.height>=reference.height&&candidate.width*candidate.height>reference.width*reference.height;return {larger,aspectDelta,visual:visual.visual,status:!larger?'NOT_LARGER':aspectDelta>0.05||visual.visual<80?'DIFFERENT_OR_CROPPED':visual.visual>=95&&visual.shape>=90&&visual.spatial>=95?'SIMILAR_CANDIDATE':'REVIEW_REQUIRED'};}
// Serial, bounded, cancellation-aware probe runner; a busy gallery always wins.
async function runBatch(rows,loader,{allowed=()=>true,onResult=()=>{},limit=6}={}){if(!Array.isArray(rows)||!Number.isSafeInteger(limit)||limit<1||limit>6||typeof loader!=='function')throw Error('INVALID_BATCH');let completed=0,failed=0,stopped=false;for(const row of rows.slice(0,limit)){if(!allowed()){stopped=true;break;}let result;try{result={row,value:await loader(row),ok:true};}catch{result={row,ok:false};}if(!allowed()){stopped=true;break;}if(result.ok)completed++;else failed++;await onResult(result);}return {completed,failed,stopped,pending:Math.max(0,rows.length-completed-failed)};}
// Only successful pixel measurements cached in this page session. No claim of identity.
function createProbeCache({max=64,ttl=300000,now=()=>Date.now()}={}){const store=new Map();return {async measure(url,loader){const hit=store.get(url);if(hit&&now()-hit.at<ttl)return {...hit.value,cached:true};store.delete(url);const v=await loader(url);if(!Number.isSafeInteger(v?.width)||!Number.isSafeInteger(v?.height)||v.width<=0||v.height<=0||!Number.isSafeInteger(v.width*v.height))throw Error('INVALID_DIMENSIONS');const value={width:v.width,height:v.height};store.set(url,{at:now(),value});while(store.size>max)store.delete(store.keys().next().value);return {...value,cached:false};}};}
return {LIMIT,candidates,forImage,createProbeCache,validDimensions,comparePreview,runBatch};});
