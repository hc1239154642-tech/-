/* Gallery quality classification; visual evidence is not inferred from a URL.
 * A missing preview size or an unverified original is a CANDIDATE, not failure.
 */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouGalleryQuality=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MIN_LARGE_PIXELS=4000000;
function positive(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:0;}
function classify(image,minPixels=MIN_LARGE_PIXELS){
 const previewPixels=positive(image?.width)*positive(image?.height);
 const originalPixels=positive(image?.originalWidth)*positive(image?.originalHeight);
 const verified=image?.originalVerified===true&&originalPixels>0;
 const distinct=Boolean(image?.originalCandidateUrl&&image?.originalCandidateUrl!==image?.url)||
   Boolean(image?.originalUrl&&image?.originalUrl!==image?.url);
 if(verified&&originalPixels>=minPixels)return {status:"verified-large",pixels:originalPixels};
 if(previewPixels>=minPixels)return {status:"preview-large",pixels:previewPixels};
 if(!verified&&(distinct||!previewPixels))return {status:"unverified-candidate",pixels:previewPixels};
 return {status:"below-threshold",pixels:Math.max(previewPixels,originalPixels)};
}
function keepLarge(image,minPixels=MIN_LARGE_PIXELS){
 return classify(image,minPixels).status!=="below-threshold";
}
function explain(items,minPixels=MIN_LARGE_PIXELS){
 const counts={"verified-large":0,"preview-large":0,"unverified-candidate":0,"below-threshold":0};
 for(const item of items||[])counts[classify(item,minPixels).status]++;
 return {...counts,total:(items||[]).length};
}
function chooseOriginalCandidate(image){
 const raw=String(image?.originalCandidateUrl||image?.originalUrl||"").trim();
 const preview=String(image?.url||"").trim();
 if(!raw||raw===preview)return {url:"",status:"no-distinct-original",
   reason:"只有预览图或与预览相同的链接，不能证明有更高清的原图"};
 try{
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||
     /^(?:localhost|127\\.|10\\.|192\\.168\\.|172\\.(?:1[6-9]|2\\d|3[01])\\.|169\\.254\\.|0\\.0\\.0\\.0$|\\[::1\\])/.test(u.hostname))
    return {url:"",status:"unsupported-url",reason:"原图候选不是可安全核验的 HTTPS 图片地址"};
 }catch{return {url:"",status:"unsupported-url",reason:"原图地址格式无效"};}
 return {url:raw,status:"candidate",reason:"存在不同于预览的原图候选，仍需加载实际尺寸"};
}
function verifiedDecision(width,height,threshold=MIN_LARGE_PIXELS){
 const w=positive(width),h=positive(height);
 if(!w||!h)return {status:"unverified",pixels:0};
 const pixels=w*h;
 return {status:pixels>=threshold?"verified-large":"verified-below-threshold",pixels,
   width:w,height:h};
}
return {classify,keepLarge,explain,chooseOriginalCandidate,verifiedDecision,MIN_LARGE_PIXELS};
});
