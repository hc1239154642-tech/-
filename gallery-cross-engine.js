// v1.20: optional, non-destructive cross-engine source grouping.
// This is URL equality only, NOT a perceptual image hash. Never erase engine
// cards, merge unrelated hosts by filename, or infer pixel dimensions.
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouCrossEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function safeUrl(value){
   if(typeof value!=="string"||!value.trim())return "";
   try{
     const url=new URL(value);
     if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return "";
     // A signed URL's query parameters are part of its identity; never delete
     // auth, width, crop or quality params, nor change their ordering.
     url.hash="";
     // Only strip a query composed entirely of recognized tracking keys.
     // Mixed/unknown queries may be signed or select different image bytes.
     const keys=[...url.searchParams.keys()];
     const tracking=new Set(["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]);
     if(keys.length&&keys.every(key=>tracking.has(key)))url.search="";
     return url.href;
   }catch{return "";}
 }
 function identity(image){
   if(!image||typeof image!=="object")return "";
   const preview=safeUrl(image.url);
   const explicit=safeUrl(image.originalCandidateUrl);
   const original=safeUrl(image.originalUrl);
   // If an independently proposed original exists, never use the shared
   // thumbnail as proof that two otherwise different originals are identical.
   if(image.originalCandidateUrl&&String(image.originalCandidateUrl).trim()!==String(image.url||"").trim()&&!explicit)return "";
   if(explicit&&explicit!==preview)return "original:"+explicit;
   if(image.originalUrl&&String(image.originalUrl).trim()!==String(image.url||"").trim()&&!original)return "";
   if(original&&original!==preview)return "original:"+original;
   return preview?"preview:"+preview:"";
 }
 function pixels(width,height){
   return Number.isSafeInteger(width)&&width>0&&Number.isSafeInteger(height)&&height>0&&Number.isSafeInteger(width*height)?width*height:0;
 }
 function verified(image){
   const current=String(image?.originalCandidateUrl||"").trim();
   let url;try{url=new URL(current);}catch{return false;}
   if(url.protocol!=="https:"||url.username||url.password||/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(url.hostname))return false;
   return Boolean(image?.originalVerified===true&&safeUrl(current)&&
      current!==String(image?.url||"").trim()&&current===String(image?.verifiedOriginalUrl||"").trim()&&
      pixels(image.originalWidth,image.originalHeight));
 }
 function previewDimension(value){return typeof value==="string"&&/^\d+$/.test(value.trim())?Number(value):value;}
 function evidenceScore(image){
   const proven=verified(image);
   // Prefer proven real pixels, then valid preview size; URL normalization
   // for grouping is deliberately never used as proof of measured pixels.
   return {verified:proven,pixels:proven?pixels(image.originalWidth,image.originalHeight):0,
     preview:pixels(previewDimension(image?.width),previewDimension(image?.height))};
 }
 function chooseRepresentative(items){
   let best=items[0],bestScore=evidenceScore(best);
   for(const entry of items.slice(1)){
     const score=evidenceScore(entry);
     if((score.verified&&!bestScore.verified)||
       (score.verified===bestScore.verified&&score.pixels>bestScore.pixels)||
       (score.verified===bestScore.verified&&score.pixels===bestScore.pixels&&
         score.preview>bestScore.preview)){
       best=entry;bestScore=score;
     }
   }
   return best;
 }
 function group(images){
   const entries=Array.isArray(images)?images:[];
   const keys=new Map(),groups=[];
   for(const image of entries){
     const id=identity(image);
     if(!id||!keys.has(id)){
       const target={key:id||"unknown:"+groups.length,items:[image]};
       groups.push(target);
       if(id)keys.set(id,target);
     }else keys.get(id).items.push(image);
   }
   const result=groups.map(group=>{
     const representative=chooseRepresentative(group.items);
     const engines=[...new Set(group.items.map(item=>String(item?.engineId||""))
       .filter(Boolean))];
     return {key:group.key,representative,count:group.items.length,
       engines,items:group.items};
   });
   return {groups:result,raw:entries.length,unique:result.length,
     collapsed:Math.max(0,entries.length-result.length)};
 }
 function view(images){
   const data=group(images);
   return {...data,images:data.groups.map(entry=>({
     ...entry.representative,
     _sameSourceCount:entry.count,
     _sameSourceEngines:entry.engines.length,
     _sameSourceResultIds:entry.items.map(item=>item?.resultId||item?.url||"")
   }))};
 }
 function selectionSummary(images,selected){
   const visible=new Set(),members=new Set();
   for(const item of Array.isArray(images)?images:[]){
     const id=item?.resultId||item?.url||"";
     if(id)visible.add(id);
     for(const member of Array.isArray(item?._sameSourceResultIds)?item._sameSourceResultIds:[])if(member)members.add(member);
   }
   const chosen=new Set(selected||[]);
   let visibleCount=0,folded=0,otherHidden=0;
   for(const id of chosen){
     if(visible.has(id))visibleCount++;
     else if(members.has(id))folded++;
     else otherHidden++;
   }
   return {total:chosen.size,visible:visibleCount,folded,otherHidden};
 }
 return {safeUrl,identity,verified,evidenceScore,chooseRepresentative,group,view,selectionSummary};
});
