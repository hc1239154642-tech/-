(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ResourceSearchScope=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function readyRows(rows){
  if(!Array.isArray(rows))throw Error('搜索计划无效');
  const seen=new Set();
  return rows.filter(row=>{
   if(!row||typeof row.id!=='string'||!row.id||row.status!=='ready'||typeof row.url!=='string')return false;
   if(seen.has(row.id))return false;
   seen.add(row.id);return true;
  });
 }
 function selectionKey(ids){
  if(!(ids instanceof Set))throw Error('书签选择状态无效');
  return JSON.stringify([...ids].filter(x=>typeof x==='string').sort());
 }
 function selectedRows(rows,ids){
  if(!(ids instanceof Set))throw Error('搜索目标选择无效');
  const ready=readyRows(rows);
  return ready.filter(row=>ids.has(row.id));
 }
 function selectAll(rows){return new Set(readyRows(rows).map(row=>row.id));}
 function invert(rows,ids){
  const next=new Set(ids),ready=readyRows(rows);
  for(const row of ready){if(next.has(row.id))next.delete(row.id);else next.add(row.id);}
  for(const id of [...next])if(!ready.some(row=>row.id===id))next.delete(id);
  return next;
 }
 function toggle(rows,ids,id,checked){
  const ready=readyRows(rows);
  if(!ready.some(row=>row.id===id))throw Error('只能选择已配置搜索入口的网站');
  const next=new Set(ids);
  if(checked)next.add(id);else next.delete(id);
  return next;
 }
 function renderPlan(container,rows,ids,onChange){
  if(!container||typeof container.replaceChildren!=='function'||typeof onChange!=='function')throw Error('搜索计划界面参数无效');
  let currentIds=new Set(ids);container.replaceChildren();
  for(const row of rows){
   const ready=row.status==='ready',item=document.createElement('div');item.className='search-plan-row';item.dataset.status=ready?'ready':'unconfigured';
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=ready&&ids.has(row.id);check.disabled=!ready;check.dataset.siteId=row.id;
   if(ready)check.addEventListener('change',()=>{currentIds=toggle(rows,currentIds,row.id,check.checked);onChange(new Set(currentIds));});
   label.append(check,document.createTextNode(row.title||'未命名网站'));
   const meta=document.createElement('span');meta.className='search-plan-meta';meta.textContent=(Array.isArray(row.path)?row.path.join(' / '):'')+(ready?' · 已配置搜索模板':' · 未配置搜索模板');
   if(typeof row.url==='string'&&row.url){const a=document.createElement('a');a.textContent=ready?'打开搜索入口':'打开网站主页';a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';meta.append(a);}
   item.append(label,meta);container.append(item);
  }
 }
 function validateSnapshot(rows,keyword,selection,expectedKeyword,expectedSelection){
  return Array.isArray(rows)&&rows.length>0&&typeof keyword==='string'&&keyword===expectedKeyword&&selection===expectedSelection;
 }
 return Object.freeze({readyRows,selectionKey,selectedRows,selectAll,invert,toggle,renderPlan,validateSnapshot});
});
