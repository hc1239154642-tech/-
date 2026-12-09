(function resourceWorkspaceMode(){
 'use strict';
 const body=document.body;
 const tabButtons=Array.from(document.querySelectorAll('[data-workspace-tab]'));
 const panels=Array.from(document.querySelectorAll('[data-workspace-panel]'));
 const toggle=document.getElementById('toggleAdvancedMode');
 let currentTab='search';
 const paneWidth=document.getElementById('bookmarkPaneWidth'),paneWidthValue=document.getElementById('bookmarkPaneWidthValue');
 function updateBookmarkPaneWidth(){
  if(!paneWidth)return;
  const raw=Number(paneWidth.value),width=Number.isFinite(raw)?Math.max(230,Math.min(520,Math.round(raw/10)*10)):280;
  body.style.setProperty('--bookmark-pane-width',width+'px');
  if(paneWidthValue)paneWidthValue.textContent=width+' px';
 }
 if(paneWidth){paneWidth.addEventListener('input',updateBookmarkPaneWidth);updateBookmarkPaneWidth();}

 function activateTab(name){
  if((name==='sites'||name==='advanced')&&!body.classList.contains('advanced-mode'))name='search';
  currentTab=name;
  body.dataset.workspaceTab=name;
  panels.forEach(panel=>{panel.hidden=panel.dataset.workspacePanel!==name;});
  tabButtons.forEach(button=>{
   const selected=button.dataset.workspaceTab===name;
   button.setAttribute('aria-selected',selected?'true':'false');
  });
 }

 function setAdvancedMode(enabled){
  body.classList.toggle('advanced-mode',enabled);
  if(toggle){
   toggle.setAttribute('aria-pressed',enabled?'true':'false');
   toggle.textContent=enabled?'隐藏高级工具':'显示高级工具';
   toggle.title=enabled?'隐藏网站规则、采集参数和诊断工具':'显示网站规则、采集参数和诊断工具';
  }
  document.querySelectorAll('.workspace-advanced-tab').forEach(button=>{button.hidden=!enabled;});
  if(!enabled&&(currentTab==='sites'||currentTab==='advanced'))activateTab('search');
 }

 tabButtons.forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.workspaceTab)));
 if(toggle)toggle.addEventListener('click',()=>setAdvancedMode(!body.classList.contains('advanced-mode')));

 setAdvancedMode(false);
 activateTab('search');
})();
