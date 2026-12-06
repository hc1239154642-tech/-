/* Generate reversible site-template CANDIDATES from observed browser URLs only.
 * Never guess a search parameter, file chooser, or the website's native visual capability.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouSiteTemplates=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const KEYWORD_KEYS=new Set(["q","query","keyword","keywords","wd","word","search","term","search_query","searchterm"]);
const IMAGE_KEYS=new Set(["imageurl","image_url","imgurl","img_url","image_uri","imageuri","img","image","url","media_url","image_src"]);
function safeUrl(raw){
 let url;try{url=new URL(String(raw||""));}catch{return null;}
 if(url.protocol!=="https:"||url.username||url.password||url.port&&url.port!=="443")return null;
 if(url.hostname==="localhost"||/^(127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname))return null;
 return url;
}
function derive(raw,kind){
 const u=safeUrl(raw);if(!u)return null;
 const keys=kind==="reverse"?IMAGE_KEYS:KEYWORD_KEYS;
 for(const [key,value] of u.searchParams.entries()){
   if(!keys.has(key.toLowerCase())||!value)continue;
   if(kind==="reverse"){
     let image;try{image=new URL(value);}catch{continue;}
     if(!["https:","http:"].includes(image.protocol))continue;
     if(!/\.(?:png|jpe?g|gif|webp|avif|svg)(?:$|[?#])/i.test(image.href)&&!/(?:img|image|photo|media)/i.test(key))continue;
   }
   const result=new URL(u.href);result.searchParams.set(key,"__JINGSOU_TEMPLATE__");
   const template=result.href.replace("__JINGSOU_TEMPLATE__",kind==="reverse"?"{imageUrl}":"{query}");
   return {kind,mode:kind==="reverse"?"url":"keyword",template,name:u.hostname,
     example:value,observedKey:key,status:"ready",confidence:"observed-query"};
 }
 if(kind==="reverse"){
   // Upload pages need an actual file input/interaction test. Never mark ready.
   return {kind,mode:"assist",home:u.origin+u.pathname,name:u.hostname,status:"review",
     reason:"未验证上传控件：只能作为候选，必须人工检查上传入口及权限"};
 }
 return {kind,status:"review",name:u.hostname,source:u.href,
   reason:"该网址没有可验证的关键词查询参数，无法自动推断；请先在网站实际搜索一次"};
}
function collect(tabs,kind,max=30){
 const candidates=[],seen=new Set();
 for(const tab of Array.isArray(tabs)?tabs:[]){
   if(candidates.length>=max)break;
   const entry=derive(tab.url,kind);if(!entry)continue;
   const key=entry.template||entry.home||entry.source;
   if(seen.has(key))continue;seen.add(key);
   candidates.push({...entry,name:String(tab.title||entry.name).slice(0,100),
     tabId:Number.isInteger(tab.id)?tab.id:null,sourceUrl:tab.url});
 }
 return candidates;
}
return {derive,collect,safeUrl};
});
