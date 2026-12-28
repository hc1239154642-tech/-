/* One shared evidence popover for all gallery cards.
 * Attached to body to escape card overflow:hidden and masonry clipping.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouEvidencePopover=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 let panel=null,owner=null,activeOnInspect=null;
 function ensure(){
  if(panel)return panel;
  panel=document.createElement("section");
  panel.className="evidence-popover";
  panel.id="jingsouEvidencePopover";
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-label","图片证据检验");
  panel.hidden=true;
  const heading=document.createElement("header");
  heading.className="evidence-popover-heading";
  const title=document.createElement("strong");title.textContent="图片证据检验";
  const close=document.createElement("button");close.type="button";
  close.className="evidence-popover-close";close.textContent="×";
  close.setAttribute("aria-label","关闭图片证据检验");
  close.addEventListener("click",()=>hide(true));
  heading.append(title,close);
  const grid=document.createElement("div");grid.className="evidence-popover-grid";
  const action=document.createElement("button");action.type="button";
  action.className="evidence-popover-inspect";action.textContent="检验来源网页";
  action.addEventListener("click",event=>{
   event.preventDefault();event.stopPropagation();
   const inspect=activeOnInspect;
   hide();
   if(typeof inspect==="function")inspect();
  });
  const quality=document.createElement("div");
  quality.className="evidence-popover-quality";
  quality.setAttribute("role","status");
  panel.append(heading,grid,quality,action);
  document.body.append(panel);
  document.addEventListener("pointerdown",event=>{
   if(!panel.hidden&&!panel.contains(event.target)&&!owner?.contains(event.target))hide();
  },true);
  document.addEventListener("keydown",event=>{
   if(event.key==="Escape"&&!panel.hidden){event.preventDefault();hide(true);}
  });
  document.querySelector(".source-sidebar")?.addEventListener("scroll",hide,{passive:true});
  window.addEventListener("resize",()=>{if(!panel.hidden)position();},{passive:true});
  window.addEventListener("scroll",()=>{if(!panel.hidden)position();},{capture:true,passive:true});
  return panel;
 }
 function position(){
  if(!owner||!owner.isConnected){hide();return;}
  const box=owner.getBoundingClientRect(),width=panel.offsetWidth||340,height=panel.offsetHeight||210;
  const left=Math.max(8,Math.min(box.left,window.innerWidth-width-8));
  const top=box.bottom+height+8<=window.innerHeight?box.bottom+6:
   Math.max(8,box.top-height-6);
  panel.style.left=left+"px";panel.style.top=top+"px";
 }
 function hide(restoreFocus=false){
  if(!panel||panel.hidden)return;
  const trigger=owner;
  panel.hidden=true;owner=null;activeOnInspect=null;
  if(trigger){trigger.setAttribute("aria-expanded","false");if(restoreFocus&&trigger.isConnected)trigger.focus();}
 }
 function show(trigger,evidence,onInspect,refreshing=false){
  if(!trigger||!evidence)return;
  ensure();
  if(!refreshing&&owner===trigger&&!panel.hidden){hide();return;}
  if(owner)owner.setAttribute("aria-expanded","false");
  owner=trigger;activeOnInspect=onInspect;
  const grid=panel.querySelector(".evidence-popover-grid");
  grid.replaceChildren();
  for(const [name,value] of [["视觉",evidence.visual],["文字",evidence.text],
    ["综合",evidence.combined],["来源",evidence.source]]){
   const cell=document.createElement("div");cell.className="evidence-popover-cell";
   const label=document.createElement("b");label.textContent=name;
   const detail=document.createElement("span");detail.textContent=String(value||"未知");
   cell.append(label,detail);
   if(name==="来源")cell.title=String(evidence.sourceDetail||"");
   grid.append(cell);
  }
  panel.querySelector(".evidence-popover-quality").textContent=
    "原图质量｜"+String(evidence.originalQuality||"未核验")+
    "（独立于视觉相似度评分）";
  const action=panel.querySelector(".evidence-popover-inspect");
  action.hidden=!evidence.canCheckSource;
  action.disabled=!evidence.canCheckSource;
  trigger.setAttribute("aria-expanded","true");
  panel.hidden=false;
  position();
 }
 function refresh(){
  if(!owner||!panel||panel.hidden)return;
  const previous=owner,{evidenceId,evidenceTask,evidenceGeneration}=previous.dataset;
  if(!evidenceId||!evidenceTask||!evidenceGeneration){hide();return;}
  const candidates=[...document.querySelectorAll(".evidence-popover-trigger")].filter(x=>x.dataset.evidenceId===evidenceId&&x.dataset.evidenceTask===evidenceTask&&x.dataset.evidenceGeneration===evidenceGeneration);
  if(candidates.length!==1||!candidates[0].jingsouEvidence){hide();return;}
  const trigger=candidates[0];show(trigger,trigger.jingsouEvidence,trigger.jingsouInspect,true);
 }
 return {show,hide,refresh};
});
