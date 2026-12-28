/* V3 opt-in evidence view. No source writes, fetches, or inferred pixel identity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouFusionV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function exactUrl(v){if(typeof v!=='string'||v!==v.trim()||!/^https?:\/\//i.test(v))return '';try{const u=new URL(v);return !u.username&&!u.password&&['http:','https:'].includes(u.protocol)?v:'';}catch{return '';}}
function identity(image){
 const preview=exactUrl(image?.url);
 const declared=[image?.originalCandidateUrl,image?.originalUrl,...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[]),...(Array.isArray(image?.variants)?image.variants.map(x=>typeof x==='string'?x:x?.url):[])].filter(x=>typeof x==='string'&&x.trim()&&x!==image?.url);
 if(declared.some(x=>!exactUrl(x)))return '';
 const originals=[...new Set(declared)];
 // Multiple distinct originals are ambiguous even if thumbnails match.
 if(originals.length>1)return '';
 return originals.length?'original:'+originals[0]:preview?'preview:'+preview:'';
}
function bound(v){return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,v)):null;}
function measure(image,{query='',records=new Map(),taskId='',createdAt=null,weight=65,scoreText,quality,requireAll=false}={}){
 const key=String(image?.resultId||image?.url||'');
 const record=records.get(key);const url=String(image?.url||image?.originalUrl||'');
 // Visual evidence is generation-bound, not merely task-ID-bound. A reused
 // task ID must never make an older pixel score eligible for current ranking.
 const generationValid=Number.isSafeInteger(createdAt)&&createdAt>0;
 const visual=key&&url&&generationValid&&record?.url===url&&record?.taskId===taskId&&record?.createdAt===createdAt?bound(record.visual):null;
 const t=String(query).trim()&&typeof scoreText==='function'?scoreText(image,query,{requireAll}):null;
 // URL-only token hits must not be treated as textual corroboration.
 const strong=(t?.hitTitle||0)+(t?.hitText||0);
 const text=t?.total>0&&strong>0&&(!requireAll||strong===t.total)?bound(Math.round(100*(0.7*strong/t.total+0.3*((t.hitTitle||0)*5+(t.hitText||0)*2)/(5*t.total)))):null;
 const w=bound(Number(weight))??65;
 const combined=visual!==null&&text!==null?Math.round(visual*w/100+text*(100-w)/100):null;
 const verified=quality?.verifiedOriginalMatches(image)===true;
 const d=quality?.effectiveDimensions(image)||{};const px=Number.isSafeInteger(d.width*d.height)&&d.width>0&&d.height>0?d.width*d.height:0;
 const tier=combined!==null?2:visual!==null||text!==null?1:0;
 return {tier,score:combined??visual??text??null,combined,visual,text,verified,pixels:px};
}
function compare(a,b){return b.e.tier-a.e.tier||(b.e.score??-1)-(a.e.score??-1)||Number(b.e.verified)-Number(a.e.verified)||b.e.pixels-a.e.pixels||a.index-b.index;}
function view(images,options={}){
 const entries=Array.isArray(images)?images:[];const groups=[],byKey=new Map();
 const raw=Array.isArray(options.raw)?options.raw:entries,counts=new Map(),urls=new Map(),visibleCounts=new Map();
 const keyOf=x=>String(x?.resultId||x?.url||'');const urlOf=x=>String(x?.url||x?.originalUrl||'');
 for(const x of raw){const id=keyOf(x);counts.set(id,(counts.get(id)||0)+1);urls.set(id,urlOf(x));}
 for(const x of entries){const id=keyOf(x);visibleCounts.set(id,(visibleCounts.get(id)||0)+1);}
 const safeRecords=new Map();for(const x of entries){const id=keyOf(x);if(id&&counts.get(id)===1&&visibleCounts.get(id)===1&&urls.get(id)===urlOf(x)&&options.records?.has(id))safeRecords.set(id,options.records.get(id));}
 const scoped={...options,records:safeRecords};
 for(let index=0;index<entries.length;index++){
   const image=entries[index],key=options.fold?identity(image):'';const row={image,index,e:measure(image,scoped)};
   if(key&&byKey.has(key))byKey.get(key).push(row);else{const group=[row];groups.push(group);if(key)byKey.set(key,group);}
 }
 const ranked=groups.map(group=>{
  const best=group.reduce((a,b)=>compare(a,b)<=0?a:b);
  const engines=[...new Set(group.map(x=>x.image?.engineId).filter(x=>typeof x==='string'&&x))];
  return {best,group,engines};
 }).sort((a,b)=>compare(a.best,b.best));
 return {raw:entries.length,unique:ranked.length,collapsed:entries.length-ranked.length,images:ranked.map(({best,group,engines})=>({...best.image,
  _fusionEvidence:best.e,_sameSourceCount:group.length,_sameSourceEngines:engines.length,
  _sameSourceResultIds:group.map(x=>x.image?.resultId||x.image?.url||'')}))};
}
function label(e){return e?'证据排序：视觉 '+(e.visual??'未核验')+' · 文字 '+(e.text??'未核验')+' · 联合 '+(e.combined??'未核验')+(e.verified?' · 原图已核验':''):'';}
return {exactUrl,identity,measure,view,label};
});
