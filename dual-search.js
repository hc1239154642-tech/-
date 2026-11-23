/* JingSou local image-derived text + manual keyword constraint composition.
 * Third-party keyword sites receive text, NOT native visual similarity constraints.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouDualSearch=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function normalized(value){
 return String(value||"").replace(/[\r\n；;|]+/g," ").replace(/\s+/g," ").trim();
}
function combine({manual="",ai="",hasImage=false,requireBoth=true}={}){
 const manualText=normalized(manual),aiText=normalized(ai);
 if(!manualText&&!aiText)throw Error("请填写人工关键词或先识别图片");
 // A publisher-title/body fallback still works with a reference image and
 // manual text even when local AI cannot classify it. Do not label this as
 // native image+text matching or visual similarity.
 if(requireBoth&&hasImage&&aiText&&!manualText)throw Error("图文双向约束需要补充人工关键词");
 const parts=[manualText,aiText].filter(Boolean);
 const query=parts.join(" ");
 if(query.length>350)throw Error("组合搜索词超过 350 字，请减少条件");
 return {query,manual:manualText,ai:aiText,
   mode:hasImage?(aiText&&manualText?"image-derived-text-plus-manual":"image-reference-plus-page-text-index"):"manual-keyword",
   nativeImageText:false};
}
return {normalized,combine};
});
