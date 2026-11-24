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
     const signed=[...url.searchParams.keys()].some(name=>
       /^(?:x-amz-|x-goog-)|(?:signature|sig|token|expires|expire|policy|key-pair-id|auth)/i.test(name));
     if(!signed)for(const key of ["utm_source","utm_medium","utm_campaign",
       "utm_content","utm_term"]){
       url.searchParams.delete(key);
     }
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
   if(explicit&&explicit!==preview)return "original:"+explicit;
   if(original&&original!==preview)return "original:"+original;
   return preview?"preview:"+preview:"";
 }
 function verified(image){
   const current=safeUrl(image?.originalCandidateUrl);
   return Boolean(image?.originalVerified===true&&current&&
      current===safeUrl(image?.verifiedOriginalUrl)&&
      Number(image.originalWidth)>0&&Number(image.originalHeight)>0);
 }
 function evidenceScore(image){
   const px=verified(image)?
      Number(image.originalWidth)*Number(image.originalHeight):0;
   const preview=(Number(image?.width)||0)*(Number(image?.height)||0);
   // Prefer proven real pixels, then preview size; never turn URL guessing
   // into original pixel evidence.
   return {verified:verified(image),pixels:px,preview};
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
 return {safeUrl,identity,verified,evidenceScore,chooseRepresentative,group,view};
});
