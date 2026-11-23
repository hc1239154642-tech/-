/* JingSou image-to-text + manual keyword constraint composition.
 * This does NOT claim that a third-party keyword site processed image bytes.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouDualSearch=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
 return String(value||"").replace(/[\r\n；;|]+/g," ").replace(/\s+/g," ").trim();
 return String(value||"").replace(/[\\r\\n；;|]+/g," ").replace(/\\s+/g," ").trim();
}
function combine({manual="",ai="",hasImage=false,requireBoth=true}={}){
 const manualText=normalized(manual),aiText=normalized(ai);
 if(!manualText&&!aiText)throw Error("请填写人工关键词或先识别图片");
 if(hasImage&&!aiText)throw Error("图文双向约束需要先识别参考图片并检查 AI 关键词");
 if(requireBoth&&hasImage&&!manualText)throw Error("图文双向约束需要补充人工关键词");
 const parts=[manualText,aiText].filter(Boolean);
 const query=parts.join(" ");
 if(query.length>350)throw Error("组合搜索词超过 350 字，请减少条件");
 return {query,manual:manualText,ai:aiText,
   mode:hasImage?"image-derived-text-plus-manual":"manual-keyword",
   nativeImageText:false};
}
return {normalized,combine};
});
