/* Explicit evidence states for the gallery. No score or provenance is
 * inferred from a mere source URL. Text indexing is not authorship proof.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouEvidenceStatus=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function status(image,sourceUrl){
  const visual=Number.isFinite(image?.visualSimilarity)?image.visualSimilarity:null;
  const text=Number.isFinite(image?.textMatchScore)?image.textMatchScore:null;
  const combined=Number.isFinite(image?.combinedRelevance)?image.combinedRelevance:null;
  const indexed=typeof sourceUrl==="string"&&sourceUrl!==""&&
   Array.isArray(image?.sourcePageIndexedUrls)&&image.sourcePageIndexedUrls.includes(sourceUrl);
  const source= !sourceUrl?"无可核验来源":indexed?"已读取来源网页":"来源待检验";
  return {
   visual:visual===null?"未核验":visual+"分 · 像素特征",
   text:text===null?"未核验／无文字证据":text+"分 · 标题／正文",
   combined:combined===null?"证据不足":combined+"分",
   source,
   sourceDetail:!sourceUrl?"未取得可安全访问的独立来源网页":
    indexed?"已读取来源网页的标题或正文；不代表已证实图片作者、版权或最初出处":
    "有来源链接，但尚未成功读取该网页内容；不能当作来源真实性证据",
   canCheckSource:Boolean(sourceUrl),
   indexed
  };
 }
 return {status};
});
