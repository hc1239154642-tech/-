/* Local candidate-only URL rules, inspired by Image Max URL 2026.11.0
 * qsniyg/maxurl, Apache-2.0. Independently restricted to two public CDN paths.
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
 }
 return [...new Set(paths)].filter(path=>path!==p).slice(0,LIMIT).map(path=>({url:u.origin+path,rule,status:'candidate'}));
}
function forImage(image){const out=new Map();for(const raw of [image?.url,image?.originalCandidateUrl,image?.originalUrl])for(const row of candidates(raw))if(!out.has(row.url))out.set(row.url,row);return [...out.values()].slice(0,LIMIT);}
// Only successful pixel measurements cached in this page session. No claim of identity.
function createProbeCache({max=64,ttl=300000,now=()=>Date.now()}={}){const store=new Map();return {async measure(url,loader){const hit=store.get(url);if(hit&&now()-hit.at<ttl)return {...hit.value,cached:true};store.delete(url);const v=await loader(url);if(!Number.isSafeInteger(v?.width)||!Number.isSafeInteger(v?.height)||v.width<=0||v.height<=0||!Number.isSafeInteger(v.width*v.height))throw Error('INVALID_DIMENSIONS');const value={width:v.width,height:v.height};store.set(url,{at:now(),value});while(store.size>max)store.delete(store.keys().next().value);return {...value,cached:false};}};}
return {LIMIT,candidates,forImage,createProbeCache,validDimensions};});
