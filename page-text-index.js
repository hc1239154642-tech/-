/* Local keyword index for search-result cards and publisher-page metadata.
 * The terms come from extracted titles/visible text, never from fabricated visual matches.
 * No network request or cross-origin permission is performed here.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouPageTextIndex=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function plain(input,max=1800){
 return String(input??"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function terms(value){
 const words=plain(value,350).toLocaleLowerCase().split(/[\s,，、；;|+]+/).filter(Boolean);
 return [...new Set(words)].slice(0,24);
}
function indexedFields(image){
 const sourceTitles=image?.sourcePageTitles&&typeof image.sourcePageTitles==="object"
  ?Object.values(image.sourcePageTitles).filter(x=>typeof x==="string").slice(0,15):[];
 return {
  title:plain([image?.sourcePageTitle,...sourceTitles,image?.title,image?.alt].filter(Boolean).join(" "),1000).toLocaleLowerCase(),
  text:plain([image?.sourceText,image?.description,image?.caption,image?.pageText].filter(Boolean).join(" "),1800).toLocaleLowerCase(),
  url:plain([image?.sourcePage,...(Array.isArray(image?.sourcePages)?image.sourcePages:[])].join(" "),800).toLocaleLowerCase()
 };
}
function score(image,query,{requireAll=false}={}){
 const tokens=terms(query);
 if(!tokens.length)return {matched:true,score:0,hits:0,total:0,evidence:"NO_QUERY"};
 const fields=indexedFields(image);
 let score=0,hits=0,hitTitle=0,hitText=0;
 for(const term of tokens){
  if(fields.title.includes(term)){score+=5;hits++;hitTitle++;continue;}
  if(fields.text.includes(term)){score+=2;hits++;hitText++;continue;}
  // Domain/source paths provide a weak hint, never a replacement for text evidence.
  if(fields.url.includes(term)){score+=1;hits++;}
 }
 const matched=requireAll?hits===tokens.length:hits>0;
 return {matched,score,hits,total:tokens.length,hitTitle,hitText,
   evidence:hitText?"TITLE_AND_TEXT_OR_TEXT":hitTitle?"TITLE":"URL_ONLY_OR_NONE"};
}
function rank(items,query,{requireAll=false}={}){
 return (Array.isArray(items)?items:[]).map((image,index)=>({image,index,match:score(image,query,{requireAll})}))
  .filter(x=>x.match.matched)
  .sort((a,b)=>b.match.score-a.match.score||a.index-b.index)
  .map(x=>({...x.image,keywordMatchScore:x.match.score,keywordMatchEvidence:x.match.evidence}));
}
return {plain,terms,indexedFields,score,rank};
});
