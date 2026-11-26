/* Built-in learning reference tier. Derived from the runtime catalog, never an
 * alternative executable adapter or an automatically deployed resource rule. */
(function(root){'use strict';
const own=(obj,key)=>obj&&Object.prototype.hasOwnProperty.call(obj,key)?obj[key]:null;
function safe(raw){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u:null;}catch{return null;}}
function snapshot(catalog,results,uploads,capabilities){
 if(!Array.isArray(catalog))throw Error('缺少内置引擎目录');
 const seen=new Set();const rows=catalog.map(e=>{
  if(!e||typeof e.id!=='string'||!e.id||seen.has(e.id)||!['reverse','keyword','design'].includes(e.category)||!['url','assist','keyword'].includes(e.mode))throw Error('内置引擎身份或模式无效');seen.add(e.id);
  const token=e.mode==='url'?'{imageUrl}':e.mode==='keyword'?'{query}':null,template=e.template||null,home=e.home||null;
  const marker='JINGSOU_SEED_TOKEN';const entry=token?safe(typeof template==='string'?template.replace(token,marker):''):safe(home);
  if(!entry||token&&(template.split(token).length!==2||entry.host.includes(marker)||entry.hash.includes(marker)||!(entry.pathname.includes(marker)||[...entry.searchParams.values()].some(v=>v.includes(marker))))||home&&!safe(home))throw Error('内置引擎入口无效：'+e.id);
  const result=own(results,e.id),upload=own(uploads?.engines,e.id),cap=capabilities?.describe(e),blocked=capabilities?.preflight(e)?.ok===false;
  return {id:e.id,name:e.name,category:e.category,mode:e.mode,origin:entry.origin,template,home,regionCandidate:e.regionCandidate===true,
   result:result?{parser:result.parser,itemSelector:result.itemSelector}:null,
   upload:upload?{selectors:[...upload.selectors],timeoutMs:upload.timeoutMs,...(typeof upload.needsLensOpen==='boolean'?{needsLensOpen:upload.needsLensOpen}:{})}:null,
   uploadPolicy:blocked?'blocked-web':cap?.trustedUpload?'trusted-runtime-only':upload?'existing-adapter-only':'not-listed',
   source:['engines.js',...(result?['adapters/result-rules.js']:[]),...(upload?['adapters/upload-rules.js']:[]),'background.js','search-engine-capabilities.js'],
   state:'source-reference',liveVerified:false,resourceRule:null};
 });return {format:'jingsou-engine-rule-seeds',version:1,liveVerified:false,rows};
}
function current(){return snapshot(root.ENGINE_CATALOG,root.JingSouResultRules,root.JingSouUploadRules,root.JingSouEngineCapabilities);}
function forOrigin(rows,url){const u=safe(url);return u?rows.filter(r=>r.origin===u.origin||r.home&&safe(r.home)?.origin===u.origin):[];}
// Read-only DOM count. Not the native image parser, not a resource extraction
// certificate, and never executes an upload, click, fetch or scrolling.
function probe(expected,itemSelector,selectors){
 if(location.href!==expected)throw Error('目标页面变化');
 if(itemSelector!==null&&(typeof itemSelector!=='string'||!itemSelector||itemSelector.length>512)||!Array.isArray(selectors)||selectors.length>20||selectors.some(s=>typeof s!=='string'||!s||s.length>512))throw Error('样本选择器无效');
 const itemCount=itemSelector?document.querySelectorAll(itemSelector).length:null;
 return {itemCount,upload:selectors.map(selector=>{const matches=document.querySelectorAll(selector);return {selector,count:matches.length,available:[...matches].filter(el=>el.localName==='input'&&el.type==='file'&&!el.disabled).length};}),liveVerified:false};
}
function templatePlan(rows,engineId,sites,selected,existing,hub){
 const row=rows.find(r=>r.id===engineId);if(!row||row.mode!=='keyword'||!['keyword','design'].includes(row.category))throw Error('仅关键词或素材模板可加入资源工作台');
 const plan={};for(const site of sites){if(site.disabled||!selected.has(site.id)||existing[site.id]||safe(site.url)?.origin!==row.origin)continue;hub.searchUrl(site,row.template,'景观 / 设计');plan[site.id]=row.template;}return plan;
}
const api={snapshot,current,forOrigin,probe,templatePlan};if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouEngineRuleSeeds=api;
})(globalThis);
