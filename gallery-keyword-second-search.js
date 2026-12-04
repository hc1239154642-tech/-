/* Gallery-native keyword second search. Never send the user to the 360px
 * extension popup. Shows the selected card immediately, then verifies a local copy before submission; source pixels are not silently replaced with search origin.
 */
(function(root){
 "use strict";
 let opened=false,reference="",sourceMeta=null,engineCache=[],draftId="",loadVersion=0,session=0,sitesReady=false,referencePending=false,referenceFailed=false,submitting=false;
 let referenceReadController=null,sourceCurrent=()=>true;
 let fullEngineCache=[],hiddenKeys=[],selectedIds=new Set(),groupAssignments={},declaredGroups=[],activeGroup="",rangeAnchor=null;
 let boxGesture=null,suppressBoxClick=false,cancelBox=null;
 const $=id=>document.getElementById(id);
 function syncSubmit(){
   $("galleryKeywordSubmit").disabled=!opened||!sitesReady||referencePending||referenceFailed||submitting||!sourceCurrent();
   $("galleryKeywordRemoveImage").disabled=submitting||(!referencePending&&!referenceFailed&&!reference);
   $("galleryKeywordQuery").disabled=submitting;
   $("galleryKeywordGroup").disabled=submitting;
   for(const id of ["galleryKeywordSelectGroup","galleryKeywordInvertGroup","galleryKeywordClearGroup"])$(id).disabled=submitting;
   for(const input of $("galleryKeywordEngines").querySelectorAll("input[type=checkbox]"))input.disabled=submitting;
 }
 function resetSession(){
   referenceReadController?.abort();referenceReadController=null;
   const view=$("galleryKeywordImage");view.removeAttribute("src");view.hidden=true;
   cancelBox?.();suppressBoxClick=false;
   session++;loadVersion++;opened=false;sitesReady=false;referencePending=false;referenceFailed=false;submitting=false;
   reference="";sourceMeta=null;engineCache=[];fullEngineCache=[];hiddenKeys=[];selectedIds=new Set();draftId="";sourceCurrent=()=>true;
   syncSubmit();
 }
 function close(){
   const dialog=$("galleryKeywordDialog");
   resetSession();
   if(dialog?.open)dialog.close();
 }
 function removeReference(){
   if(!opened||submitting)return;
   // Remove only the draft's attachment; leave the source gallery untouched.
   referenceReadController?.abort();referenceReadController=null;
   loadVersion++;
   reference="";sourceMeta=null;
   const img=$("galleryKeywordImage");
   img.removeAttribute("src");img.hidden=true;
   $("galleryKeywordImageNote").textContent="本轮参考图片已移除，接下来只提交关键词；图库原图与历史不变。";
   $("galleryKeywordRemoveImage").disabled=true;
   referencePending=false;referenceFailed=false;syncSubmit();
   $("galleryKeywordStatus").textContent="纯关键词模式：输入或修改搜索词后启动搜索。";
 }
 function visibleEngines(){
   return JingSouKeywordEngineSelection.visible(engineCache,groupAssignments,activeGroup);
 }
 function updateSelectionStatus(){
   const visible=visibleEngines(),inGroup=visible.filter(e=>selectedIds.has(e.id)).length;
   $("galleryKeywordSelectionStatus").textContent=
     "当前分组已选 "+inGroup+"/"+visible.length+" · 全部分组已选 "+engineCache.filter(e=>selectedIds.has(e.id)).length+" 个网站";
 }
 function applyVisibleSelection(){
   for(const input of $("galleryKeywordEngines").querySelectorAll("input[type=checkbox]")){
     input.checked=selectedIds.has(input.value);
     input.closest(".gallery-keyword-engine")?.classList.toggle("is-selected",input.checked);
   }
   updateSelectionStatus();
 }
 function choose(ids,mode){
   if(!opened||submitting)return;
   selectedIds=JingSouKeywordEngineSelection.select(selectedIds,ids,mode);
   applyVisibleSelection();
 }
 function syncGroupFilter(){
   const node=$("galleryKeywordGroup"),prior=activeGroup;
   node.replaceChildren();
   const opt=document.createElement("option");opt.value="";opt.textContent="全部分组";node.append(opt);
   const list=JingSouKeywordEngineSelection.groups(engineCache,groupAssignments,declaredGroups);
   for(const [name,items] of list){
     const option=document.createElement("option");
     option.value=name;option.textContent=name+"（"+items.length+"）";
     node.append(option);
   }
   activeGroup=[...node.options].some(o=>o.value===prior)?prior:"";
   node.value=activeGroup;
 }
 function renderSites(){
   const host=$("galleryKeywordEngines");host.replaceChildren();
   const engines=visibleEngines();
   if(!engines.length){
     host.textContent="当前分组暂无关键词或设计素材网站。";
     updateSelectionStatus();return;
   }
   for(const engine of engines){
     const item=document.createElement("label");
     item.className="gallery-keyword-engine";item.dataset.engineId=engine.id;
     item.title=engine.name;
     const input=document.createElement("input");input.type="checkbox";
     input.value=engine.id;input.checked=selectedIds.has(engine.id);
     const visual=document.createElement("span");visual.className="gallery-keyword-engine-icon";
     const asset=({google:"google.png",bing:"bing.png",yandex:"yandex.png",baidu:"baidu.png"})[
       engine.id.startsWith("google")?"google":engine.id.startsWith("bing")?"bing":
       engine.id.startsWith("yandex")?"yandex":engine.id.startsWith("baidu")?"baidu":""];
     if(asset){
       const icon=document.createElement("img");icon.src="icons/engines/"+asset;
       icon.alt="";icon.addEventListener("error",()=>{icon.remove();visual.textContent=engine.name.slice(0,1);});
       visual.append(icon);
     }else{
       visual.textContent=engine.name.slice(0,1);
       const color=/^#[0-9a-f]{6}$/i.test(engine.color||"")?engine.color:"#64748b";
       visual.style.background=color;
     }
     const title=document.createElement("span");title.className="gallery-keyword-engine-name";title.textContent=engine.name;
     item.classList.toggle("is-selected",input.checked);
     item.append(input,visual,title);
     input.addEventListener("click",event=>{
       // A shifted click selects the entire contiguous VISIBLE range,
       // while ordinary clicks keep native checkbox behavior.
       if(!opened||submitting){event.preventDefault();return;}
       if(suppressBoxClick){event.preventDefault();suppressBoxClick=false;return;}
       if(event.shiftKey&&rangeAnchor){
         event.preventDefault();
         const ids=JingSouKeywordEngineSelection.range(visibleEngines().map(e=>e.id),rangeAnchor,engine.id);
         const ticket=session,group=activeGroup;
         setTimeout(()=>{if(opened&&session===ticket&&activeGroup===group)choose(ids,"select");},0);
       }else{
         selectedIds=JingSouKeywordEngineSelection.select(selectedIds,[engine.id],input.checked?"select":"clear");
         rangeAnchor=engine.id;applyVisibleSelection();
       }
     });
     host.append(item);
   }
   updateSelectionStatus();
 }
 function startBoxSelection(event){
   if(!opened||submitting||event.button!==0||(!event.altKey&&event.target.closest("label,input,button,select")))return;
   if(event.altKey)event.preventDefault();
   cancelBox?.();
   const frame=$("galleryKeywordEngines"),rect=frame.getBoundingClientRect();
   const x=event.clientX,y=event.clientY,pointerId=event.pointerId,ticket=session;
   boxGesture={x,y,initial:new Set(selectedIds),rect,active:false,additive:event.ctrlKey||event.metaKey};
   const move=ev=>{
     if(!boxGesture||session!==ticket||ev.pointerId!==pointerId||submitting)return;
     const dx=ev.clientX-x,dy=ev.clientY-y;
     if(Math.hypot(dx,dy)<5)return;
     boxGesture.active=true;
     const box={left:Math.min(x,ev.clientX),right:Math.max(x,ev.clientX),
       top:Math.min(y,ev.clientY),bottom:Math.max(y,ev.clientY)};
     const selection=$("galleryKeywordSelectionRect");
     const clip={left:Math.max(rect.left,box.left),top:Math.max(rect.top,box.top),
       right:Math.min(rect.right,box.right),bottom:Math.min(rect.bottom,box.bottom)};
     selection.hidden=false;
     Object.assign(selection.style,{left:clip.left-rect.left+"px",
       top:clip.top-rect.top+"px",
       width:Math.max(0,clip.right-clip.left)+"px",
       height:Math.max(0,clip.bottom-clip.top)+"px"});
     const entries=[...frame.querySelectorAll(".gallery-keyword-engine")].map(item=>({
       id:item.dataset.engineId,rect:item.getBoundingClientRect()}));
     const ids=JingSouKeywordEngineSelection.boxIds(entries,clip);
     const base=boxGesture.additive?boxGesture.initial:
       JingSouKeywordEngineSelection.select(boxGesture.initial,visibleEngines().map(e=>e.id),"clear");
     selectedIds=JingSouKeywordEngineSelection.select(base,ids,"select");
     applyVisibleSelection();
   };
   const up=ev=>{
     if(ev?.pointerId!==pointerId)return;
     window.removeEventListener("pointermove",move);
     window.removeEventListener("pointerup",up);
     window.removeEventListener("pointercancel",up);
     const moved=boxGesture?.active;
     if(ev?.type==="pointercancel"&&boxGesture){selectedIds=boxGesture.initial;applyVisibleSelection();}
     boxGesture=null;cancelBox=null;$("galleryKeywordSelectionRect").hidden=true;
     if(moved&&ev?.type!=="pointercancel"){suppressBoxClick=true;setTimeout(()=>{if(session===ticket)suppressBoxClick=false;},0);}
   };
   cancelBox=()=>up({type:"pointercancel",pointerId});
   window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);
   window.addEventListener("pointercancel",up);
 }
 async function open(image,{readImage,previewUrl,engines,current:currentSource=()=>true}={}){
   if(opened)return;
   if(!image||typeof readImage!=="function"||typeof currentSource!=="function"||!currentSource())throw Error("请选择一张当前任务的结果图片");
   sourceCurrent=currentSource;
   opened=true;sitesReady=false;referencePending=true;referenceFailed=false;submitting=false;draftId=crypto.randomUUID();
   reference="";sourceMeta=null;engineCache=[];selectedIds=new Set();
   $("galleryKeywordEngines").replaceChildren();
   const ticket=++session,current=++loadVersion;
   const alive=()=>opened&&ticket===session&&sourceCurrent();
   const view=$("galleryKeywordImage");
   view.removeAttribute("src");view.hidden=true;
   $("galleryKeywordRemoveImage").disabled=false;
   $("galleryKeywordImageNote").textContent="参考图片只用于本地预览和搜索记录，不是视觉匹配依据。";
   syncSubmit();
   $("galleryKeywordQuery").value=String(image.alt||image.title||"").trim().slice(0,180);
   $("galleryKeywordStatus").textContent="参考图载入中；你也可以删除图片只使用关键词。";
   const url=previewUrl||image.url||image.originalCandidateUrl||image.originalUrl;
   // Start the read synchronously in the original user gesture, before opening
   // the modal or doing any asynchronous storage work.
   let timer;
   // Read the selected card's exact displayed image. Remote preview does not
   // assert local-copy success, and must not grant any new permissions itself.
   let reading=null;
   if(url){
     const controller=new AbortController();referenceReadController=controller;
     try{reading=Promise.resolve(readImage(url,"关键词二搜",{signal:controller.signal})).then(async value=>{
       if(!/^data:image\/(?:png|jpeg|webp|gif);/i.test(value))throw Error("未取得可供二搜的图片副本");
       const probe=new Image();probe.src=value;await probe.decode();return {value};
     }).catch(error=>({error}));}
     catch(error){reading=Promise.resolve({error});}
     reading=Promise.race([reading,new Promise(resolve=>{
       timer=setTimeout(()=>{resolve({error:Error("图片副本读取超时（40秒）")});controller.abort();},40000);
       controller.signal.addEventListener("abort",()=>resolve({error:Error("REFERENCE_READ_CANCELLED")}),{once:true});
     })]).finally(()=>{clearTimeout(timer);if(referenceReadController===controller)referenceReadController=null;});
     if(/^(?:https?:\/\/|data:image\/(?:png|jpeg|webp|gif);)/i.test(url)){
       view.referrerPolicy="no-referrer";view.src=url;view.hidden=false;
       $("galleryKeywordImageNote").textContent="当前所选图片预览；正在准备本地参考副本，完成后才可启动搜索。";
     }
   }
   $("galleryKeywordDialog").showModal();
   try{
     const saved=await chrome.storage.local.get(["enabled","customEngines","keywordGroups","keywordBuiltinGroups","hiddenEngineKeys"]);
     if(!alive())return; // Removing a draft image must not cancel keyword site loading.
     groupAssignments=saved.keywordBuiltinGroups&&typeof saved.keywordBuiltinGroups==="object"?
       saved.keywordBuiltinGroups:{};
     fullEngineCache=JingSouKeywordEngineSelection.prepareCatalog(engines,saved.customEngines)
       .map(engine=>({...engine,groupPath:jingsouManagedSiteGroup(engine,groupAssignments,engines)}));
     declaredGroups=Array.isArray(saved.keywordGroups)?saved.keywordGroups:[];
     hiddenKeys=jingsouNormalizeHiddenKeys(saved.hiddenEngineKeys);
     engineCache=jingsouVisibleEngines(fullEngineCache,hiddenKeys);
     selectedIds=JingSouKeywordEngineSelection.enabledForCatalog(fullEngineCache,saved.enabled,DEFAULT_ENABLED);
     rangeAnchor=null;activeGroup="";
     syncGroupFilter();
     renderSites();sitesReady=true;syncSubmit();
   }catch(error){
     if(!alive())return;
     $("galleryKeywordStatus").textContent="搜索网站配置读取失败："+String(error?.message||error);
     return;
   }
   if(!alive()||current!==loadVersion)return;
   if(!url){
     referencePending=false;referenceFailed=true;syncSubmit();
     if(alive()&&current===loadVersion)$("galleryKeywordStatus").textContent=
       "图片没有可读取的网址；请关闭重试，或主动删除参考图后按关键词搜索。";
     return;
   }
   try{
     const outcome=await reading;
     if(outcome.error)throw outcome.error;
     const prepared=outcome.value;
     if(!alive()||current!==loadVersion)return;
     reference=prepared;referencePending=false;syncSubmit();
     view.src=reference;view.hidden=false;
     $("galleryKeywordImageNote").textContent="参考图片只用于本地预览和搜索记录，不是视觉匹配依据。";
     sourceMeta={sourceEngine:image.sourceEngine||"图集结果",sourcePage:image.sourcePage||""};
     $("galleryKeywordStatus").textContent="参考图已加载；可修改关键词，或移除参考图只按文字搜索。";
   }catch(error){
     if(!alive()||current!==loadVersion)return;
     reference="";referencePending=false;referenceFailed=true;syncSubmit();
     $("galleryKeywordImageNote").textContent="当前预览不代表本地副本已取得。请关闭重试或主动删除参考图。";
     $("galleryKeywordStatus").textContent="参考图载入失败："+String(error?.message||error)+
       "；请关闭重试，或主动删除参考图后按关键词搜索。";
   }
 }
 function invalidate(){
   if(opened&&!sourceCurrent()){close();return true;}return false;
 }
 async function submit(){
   if(!opened||!sitesReady||referencePending||referenceFailed||submitting)return;
   if(!sourceCurrent()){invalidate();return;}
   const ticket=session;
   const q=$("galleryKeywordQuery").value.trim();
   if(!q)return void($("galleryKeywordStatus").textContent="请输入图片特征词或人工关键词");
   const choices=engineCache.filter(e=>selectedIds.has(e.id));
   if(!choices.length)return void($("galleryKeywordStatus").textContent="请勾选至少一个搜索网站");
   cancelBox?.();submitting=true;syncSubmit();
   $("galleryKeywordStatus").textContent="正在创建新的关键词实时搜索图集…";
   try{
     const answer=await chrome.runtime.sendMessage({type:"liveCollectSearches",
       engines:choices,value:q,
       groupTitle:reference?"关键词找图 · 上传参考图片":"关键词找图 · 纯关键词",
       sourceImage:reference||"",textConstraints:{manual:q,ai:""},
       keepTabs:false,background:true,ackOnOpen:true,requestId:draftId});
     if(!opened||ticket!==session)return;
     const confirmed=answer?.ok===true&&answer.opened===true&&typeof answer.taskId==="string"&&Number.isInteger(answer.galleryTabId);
     $("galleryKeywordStatus").textContent=confirmed?
       "新的实时搜索图集已打开":"二搜任务失败："+String(answer?.error||"未收到目标图集创建回执");
     if(confirmed)close();
   }catch(error){if(opened&&ticket===session)$("galleryKeywordStatus").textContent="创建搜索失败："+String(error?.message||error);}
   finally{if(opened&&ticket===session){submitting=false;syncSubmit();}}
 }
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=="local"||!changes.hiddenEngineKeys||!opened||!sitesReady)return;
  hiddenKeys=jingsouNormalizeHiddenKeys(changes.hiddenEngineKeys.newValue);
  engineCache=jingsouVisibleEngines(fullEngineCache,hiddenKeys);cancelBox?.();rangeAnchor=null;syncGroupFilter();renderSites();syncSubmit();
 });
 document.addEventListener("DOMContentLoaded",()=>{
   $("galleryKeywordCancel").addEventListener("click",close);
   $("galleryKeywordRemoveImage").addEventListener("click",removeReference);
   $("galleryKeywordGroup").addEventListener("change",event=>{
     if(!opened||submitting){event.target.value=activeGroup;return;}
     cancelBox?.();activeGroup=event.target.value;rangeAnchor=null;renderSites();
   });
   for(const [id,mode] of [["galleryKeywordSelectGroup","select"],
     ["galleryKeywordInvertGroup","invert"],["galleryKeywordClearGroup","clear"]]){
     $(id).addEventListener("click",()=>choose(visibleEngines().map(e=>e.id),mode));
   }
   $("galleryKeywordEngines").addEventListener("pointerdown",startBoxSelection);
   $("galleryKeywordDialog").addEventListener("cancel",event=>{event.preventDefault();close();});
   $("galleryKeywordDialog").addEventListener("close",()=>{if(opened&&!$("galleryKeywordDialog").open)resetSession();});
   $("galleryKeywordDialog").addEventListener("click",event=>{
     if(event.target===$("galleryKeywordDialog"))close();
   });
   $("galleryKeywordSubmit").addEventListener("click",()=>void submit());
 });
 root.JingSouGalleryKeywordSecond={open,close,invalidate};
})(globalThis);
