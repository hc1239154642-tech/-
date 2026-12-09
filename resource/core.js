/* Resource Hub: data-only rules; no network or executable imported content. */
(function(root){'use strict';
const MAX=50000, DEPTH=32, BROWSER_NAMESPACE_KEY='resourceBrowserSourceNamespaceV1';
const namespaceOk=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
function safeUrl(raw){try{if(typeof raw!=='string'||raw.length>8192)return null;const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function normalize(nodes){let count=0;const seen=new Set();function walk(list,depth,path,namespace=null){if(!Array.isArray(list)||depth>DEPTH)throw Error('资源库文件夹深度超过 '+DEPTH+' 或结构无效');return list.map((n,i)=>{if(!n||typeof n!=='object'||seen.has(n))throw Error('资源库节点结构无效');if(++count>MAX)throw Error('合并后的资源库超过 '+MAX+' 个节点（含文件夹），未修改原资源库');seen.add(n);const id=path.concat(i).join('.'),title=String(n.title??'').slice(0,512);if(Array.isArray(n.children)){if(n.sourceNamespace!==undefined&&(depth!==0||title!=='浏览器书签'||!namespaceOk(n.sourceNamespace)))throw Error('浏览器配置来源身份无效');const sourceNamespace=n.sourceNamespace||namespace;return {id,title,children:walk(n.children,depth+1,path.concat(i),sourceNamespace),...(n.sourceNamespace?{sourceNamespace:n.sourceNamespace}:{})};}const url=safeUrl(n.url);const browserId=n.browserId;if(browserId!==undefined&&(typeof browserId!=='string'||!browserId||browserId.length>128||/[\x00-\x1f\x7f]/.test(browserId)))throw Error('浏览器书签来源身份无效');if(n.sourceNamespace!==undefined)throw Error('来源配置身份只能登记在书签快照目录');if(namespace&&!browserId)throw Error('带配置身份的浏览器书签缺少原生来源 ID');return {id,title,url,disabled:!url,...(browserId!==undefined?{browserId}:{})};});}return walk(nodes,0,[]);}
function parseHTML(html,doc){const bookmarks=typeof module==='object'&&module.exports?require('../bookmark-import.js'):root.JingSouBookmarks;if(!bookmarks)throw Error('书签解析器未加载');return normalize(bookmarks.readTree(html,doc));}
function appendTree(previous,incoming,title='导入书签',sourceNamespace=null){if(!Array.isArray(previous)||!Array.isArray(incoming)||!flatten(incoming).some(n=>!n.disabled))throw Error('没有有效书签');if(sourceNamespace!==null&&(!namespaceOk(sourceNamespace)||title!=='浏览器书签'))throw Error('浏览器来源配置身份无效');return normalize([...previous,{title,children:incoming,...(sourceNamespace?{sourceNamespace}:{})}]);}
function flatten(tree){const out=[];function walk(nodes,path,namespace=null){for(const n of nodes){const sourceNamespace=n.sourceNamespace||namespace;if(n.children)walk(n.children,[...path,n.title],sourceNamespace);else out.push({...n,path,...(sourceNamespace?{sourceNamespace}:{})});}}walk(tree,[]);return out;}
function browserEvidence(tree,namespace,browserId,{rules={},collectRules={},collection=null,pending=null,historyTasks=[]}={}){
 if(!namespaceOk(namespace)||typeof browserId!=='string'||!browserId)throw Error('浏览器资源身份无效');
 if(!Array.isArray(historyTasks)||historyTasks.length>10000)throw Error('历史资源关联数据无效');
 const searchRules=rules&&typeof rules==='object'?rules:{},collectorRules=collectRules&&typeof collectRules==='object'?collectRules:{},batches=Array.isArray(collection?.batches)?collection.batches:[],pendingRows=Array.isArray(pending?.plan)?pending.plan:[],historyByIdentity=new Map(),legacyBySiteOrigin=new Map();
 const identityKey=(ns,id,origin)=>JSON.stringify([ns,id,origin]);
 const tally=(map,key,task,batch)=>{let row=map.get(key);if(!row){row={tasks:new Set(),batches:0,items:0};map.set(key,row);}row.tasks.add(task.id);row.batches++;row.items+=Array.isArray(batch.items)?batch.items.length:0;};
 const legacyOrigin=batch=>{if(!Array.isArray(batch.items)||!batch.items.length)return null;const origins=new Set();for(const item of batch.items){try{const u=new URL(item?.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;origins.add(u.origin);}catch{return null;}if(origins.size>1)return null;}return origins.size===1?[...origins][0]:null;};
 const addLegacy=(siteId,origin,task,batch)=>{let variants=legacyBySiteOrigin.get(siteId);if(!variants){variants=new Map();legacyBySiteOrigin.set(siteId,variants);}const key=origin||'';let row=variants.get(key);if(!row){row={tasks:new Set(),batches:0,items:0};variants.set(key,row);}row.tasks.add(task.id);row.batches++;row.items+=Array.isArray(batch.items)?batch.items.length:0;};
 const catalog=typeof module==='object'&&module.exports?require('./catalog'):root.ResourceCatalog;
 for(const task of historyTasks){if(!Array.isArray(task?.snapshot?.batches))continue;for(const batch of task.snapshot.batches){if(!batch||typeof batch.siteId!=='string')continue;if(batch.sourceIdentity!==undefined){const i=catalog?.sourceIdentity(batch.sourceIdentity);if(i&&Array.isArray(batch.items)&&batch.items.length&&batch.items.every(x=>{try{return new URL(x.url).origin===i.origin;}catch{return false;}}))tally(historyByIdentity,identityKey(i.namespace,i.browserId,i.origin),task,batch);}else{const origin=legacyOrigin(batch);if(origin)addLegacy(batch.siteId,origin,task,batch);else addLegacy(batch.siteId,null,task,batch);}}}
 const empty=()=>({tasks:new Set(),batches:0,items:0});
 const sumRows=rows=>{const result=empty();for(const row of rows){for(const id of row.tasks)result.tasks.add(id);result.batches+=row.batches;result.items+=row.items;}return result;};
 const sites=flatten(tree).filter(n=>n.sourceNamespace===namespace&&n.browserId===browserId&&!n.disabled).map(n=>{const origin=new URL(n.url).origin,history=historyByIdentity.get(identityKey(namespace,browserId,origin))||empty(),variants=legacyBySiteOrigin.get(n.id)||new Map(),legacy=variants.get(origin)||empty(),otherLegacy=sumRows([...variants.entries()].filter(([siteOrigin])=>siteOrigin!==''&&siteOrigin!==origin).map(([,row])=>row)),unscopedLegacy=variants.get('')||empty();return {id:n.id,searchRule:Object.hasOwn(searchRules,n.id)&&typeof searchRules[n.id]==='string'&&Boolean(searchRules[n.id]),collectRule:Object.hasOwn(collectorRules,n.id)&&Boolean(collectorRules[n.id]),collectionBatches:batches.filter(b=>b&&b.siteId===n.id).length,collectionItems:batches.filter(b=>b&&b.siteId===n.id).reduce((sum,b)=>sum+(Array.isArray(b.items)?b.items.length:0),0),pendingPlan:pendingRows.filter(p=>p&&p.id===n.id).length,historyTasks:history.tasks.size,historyBatches:history.batches,historyItems:history.items,legacyHistoryTasks:legacy.tasks.size,legacyHistoryBatches:legacy.batches,legacyHistoryItems:legacy.items,legacyHistoryOtherOriginTasks:otherLegacy.tasks.size,legacyHistoryOtherOriginBatches:otherLegacy.batches,legacyHistoryOtherOriginItems:otherLegacy.items,legacyHistoryUnscopedTasks:unscopedLegacy.tasks.size,legacyHistoryUnscopedBatches:unscopedLegacy.batches,legacyHistoryUnscopedItems:unscopedLegacy.items};});
 return {matches:sites.length,ambiguous:sites.length>1,sites};
}
function treeStats(tree){let nodes=0,folders=0,links=0,disabled=0;function walk(items){for(const n of items){nodes++;if(n.children){folders++;walk(n.children);}else if(n.disabled)disabled++;else links++;}}walk(tree);return {nodes,folders,links,disabled};}
function hasNamespacedBrowserSnapshots(previous){return previous.some(n=>n&&n.title==='浏览器书签'&&Array.isArray(n.children)&&typeof n.sourceNamespace==='string');}
function assertNativeBrowserSnapshot(incoming,namespace){if(namespace===null)return;for(const n of flatten(incoming)){if(!n.disabled&&!n.browserId)throw Error('当前浏览器书签快照缺少原生来源 ID');}}
async function ensureBrowserNamespace(storage,locks,crypto=globalThis.crypto){
 if(!storage?.get||!storage?.set||!locks?.request||typeof crypto?.randomUUID!=='function')throw Error('浏览器配置来源身份存储不可用');
 return locks.request(BROWSER_NAMESPACE_KEY,async()=>{
  const old=(await storage.get(BROWSER_NAMESPACE_KEY))[BROWSER_NAMESPACE_KEY];
  if(old!==undefined){if(!namespaceOk(old))throw Error('浏览器配置来源身份损坏；为保护旧记录，拒绝自动重建');return old;}
  const next=crypto.randomUUID();if(!namespaceOk(next))throw Error('浏览器配置来源身份生成失败');
  await storage.set({[BROWSER_NAMESPACE_KEY]:next});
  const actual=(await storage.get(BROWSER_NAMESPACE_KEY))[BROWSER_NAMESPACE_KEY];
  if(actual!==next)throw Error('浏览器配置来源身份写入未确认');
  return next;
 });
}
// Append-only browser snapshots. Native bookmark IDs are scoped to a local
// browser-profile namespace; imported profiles cannot impersonate one another.
function browserDelta(previous,incoming,{namespace=null}={}){
 if(!Array.isArray(previous)||!Array.isArray(incoming))throw Error('浏览器书签快照结构无效');
 if(namespace!==null&&!namespaceOk(namespace))throw Error('浏览器配置来源身份无效');
 if(namespace===null&&hasNamespacedBrowserSnapshots(previous))throw Error('资源库已包含带配置身份的浏览器书签；必须提供当前配置身份后才能比较或导入');
 assertNativeBrowserSnapshot(incoming,namespace);
 const prior=previous.filter(n=>n.title==='浏览器书签'&&Array.isArray(n.children));
 const key=(path,n)=>JSON.stringify([path,n.title,n.url]),counts=new Map(),sources=new Map(),legacySources=new Map(),incomingIds=new Set();
 for(const n of flatten(incoming)){if(n.disabled||!n.browserId)continue;if(incomingIds.has(n.browserId))throw Error('重复浏览器书签来源 ID');incomingIds.add(n.browserId);}
 for(const wrapper of prior)for(const n of flatten(wrapper.children)){
  if(n.disabled)continue;const k=key(n.path,n);counts.set(k,(counts.get(k)||0)+1);
  if(n.browserId){const map=wrapper.sourceNamespace?sources:legacySources,id=wrapper.sourceNamespace?wrapper.sourceNamespace+'|'+n.browserId:n.browserId;if(!map.has(id))map.set(id,new Set());map.get(id).add(k);}
 }
 let duplicate=0,added=0,changed=0,unscoped=0,ambiguous=0;
 function walk(nodes,path){const out=[];for(const n of nodes){
  if(n.children){const children=walk(n.children,[...path,n.title]);if(children.length||!prior.length)out.push({title:n.title,children});}
  else if(!n.disabled){
   const k=key(path,n),num=counts.get(k)||0,id=n.browserId?(namespace?namespace+'|'+n.browserId:n.browserId):null,own=id?sources.get(id):null,legacy=id?legacySources.get(n.browserId):null;
   if(own){if(own.size!==1||!own.has(k)){changed++;if(own.size>1)ambiguous++;}else duplicate++;}
   else if(legacy){if(namespace){unscoped++;if(legacy.size>1)ambiguous++;}else if(legacy.size!==1||!legacy.has(k)){changed++;if(legacy.size>1)ambiguous++;}else duplicate++;}
   else if(namespace&&n.browserId){out.push({title:n.title,url:n.url,browserId:n.browserId});added++;}
   else if(num){counts.set(k,num-1);duplicate++;}
   else{out.push({title:n.title,url:n.url,...(n.browserId?{browserId:n.browserId}:{})});added++;}
  }
 }return out;}
 const fresh=walk(incoming,[]);return {added,duplicate,changed,unscoped,ambiguous,tree:added?appendTree(previous,fresh,'浏览器书签',namespace):previous};
}
// Compare a complete native snapshot only. Missing IDs may be another profile,
// unsupported URL or removed bookmark: never infer deletion or mutate the library.
function browserAudit(previous,incoming,{details=false,namespace=null}={}){
 if(!Array.isArray(previous)||!Array.isArray(incoming))throw Error('浏览器书签快照结构无效');
 if(namespace!==null&&!namespaceOk(namespace))throw Error('浏览器配置来源身份无效');
 if(namespace===null&&hasNamespacedBrowserSnapshots(previous))throw Error('资源库已包含带配置身份的浏览器书签；必须提供当前配置身份后才能比较或导入');
 assertNativeBrowserSnapshot(incoming,namespace);
 const ids=new Map(),seen=new Set();for(const n of flatten(incoming)){if(n.disabled||!n.browserId)continue;if(ids.has(n.browserId))throw Error('重复来源 ID');ids.set(n.browserId,JSON.stringify([n.path,n.title,n.url]));}
 let unchanged=0,changed=0,missing=0,ambiguous=0;const prior=new Map(),rows=[];let omitted=0;const legacyIds=new Set(),otherProfileIds=new Set();
 const display=k=>{const [path,title,url]=JSON.parse(k);return {path,title,origin:new URL(url).origin};};
 const add=(id,status,keys,current)=>{if(!details)return;if(rows.length>=100){omitted++;return;}const first=keys.size===1?[...keys][0]:null;const a=first?JSON.parse(first):null,b=current?JSON.parse(current):null;rows.push({id,status,previous:first?display(first):null,current:current?display(current):null,variants:keys.size,changes:a&&b?['path','title','url'].filter((_,i)=>JSON.stringify(a[i])!==JSON.stringify(b[i])):[]});};
 for(const wrapper of previous.filter(n=>n.title==='浏览器书签'&&Array.isArray(n.children))){
  if(namespace!==null&&wrapper.sourceNamespace!==namespace){
   for(const n of flatten(wrapper.children)){if(n.disabled||!n.browserId)continue;if(!wrapper.sourceNamespace)legacyIds.add(n.browserId);else otherProfileIds.add(wrapper.sourceNamespace+'|'+n.browserId);}
   continue;
  }
  for(const n of flatten(wrapper.children)){if(n.disabled||!n.browserId)continue;if(!prior.has(n.browserId))prior.set(n.browserId,new Set());prior.get(n.browserId).add(JSON.stringify([n.path,n.title,n.url]));}
 }
 for(const [id,keys] of prior){seen.add(id);const current=ids.get(id);if(keys.size!==1){ambiguous++;add(id,'ambiguous',keys,current);}else if(!ids.has(id)){missing++;add(id,'missing',keys,null);}else if(keys.has(current))unchanged++;else{changed++;add(id,'changed',keys,current);}}
 return {unchanged,changed,missing,ambiguous,legacyUnscoped:legacyIds.size,otherProfiles:otherProfileIds.size,newIds:[...ids.keys()].filter(id=>!seen.has(id)).length,...(details?{rows,omitted}:{})};
}
function selectBrowserFolders(nodes,ids){if(!ids.size)return [];function walk(list,include){return list.flatMap(n=>{const chosen=include||ids.has(n.id);if(n.children){const children=walk(n.children,chosen);return chosen||children.length?[{...n,children}]:[];}return chosen?[n]:[];});}return walk(nodes,ids.has('*'));}
function searchUrl(site,template,keyword){if(!site.url||typeof template!=='string'||template.length>4096||typeof keyword!=='string'||!keyword.trim()||keyword.length>512)throw Error('Invalid search input');const parts=template.split('{query}');if(parts.length!==2)throw Error('One {query} required');const marker='JINGSOU_QUERY_TOKEN_9284';if(template.includes(marker))throw Error('Reserved token');const check=new URL(parts.join(marker));if(!safeUrl(check.href)||check.origin!==new URL(site.url).origin||check.host.includes(marker)||!(check.pathname.includes(marker)||[...check.searchParams.values()].some(v=>v.includes(marker)))||check.hash.includes(marker))throw Error('Template must use same origin and query/path value');if(check.pathname.includes(marker)&&/^\.{1,2}$/.test(keyword))throw Error('Dot path keyword is unsafe');const result=parts.join(encodeURIComponent(keyword)),final=new URL(result);if(final.origin!==check.origin||!safeUrl(result)||final.pathname.split('/').length!==check.pathname.split('/').length)throw Error('Search URL changed structure');return final.href;}
function plan(tree,selected,rules,keyword,dedupe=true){if(typeof keyword!=='string'||!keyword.trim()||keyword.length>512)throw Error('Invalid search input');encodeURIComponent(keyword);const results=[],seen=new Set();for(const site of flatten(tree)){if(!selected.has(site.id)||site.disabled)continue;try{const url=searchUrl(site,rules[site.id],keyword);if(dedupe&&seen.has(url))continue;seen.add(url);results.push({id:site.id,title:site.title,url,status:'ready'});}catch{results.push({id:site.id,title:site.title,url:site.url,status:'unconfigured'});}}return results;}
const api={MAX_NODES:MAX,BROWSER_NAMESPACE_KEY,namespaceOk,ensureBrowserNamespace,safeUrl,normalize,parseHTML,appendTree,flatten,treeStats,searchUrl,plan,browserDelta,browserAudit,browserEvidence,selectBrowserFolders};if(typeof module==='object')module.exports=api;else root.ResourceHub=api;
})(globalThis);
