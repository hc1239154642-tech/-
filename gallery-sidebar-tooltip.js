/* JingSou v1.20.2: full-text hover/focus tooltip for clipped sidebar status.
 * Reads only local textContent; no network, analytics, or persistent logging.
 */
(function(){
"use strict";
const ids=["pageInfo","publisherIndexStatus","visualScoreStatus",
 "highResolutionStatus","highResolutionProgressDetails"];
const targets=new Set(ids);
const selector=ids.map(id=>"#"+id).join(",");
let active=null;
const tip=document.createElement("div");
tip.id="jingsouSidebarStatusTooltip";
tip.className="sidebar-status-tooltip";
tip.setAttribute("role","tooltip");
tip.hidden=true;
document.body.append(tip);
function position(node){
 const rect=node.getBoundingClientRect();
 const w=tip.offsetWidth||320,h=tip.offsetHeight||40;
 // Prefer opening to the right of the sidebar; clamp for narrow windows.
 let left=rect.right+12;
 if(left+w>innerWidth-10)left=rect.left-w-12;
 if(left<10)left=Math.min(Math.max(10,rect.left),Math.max(10,innerWidth-w-10));
 const top=Math.max(10,Math.min(rect.top,innerHeight-h-10));
 tip.style.left=left+"px";
 tip.style.top=top+"px";
}
function hide(){
 if(active)active.removeAttribute("aria-describedby");
 active=null;tip.hidden=true;tip.textContent="";
}
function show(node){
 if(!node||!node.isConnected||node.hidden||node.closest("[hidden]"))return hide();
 const value=(node.textContent||"").trim();
 if(!value)return hide();
 if(active&&active!==node)active.removeAttribute("aria-describedby");
 active=node;tip.textContent=value;tip.hidden=false;
 node.setAttribute("aria-describedby",tip.id);
 position(node);
}
for(const id of ids){
 const node=document.getElementById(id);
 if(node&&!node.hasAttribute("tabindex"))node.tabIndex=0;
}
document.addEventListener("mouseover",event=>{
 const node=event.target instanceof Element?event.target.closest(selector):null;
 if(node)show(node);
});
document.addEventListener("mouseout",event=>{
 if(active&&event.target instanceof Node&&active.contains(event.target)&&
   !(event.relatedTarget instanceof Node&&active.contains(event.relatedTarget))&&
   document.activeElement!==active)hide();
});
document.addEventListener("focusin",event=>{
 const node=event.target instanceof Element?event.target.closest(selector):null;
 if(node)show(node);
});
document.addEventListener("focusout",event=>{
 if(active===event.target)hide();
});
document.addEventListener("keydown",event=>{if(event.key==="Escape")hide();});
document.querySelector(".source-sidebar")?.addEventListener("scroll",hide,{passive:true});
window.addEventListener("resize",()=>{if(active)position(active);},{passive:true});
const observer=new MutationObserver(()=>{
 if(!active)return;
 if(!active.isConnected||active.hidden||active.closest("[hidden]")){hide();return;}
 tip.textContent=(active.textContent||"").trim();
 if(!tip.textContent){hide();return;}
 position(active);
});
const sidebar=document.querySelector(".source-sidebar");
if(sidebar)observer.observe(sidebar,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
})();
