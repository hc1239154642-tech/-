/* Gallery-native keyword second search. Never send the user to the 360px
 * extension popup. Requires a verified local thumbnail copy before showing
 * the reference; source pixels are not silently replaced with search origin.
 */
(function(root){
 "use strict";
 let opened=false,reference="",sourceMeta=null,engineCache=[],loadVersion=0;
 const $=id=>document.getElementById(id);
 function close(){
   loadVersion++;
   const dialog=$("galleryKeywordDialog");
   if(dialog?.open)dialog.close();
   opened=false;
 }
 function removeReference(){
   // Remove only the draft's attachment; leave the source gallery untouched.
   loadVersion++;
   reference="";sourceMeta=null;
   const img=$("galleryKeywordImage");
   img.removeAttribute("src");img.hidden=true;
   $("galleryKeywordImageNote").textContent="本轮参考图片已移除，接下来只提交关键词；图库原图与历史不变。";
   $("galleryKeywordRemoveImage").disabled=true;
   $("galleryKeywordSubmit").disabled=false;
   $("galleryKeywordStatus").textContent="纯关键词模式：输入或修改搜索词后启动搜索。";
 }
 function renderSites(engines,enabled){
   const host=$("galleryKeywordEngines");host.replaceChildren();
   if(!engines.length){
     host.textContent="未配置关键词或设计素材网站，请从分组管理添加";
     return;
   }
   for(const engine of engines){
     const item=document.createElement("label");
     item.className="gallery-keyword-engine";
     const input=document.createElement("input");input.type="checkbox";
     input.value=engine.id;input.checked=enabled.has(engine.id);
     const title=document.createElement("span");title.textContent=engine.name;
     item.append(input,title);host.append(item);
   }
 }
 async function open(image,{readImage,engines}={}){
   if(opened)return;
   if(!image||typeof readImage!=="function")throw Error("请选择一张结果图片");
   opened=true;
   const current=++loadVersion;
   const view=$("galleryKeywordImage");
   view.removeAttribute("src");view.hidden=true;
   $("galleryKeywordRemoveImage").disabled=false;
   $("galleryKeywordImageNote").textContent="参考图片只用于本地预览和搜索记录，不是视觉匹配依据。";
   $("galleryKeywordSubmit").disabled=false;
   $("galleryKeywordQuery").value=String(image.alt||image.title||"").trim().slice(0,180);
   $("galleryKeywordStatus").textContent="参考图载入中；你也可以删除图片只使用关键词。";
   $("galleryKeywordDialog").showModal();
   try{
     const saved=await chrome.storage.local.get(["enabled","customEngines"]);
     if(!opened)return; // Removing a draft image must not cancel keyword site loading.
     engineCache=[...(Array.isArray(engines)?engines:[]),
       ...(Array.isArray(saved.customEngines)?saved.customEngines:[])]
       .filter(e=>e.category==="keyword"||e.category==="design");
     const enabled=new Set([...(saved.enabled?.keyword||DEFAULT_ENABLED.keyword||[]),
       ...(saved.enabled?.design||DEFAULT_ENABLED.design||[])]);
     renderSites(engineCache,enabled);
   }catch(error){
     if(!opened)return;
     $("galleryKeywordStatus").textContent="搜索网站配置读取失败："+String(error?.message||error);
     return;
   }
   const url=image.url||image.originalCandidateUrl||image.originalUrl;
   if(!url){
     if(opened&&current===loadVersion)$("galleryKeywordStatus").textContent=
       "图片没有可读取的网址，可删除参考图直接按关键词搜索。";
     return;
   }
   try{
     const prepared=await readImage(url,"关键词二搜");
     if(!/^data:image\/(?:png|jpeg|webp|gif);/i.test(prepared))
       throw Error("未取得可供二搜的图片副本");
     const probe=new Image();probe.src=prepared;await probe.decode();
     if(!opened||current!==loadVersion)return;
     reference=prepared;
     view.src=reference;view.hidden=false;
     sourceMeta={sourceEngine:image.sourceEngine||"图集结果",sourcePage:image.sourcePage||""};
     $("galleryKeywordStatus").textContent="参考图已加载；可修改关键词，或移除参考图只按文字搜索。";
   }catch(error){
     if(!opened||current!==loadVersion)return;
     reference="";view.removeAttribute("src");view.hidden=true;
     $("galleryKeywordStatus").textContent="参考图载入失败："+String(error?.message||error)+
       "；仍可删除参考图，按关键词搜索。";
   }
 }
 async function submit(){
   const q=$("galleryKeywordQuery").value.trim();
   if(!q)return void($("galleryKeywordStatus").textContent="请输入图片特征词或人工关键词");
   const selected=new Set([...$("galleryKeywordEngines").querySelectorAll("input:checked")]
     .map(input=>input.value));
   const choices=engineCache.filter(e=>selected.has(e.id));
   if(!choices.length)return void($("galleryKeywordStatus").textContent="请勾选至少一个搜索网站");
   const control=$("galleryKeywordSubmit");
   control.disabled=true;
   $("galleryKeywordStatus").textContent="正在创建新的关键词实时搜索图集…";
   try{
     const answer=await chrome.runtime.sendMessage({type:"liveCollectSearches",
       engines:choices,value:q,
       groupTitle:reference?"关键词找图 · 上传参考图片":"关键词找图 · 纯关键词",
       sourceImage:reference||"",textConstraints:{manual:q,ai:""},
       keepTabs:false,background:true});
     $("galleryKeywordStatus").textContent=answer?.ok?
       "新的实时搜索图集已打开":"二搜任务失败："+String(answer?.error||"未知错误");
     if(answer?.ok)close();
   }catch(error){$("galleryKeywordStatus").textContent="创建搜索失败："+String(error?.message||error);}
   finally{control.disabled=false;}
 }
 document.addEventListener("DOMContentLoaded",()=>{
   $("galleryKeywordCancel").addEventListener("click",close);
   $("galleryKeywordRemoveImage").addEventListener("click",removeReference);
   $("galleryKeywordDialog").addEventListener("close",()=>{loadVersion++;opened=false;reference="";sourceMeta=null;});
   $("galleryKeywordDialog").addEventListener("click",event=>{
     if(event.target===$("galleryKeywordDialog"))close();
   });
   $("galleryKeywordSubmit").addEventListener("click",()=>void submit());
 });
 root.JingSouGalleryKeywordSecond={open,close};
})(globalThis);
