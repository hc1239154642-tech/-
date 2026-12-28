/* Small, shared status line for embedded workspaces. */
(function(){
'use strict';
const target=document.querySelector('[data-engine-registry-status]');
if(!target)return;
const registry=globalThis.JingSouEngineRegistry;
if(!registry){target.textContent='统一引擎目录未加载，请检查插件脚本顺序。';return;}
const s=registry.summary,compact=target.hasAttribute('data-compact');
target.textContent=compact?'统一目录 '+s.total+' 项：'+s.formal+' 正式 · '+s.pending+' 待核验':'统一引擎目录 '+s.total+' 项：'+s.formal+' 个正式引擎、'+s.pending+' 个待核验候选；另有 '+s.researchOnly+' 个 API / AI / 移动端研究项独立保留。候选未通过实机核验前不会进入正式执行器。';
if(typeof chrome!=='undefined'&&chrome.runtime&&chrome.tabs&&typeof chrome.tabs.create==='function'&&typeof chrome.runtime.getURL==='function'){
 const button=document.createElement('button');
 button.type='button';
 button.className='registry-manager-link';
 button.textContent=compact?'管理':`管理 ${s.total} 条引擎记录`;
 button.addEventListener('click',()=>{try{chrome.tabs.create({url:chrome.runtime.getURL('options.html#builtinEngineManager')});}catch(error){target.dataset.openError='true';}});
 target.append(' ',button);
}
})();
