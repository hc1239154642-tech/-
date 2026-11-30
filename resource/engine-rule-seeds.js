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
   result:result?{parser:result.parser,itemSelector:result.itemSelector,...(result.continuation?{continuation:result.continuation}:{}),...(result.parserReference?{parserReference:result.parserReference,parserReferenceType:result.parserReferenceType||"reference"}:{}),...(result.continuationEvidence?{continuationEvidence:result.continuationEvidence}:{}),...(result.continuationNote?{continuationNote:result.continuationNote}:{})}:null,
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
function probe(expected,itemSelector,selectors,plan=null){
 if(location.href!==expected)throw Error('目标页面变化');
 if(itemSelector!==null&&(typeof itemSelector!=='string'||!itemSelector||itemSelector.length>512)||!Array.isArray(selectors)||selectors.length>20||selectors.some(s=>typeof s!=='string'||!s||s.length>512))throw Error('样本选择器无效');
 const enabled=el=>!el.matches(':disabled')&&!el.closest('[inert],[aria-disabled=true],[aria-hidden=true]');
 const itemCount=itemSelector?document.querySelectorAll(itemSelector).length:null;
 const base={itemCount,upload:selectors.map(selector=>{const matches=document.querySelectorAll(selector);return {selector,count:matches.length,available:Array.prototype.slice.call(matches,0,200).filter(el=>el.localName==='input'&&el.type==='file'&&enabled(el)).length};}),liveVerified:false};
 if(!plan)return base;
 if(typeof plan.id!=='string'||plan.result!==itemSelector||JSON.stringify(plan.upload)!==JSON.stringify(selectors)||![plan.entry,plan.popup].every(s=>s===null||typeof s==='string'&&s.length<=2048)||typeof plan.semantic!=='boolean'||typeof plan.blocked!=='boolean')throw Error('来源观察计划无效');
 // Actual source metadata only; limit inspection to top document, never click,
 // upload, submit, fetch, scroll or return raw DOM text. These are counts, not approval.
 const patterns=plan.patterns||[];if(!Array.isArray(patterns)||patterns.length>16||patterns.some(r=>typeof r.source!=='string'||r.source.length>1024||r.flags!=='i')||plan.negative&&(typeof plan.negative.source!=='string'||plan.negative.source.length>1024||plan.negative.flags!=='i'))throw Error('语义词库无效');
 const positive=patterns.map(r=>new RegExp(r.source,r.flags)),deny=plan.negative?new RegExp(plan.negative.source,plan.negative.flags):null;
 const attrs=n=>n?['id','name','class','aria-label','title','data-testid','data-test-id','placeholder','accept'].map(k=>String(n.getAttribute(k)||'').slice(0,120)).join(' '):'';
 const visible=n=>{if(!n?.isConnected||n.closest('[hidden],[inert],[aria-hidden=true]'))return false;const r=n.getBoundingClientRect();if(r.width<=0||r.height<=0)return false;for(let e=n;e;e=e.parentElement){const s=getComputedStyle(e);if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0)return false;}return true;};
 const negative=n=>{const text=[attrs(n),n.matches('button,[role=button],label')?String(n.textContent||'').slice(0,120):'',attrs(n.parentElement),attrs(n.closest('form')),attrs(n.closest('dialog,[role=dialog]')),...Array.from(n.labels||[]).slice(0,4).map(l=>String(l.textContent||'').slice(0,120))].join(' ').normalize('NFKC');return !!deny?.test(text)||/avatar|profile|account|create.?pin|selfie|captcha|login|头像|个人资料|发布作品|登录|验证码|video|audio|microphone|摄像头/i.test(text);};
 const entryNodes=plan.entry?document.querySelectorAll(plan.entry):[],popupNodes=plan.popup?document.querySelectorAll(plan.popup):[];
 const entry={matched:entryNodes.length,visible:Array.prototype.slice.call(entryNodes,0,200).filter(n=>visible(n)&&enabled(n)&&!negative(n)).length};
 const popup={matched:popupNodes.length,visible:Array.prototype.slice.call(popupNodes,0,200).filter(visible).length};
 const dialogs=document.querySelectorAll('dialog,[role=dialog],[aria-modal=true]');
 const files=document.querySelectorAll('input[type=file]');let blocked=0,ambiguous=0,explicit=0,semantic=0;
 const refused=n=>plan.blocked||n.localName!=='input'||n.type!=='file'||!enabled(n)||n.hasAttribute('capture')||!!n.files?.length||negative(n)||/video|audio|pdf/i.test(n.accept);
 for(const n of Array.prototype.slice.call(files,0,200)){
  if(refused(n)){blocked++;continue;}
  if(selectors.some(s=>n.matches(s))){explicit++;continue;}
  const evidence=[attrs(n),attrs(n.parentElement),...Array.from(n.labels||[]).slice(0,4).map(l=>String(l.textContent||'').slice(0,120))].join(' ');
  if(plan.semantic&&(/以图搜图|按图搜索|上传图片|识图|visual search/i.test(evidence)||positive.some(r=>r.test(evidence)))&&/image\/|\.(?:png|jpe?g|webp)/i.test(n.accept))semantic++;else ambiguous++;
 }
 let semanticControls=0;const controls=document.querySelectorAll('button,[role=button],label[for],input[type=search]');if(plan.semantic&&!plan.blocked)for(const n of Array.prototype.slice.call(controls,0,300)){
  const evidence=(attrs(n)+' '+String(n.textContent||'').slice(0,120)).normalize('NFKC');
  if(visible(n)&&enabled(n)&&!negative(n)&&(/以图搜图|按图搜索|上传图片|识图|visual search/i.test(evidence)||positive.some(r=>r.test(evidence))))semanticControls++;
 }
 if(location.href!==expected)throw Error('目标页面变化');
 const selectorChecks=selectors.map(selector=>{const matches=document.querySelectorAll(selector),eligible=Array.prototype.slice.call(matches,0,200).filter(n=>!refused(n)).length;return {selector,matched:matches.length,eligible,unique:matches.length===1&&eligible===1};});
 return {...base,observation:{engineId:plan.id,entry,popup,selectorChecks,visibleDialogs:Array.prototype.slice.call(dialogs,0,200).filter(visible).length,semanticControls,files:{total:files.length,explicit,semantic,blocked,ambiguous},truncated:files.length>200||controls.length>300||entryNodes.length>200||popupNodes.length>200||dialogs.length>200,scope:'top-document',executionAllowed:false},liveVerified:false};
}
function templatePlan(rows,engineId,sites,selected,existing,hub){
 const row=rows.find(r=>r.id===engineId);if(!row||row.mode!=='keyword'||!['keyword','design'].includes(row.category))throw Error('仅关键词或素材模板可加入资源工作台');
 const plan={};for(const site of sites){if(site.disabled||!selected.has(site.id)||existing[site.id]||safe(site.url)?.origin!==row.origin)continue;hub.searchUrl(site,row.template,'景观 / 设计');plan[site.id]=row.template;}return plan;
}
const api={snapshot,current,forOrigin,probe,templatePlan};if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouEngineRuleSeeds=api;
})(globalThis);
