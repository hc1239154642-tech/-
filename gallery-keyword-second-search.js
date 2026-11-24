/* Gallery-native keyword second search. Never send the user to the 360px
 * extension popup. Requires a verified local thumbnail copy before showing
 * the reference; source pixels are not silently replaced with search origin.
 */
(function(root){
 "use strict";
 let opened=false,reference="",sourceMeta=null,engineCache=[];
 const $=id=>document.getElementById(id);
 function close(){
   const dialog=$("galleryKeywordDialog");
   if(dialog?.open)dialog.close();
   opened=false;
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
   const url=image.url||image.originalCandidateUrl||image.originalUrl;
   if(!url)throw Error("所选图片没有可读取的地址");
   opened=true;
   $("galleryKeywordStatus").textContent="正在生成本地参考图，请确认图片来源权限…";
   $("galleryKeywordImage").hidden=true;
   $("galleryKeywordDialog").showModal();
   try{
     // readGalleryImage uses the existing explicit origin-permission request and
     // bounded image normalization pathway from the reverse-search gallery.
     reference=await readImage(url,"关键词二搜");
     if(!/^data:image\/(?:png|jpeg|webp|gif);/i.test(reference))
       throw Error("未取得可供二搜的图片副本");
     const probe=new Image();probe.src=reference;await probe.decode();
     if(!opened)return;
     const view=$("galleryKeywordImage");view.src=reference;view.hidden=false;
     sourceMeta={sourceEngine:image.sourceEngine||"图集结果",sourcePage:image.sourcePage||""};
     const text=String(image.alt||image.title||"").trim().slice(0,180);
     $("galleryKeywordQuery").value=text;
     const saved=await chrome.storage.local.get(["enabled","customEngines"]);
     engineCache=[...engines,...(Array.isArray(saved.customEngines)?saved.customEngines:[])]
       .filter(e=>e.category==="keyword"||e.category==="design");
     const enabled=new Set([...(saved.enabled?.keyword||DEFAULT_ENABLED.keyword||[]),
       ...(saved.enabled?.design||DEFAULT_ENABLED.design||[])]);
     renderSites(engineCache,enabled);
     $("galleryKeywordStatus").textContent="参考图已加载。请填写或修改关键词，再选择网站搜索；关键词网站按文字检索，不会直接比对图片像素。";
     $("galleryKeywordSubmit").disabled=false;
     $("galleryKeywordQuery").focus();
   }catch(error){
     reference="";$("galleryKeywordImage").hidden=true;
     $("galleryKeywordStatus").textContent="无法载入参考图："+String(error?.message||error)+
       "。请换一张图片或检查网站读取权限。";
     $("galleryKeywordSubmit").disabled=true;
   }
 }
 async function submit(){
   const q=$("galleryKeywordQuery").value.trim();
   if(!reference)return void($("galleryKeywordStatus").textContent="参考图尚未正常加载");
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
       engines:choices,value:q,groupTitle:"关键词找图 · 上传参考图片",
       sourceImage:reference,textConstraints:{manual:q,ai:""},
       keepTabs:false,background:true});
     $("galleryKeywordStatus").textContent=answer?.ok?
       "新的实时搜索图集已打开":"二搜任务失败："+String(answer?.error||"未知错误");
     if(answer?.ok)close();
   }catch(error){$("galleryKeywordStatus").textContent="创建搜索失败："+String(error?.message||error);}
   finally{control.disabled=false;}
 }
 document.addEventListener("DOMContentLoaded",()=>{
   $("galleryKeywordCancel").addEventListener("click",close);
   $("galleryKeywordDialog").addEventListener("close",()=>{opened=false;reference="";sourceMeta=null;});
   $("galleryKeywordDialog").addEventListener("click",event=>{
     if(event.target===$("galleryKeywordDialog"))close();
   });
   $("galleryKeywordSubmit").addEventListener("click",()=>void submit());
 });
 root.JingSouGalleryKeywordSecond={open,close};
})(globalThis);
