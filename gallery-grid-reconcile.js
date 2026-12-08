// v1.20: stable DOM reconciliation for progressive gallery batches.
// Preserve unchanged cards and their decoded <img> nodes across updates.
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGridReconcile=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const rendered=new WeakMap();
const list=value=>Array.isArray(value)?value:[];
function signature(image,index){
 const original=String(image?.url||image?.originalUrl||"");
 // Reusing data: nodes based on truncated base64 would risk collision.
 if(original.startsWith("data:"))return null;
 const fields=[
   image?.resultId||"",original,image?.originalUrl||"",
   image?.originalCandidateUrl||"",image?.verifiedOriginalUrl||"",
   image?.originalVerified===true,Number(image?.width)||0,Number(image?.height)||0,
   Number(image?.originalWidth)||0,Number(image?.originalHeight)||0,
   Number(image?.originalBytes)||0,Number(image?.bytes)||0,
   image?.originalVerificationStatus||"",image?.originalVerificationReason||"",
   image?.originalVerificationFailure||"",image?.originalVerificationCandidateKey||"",image?.originalVerificationInputKey||"",
   // Evidence can change without URL, dimensions or score changing.
   image?.originalByteEvidence??null,image?.originalBytesVerified===true,
   image?.assetId??null,
   image?.photoEvidenceSyncStatus||"",image?.photoEvidenceId||"",
   list(image?.learnerComparisons),
   image?.originalLinkStatus||"",image?.originalSource||"",image?.sourceEngine||"",
   image?.engineId||"",image?.alt||"",image?.title||"",
   image?.sourcePage||"",list(image?.sourcePages),
   list(image?.sourceEngines),
   list(image?.originalCandidateUrls),
   list(image?.variants).map(item=>typeof item==="string"?["url",item]:["object",item?.url,item?.width,item?.height,item?.bytes]),
   image?.sourcePageTitle||"",image?.sourcePageTitles||{},
   list(image?.sourcePageIndexedUrls),
   image?.sourceText||"",
   image?._liveVisual??null,image?.visualSimilarity??null,image?.combinedRelevance??null,
   image?.textMatchScore??null,
   Number(image?._sameSourceCount)||1,Number(image?._sameSourceEngines)||1,
   image?._nearPreview||null,image?._fusionEvidence||null,image?._pixelFold===true,list(image?._sameSourceResultIds),
   // A card without a title uses its visual position in the default label.
   (!image?.sourceEngine&&!image?.alt)?index:0
 ];
 return JSON.stringify(fields);
}
function render(grid,images,createCard,identify,selection,context={}){
 if(!grid||typeof createCard!=="function"||typeof identify!=="function")
   throw new TypeError("grid, createCard and identify are required");
 const items=Array.isArray(images)?images:[];
 const existing=new Map();
 for(const node of [...grid.children]){
   const key=node?.dataset?.jingsouCardKey;
   if(key&&!existing.has(key))existing.set(key,node);
 }
 const counts=new Map(),used=new Set();
 let created=0,reused=0,moved=0;
 for(let i=0;i<items.length;i++){
   const image=items[i],id=String(identify(image)||"unknown");
   const occ=counts.get(id)||0;counts.set(id,occ+1);
   const key=id+"|"+occ;
   const baseStamp=signature(image,typeof context.indexAt==="function"?context.indexAt(i):i);
   const stamp=baseStamp===null?null:JSON.stringify([context.scope??null,baseStamp]);
   let card=existing.get(key);
   if(!card||used.has(card)||!stamp||rendered.get(card)!==stamp){
     card=createCard(image,i);
     created++;
     if(!card||!card.dataset)throw new TypeError("createCard must return a DOM element");
     card.dataset.jingsouCardKey=key;
     if(stamp)rendered.set(card,stamp);
   }else reused++;
   used.add(card);
   // Selection is state, not part of the image data. Refresh it even when the
   // underlying DOM card was reused rather than rebuilt.
   const check=card.querySelector(':scope > input[type="checkbox"]');
   const checked=Boolean(selection?.has(id));
   if(check)check.checked=checked;
   card.classList.toggle("selected",checked);
   if(grid.children[i]!==card){
     grid.insertBefore(card,grid.children[i]||null);
     moved++;
   }
 }
 while(grid.children.length>items.length)grid.lastElementChild.remove();
 return {created,reused,moved,visible:items.length};
}
return {signature,render};
});
