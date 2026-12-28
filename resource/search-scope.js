(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ResourceSearchScope=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function openableRows(rows){
  if(!Array.isArray(rows))throw Error('搜索计划无效');
  const seen=new Set();
  return rows.filter(row=>{
   if(!row||typeof row.id!=='string'||!row.id||!['ready','fallback'].includes(row.status)||typeof row.url!=='string')return false;
   if(seen.has(row.id))return false;
   seen.add(row.id);return true;
  });
 }
 function selectionKey(ids){
  if(!(ids instanceof Set))throw Error('书签选择状态无效');
  return JSON.stringify([...ids].filter(x=>typeof x==='string').sort());
 }
 function readyRows(rows){return Array.isArray(rows)?rows.filter(row=>row&&row.status==='ready'):[];}
 function selectedRows(rows,ids){
  if(!(ids instanceof Set))throw Error('搜索目标选择无效');
  return openableRows(rows).filter(row=>ids.has(row.id));
 }
 // Execution is stricter than the UI projection: never silently discard an
 // explicitly selected stale/invalid ID or hide duplicate plan identities.
 function dispatchRows(rows,ids){
  if(!Array.isArray(rows)||!rows.length||!(ids instanceof Set)||!ids.size)throw Error('必须明确选择唯一的搜索目标');
  const seen=new Set(),selected=[];
  for(const row of rows){
   if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id))throw Error('搜索计划包含重复或无效站点身份');
   seen.add(row.id);
   if(!ids.has(row.id))continue;
   if(typeof row.url!=='string'||!(row.status==='ready'&&row.searchMode==='native'||row.status==='fallback'&&row.searchMode==='google-site'))throw Error('所选网站没有可执行搜索方式');
   selected.push(row);
  }
  if(selected.length!==ids.size)throw Error('选择中包含已失效的网站目标');
  return selected;
 }
 function selectAll(rows){return new Set(openableRows(rows).map(row=>row.id));}
 function invert(rows,ids){
  const next=new Set(ids),ready=openableRows(rows);
  for(const row of ready){if(next.has(row.id))next.delete(row.id);else next.add(row.id);}
  for(const id of [...next])if(!ready.some(row=>row.id===id))next.delete(id);
  return next;
 }
 function toggle(rows,ids,id,checked){
  const ready=openableRows(rows);
  if(!ready.some(row=>row.id===id))throw Error('只能选择可用的搜索入口网站');
  const next=new Set(ids);
  if(checked)next.add(id);else next.delete(id);
  return next;
 }
 function renderPlan(container,rows,ids,onChange,options={}){
  if(!container||typeof container.replaceChildren!=='function'||typeof onChange!=='function')throw Error('搜索计划界面参数无效');
  let currentIds=new Set(ids);container.replaceChildren();
  for(const row of rows){
   const native=row.status==='ready',fallback=row.status==='fallback',openable=native||fallback,item=document.createElement('div');item.className='search-plan-row';item.dataset.status=row.status;
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=openable&&ids.has(row.id);check.disabled=!openable;check.dataset.siteId=row.id;
   if(openable){let shift=false;check.addEventListener('click',event=>{shift=Boolean(event.shiftKey);});check.addEventListener('change',()=>{currentIds=typeof options.select==='function'?options.select(currentIds,row.id,check.checked,shift):toggle(rows,currentIds,row.id,check.checked);shift=false;for(const node of container.querySelectorAll?.('input[data-site-id]')||[])node.checked=!node.disabled&&currentIds.has(node.dataset.siteId);onChange(new Set(currentIds));});}
   label.append(check,document.createTextNode(row.title||'未命名网站'));
   const meta=document.createElement('span');meta.className='search-plan-meta';meta.textContent=(Array.isArray(row.path)?row.path.join(' / '):'')+(native?' · 网站原生搜索':fallback?' · Google 定向搜索（site:）':' · 不可搜索：未配置且网址不支持定向搜索');
   if(typeof row.url==='string'&&row.url){const a=document.createElement('a');a.textContent=native?'打开站内搜索':fallback?'打开 Google 定向搜索':'打开网站主页';a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';meta.append(a);}
   item.append(label,meta);container.append(item);
  }
 }
 function googleSiteUrl(site,keyword){
  if(!site||typeof site.url!=='string'||typeof keyword!=='string'||!keyword.trim()||keyword.length>512)return null;
  try{
   const u=new URL(site.url);
   if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!u.hostname)return null;
   const host=u.hostname.toLowerCase().replace(/^www\./,'');
   if(!host||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host))return null;
   return 'https://www.google.com/search?q='+encodeURIComponent('site:'+host+' '+keyword.trim());
  }catch{return null;}
 }
 function validateSnapshot(rows,keyword,selection,expectedKeyword,expectedSelection){
  return Array.isArray(rows)&&rows.length>0&&typeof keyword==='string'&&keyword===expectedKeyword&&selection===expectedSelection;
 }
 function filterRows(rows,query){
  if(!Array.isArray(rows))throw Error('搜索计划无效');
  const q=String(query||'').trim().toLocaleLowerCase();
  if(!q)return rows.slice();
  return rows.filter(row=>{
   if(!row||typeof row!=='object')return false;
   const fields=[row.id,row.title,row.url,...(Array.isArray(row.path)?row.path:[])];
   return fields.some(value=>typeof value==='string'&&value.toLocaleLowerCase().includes(q));
  });
 }
 function filterBookmarkTree(tree,query){
  if(!Array.isArray(tree))throw Error('书签树无效');
  const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase();
  const terms=normalize(query).trim().split(/\s+/u).filter(Boolean);
  const matches=values=>{const haystack=normalize(values.filter(value=>typeof value==='string').join(' '));return terms.every(term=>haystack.includes(term));};
  function walk(nodes,path=[],includeAll=false){
   const out=[];
   for(const node of nodes){
    if(!node||typeof node!=='object'||Array.isArray(node))continue;
    if(Array.isArray(node.children)){
     const keep=includeAll||matches([node.id,node.title,...path]);
     const children=walk(node.children,[...path,String(node.title||'')],keep);
     if(keep||children.length)out.push({...node,children});
    }else if(includeAll||matches([node.id,node.title,node.url,...path]))out.push({...node});
   }
   return out;
  }
  return walk(tree,[],!terms.length);
 }
 function selectVisible(rows,ids,universe=rows){
  if(!(ids instanceof Set))throw Error('搜索目标选择无效');
  const valid=new Set(openableRows(universe).map(row=>row.id)),visible=new Set(openableRows(rows).map(row=>row.id));
  const next=new Set([...ids].filter(id=>valid.has(id)));
  for(const id of visible)next.add(id);
  return next;
 }
 function invertVisible(rows,ids,universe=rows){
  if(!(ids instanceof Set))throw Error('搜索目标选择无效');
  const valid=new Set(openableRows(universe).map(row=>row.id)),visible=new Set(openableRows(rows).map(row=>row.id));
  const next=new Set([...ids].filter(id=>valid.has(id)));
  for(const id of visible){if(next.has(id))next.delete(id);else next.add(id);}
  return next;
 }
 return Object.freeze({readyRows,openableRows,selectionKey,selectedRows,dispatchRows,selectAll,invert,toggle,renderPlan,filterRows,filterBookmarkTree,selectVisible,invertVisible,googleSiteUrl,validateSnapshot});
});
