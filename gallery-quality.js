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
return {classify,keepLarge,explain,MIN_LARGE_PIXELS};
});
