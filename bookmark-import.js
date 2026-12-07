/* JingSou local bookmark HTML importer. No remote requests, no script execution. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouBookmarks=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MAX_BYTES=64*1024*1024, MAX_NODES=50000;
const QUERY_KEYS=["q","query","keyword","keywords","wd","word","search","term","search_query","searchterm"];
function hasDotPathSegment(path){for(const part of String(path||'').split('/')){let decoded;try{decoded=decodeURIComponent(part);}catch{return true;}if(decoded==='.'||decoded==='..')return true;}return false;}
// Reject recognizable credentials without treating ordinary 'author' filters
// as authentication. This is not a guarantee of absence of secrets in values.
function sensitiveSearchParam(k){return /(?:password|passwd|token|secret|session|csrf|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)|^(?:sig|auth|authorization|auth[_-].*)$/i.test(k);}
function inferTemplate(raw){
  let u;try{u=new URL(String(raw||"").trim());}catch{return "";}
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash)return "";
  if(/\{query\}|%7Bquery%7D|%s(?![a-zA-Z])|\{searchTerms\}|%7BsearchTerms%7D/i.test(u.href)){try{return normalizeSearchTemplate(u.href);}catch{return "";}}
  const marker='__JINGSOU_QUERY__';
  const keys=[...u.searchParams.keys()].filter(k=>QUERY_KEYS.includes(k.toLowerCase()));
  // Ambiguous search parameters and pre-existing markers are not evidence of
  // a unique keyword contract; retain the URL as a resource, not a template.
  if(keys.length!==1||u.href.includes(marker)||[...u.searchParams].some(([k,v])=>k.includes(marker)||v.includes(marker)))return "";
  u.searchParams.set(keys[0],marker);
  try{return normalizeSearchTemplate(u.href.replace(marker,'{query}'));}catch{return "";}
}
// Data-only interoperability. No remote fetch, form submission or script execution.
function normalizeSearchTemplate(raw){
 if(typeof raw!=='string'||raw.length>2000||/[\u0000-\u0020\u007f]/.test(raw.trim()))throw Error('搜索模板无效');
 const t=raw.trim().replace(/%7B(query|searchTerms)%7D/gi,(_,k)=>k.toLowerCase()==='query'?'{query}':'{searchTerms}').replace(/%s(?![a-zA-Z])|\{searchTerms\}/g,'{query}');
 const marker='JINGSOU_IMPORT_QUERY';if(t.includes(marker)||t.split('{query}').length!==2||/[{}]|%7[BD]/i.test(t.replace('{query}','')))throw Error('仅支持一个关键词占位符');
 const u=new URL(t.replace('{query}',marker));
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.includes(marker.toLowerCase())||u.hash||!(u.pathname.includes(marker)||[...u.searchParams.values()].some(v=>v.includes(marker))))throw Error('仅支持 HTTPS 路径或查询值中的关键词占位符');
 const keys=new Set();let occurrences=decodeURIComponent(u.pathname).split(marker).length-1;
 for(const [k,v] of u.searchParams){if(keys.has(k)||k.toLowerCase().includes(marker.toLowerCase())||sensitiveSearchParam(k))throw Error('重复、保留或疑似凭据参数，拒绝导入');keys.add(k);occurrences+=v.split(marker).length-1;}
 if(occurrences!==1||u.href.split(marker).length!==2)throw Error('关键词占位符身份不唯一');
 return u.href.replace(marker,'{query}');
}
function browserTree(raw){
 let count=0;const ids=new Set();
 function walk(nodes,depth){if(!Array.isArray(nodes)||depth>32)throw Error('浏览器书签结构或深度无效');const out=[];for(const n of nodes){if(!n||typeof n!=='object'||++count>MAX_NODES||typeof n.id!=='string'||!n.id||n.id.length>128||/[\x00-\x1f\x7f]/.test(n.id)||ids.has(n.id))throw Error('浏览器书签节点或容量无效');ids.add(n.id);const title=String(n.title||'').slice(0,512);if(Array.isArray(n.children)){const children=walk(n.children,depth+1);out.push({title,children});}else{let u;try{u=new URL(n.url);}catch{continue;}if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=8192)out.push({title:title||u.hostname,url:u.href,browserId:n.id});}}return out;}
 return walk(raw,0);
}
function googleSiteTemplate(scope){
 const value=String(scope||'').trim();if(!value||value.length>512||/[?#\s]/.test(value))return '';
 let u;try{u=new URL('https://'+value);}catch{return '';}
 const host=u.hostname.toLowerCase(),rawAuthority=value.split('/')[0];
 if(u.username||u.password||u.port||u.search||u.hash||rawAuthority.toLowerCase()!==host||u.host.toLowerCase()!==host||! /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(host)||/\.(?:local|localhost|internal|test|invalid|example|onion)$/i.test(host)||hasDotPathSegment(value.slice(rawAuthority.length)))return '';
 return 'https://www.google.com/search?tbm=isch&q='+encodeURIComponent('site:'+value+' ')+'{query}';
}
function scopedGoogleCandidates(raw,{limit=16}={}){
 let u;try{u=new URL(raw);}catch{return [];}
 const host=u.hostname.toLowerCase();
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||! /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(host)||/\.(?:local|localhost|internal|test|invalid|example|onion)$/i.test(host))return [];
 if(!Number.isInteger(limit)||limit<1||limit>64)throw Error('Google 定向候选数量限制无效');
 const scopes=[],seen=new Set(),add=scope=>{if(scope&&!seen.has(scope)&&scopes.length<limit){seen.add(scope);scopes.push(scope);}};
 // Offer the exact hostname and its directory prefixes only. Without a verified
 // Public Suffix List, guessing parent domains can cross registrant boundaries.
 let path=u.pathname;try{path=decodeURI(path);}catch{}
 const segments=path.split('/').filter(Boolean),directories=path.endsWith('/')?segments:segments.slice(0,-1);
 for(let i=directories.length;i>0;i--)add(host+'/'+directories.slice(0,i).join('/')+'/');
 add(host);
 return scopes.map(scope=>({scope,template:googleSiteTemplate(scope)})).filter(x=>x.template);
}
function scopedGoogleTemplate(raw){return scopedGoogleCandidates(raw)[0]?.template||'';}
// Search-the-current-site inspired workflow: turn explicitly selected/open tabs
// into opt-in Google site: candidates. Keep the host and observed directory
// scopes only; do not infer registrable parents without a Public Suffix List.
function collectGoogleSiteScopes(tabs,{maxTabs=30,maxCandidates=500}={}){
 if(!Number.isInteger(maxTabs)||maxTabs<1||maxTabs>100||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>5000)throw Error('当前网站候选数量限制无效');
 const entries=[],seen=new Set();let processedTabs=0,skipped=0,truncated=false;
 for(const tab of Array.isArray(tabs)?tabs:[]){
  if(processedTabs>=maxTabs){truncated=true;break;}
  processedTabs++;
  if(tab?.pendingUrl||tab?.status&&tab.status!=='complete'){skipped++;continue;}
  const raw=String(tab?.url||'');let u;try{u=new URL(raw);}catch{skipped++;continue;}
  if(!['https:'].includes(u.protocol)||u.username||u.password||u.port||! /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(u.hostname)||/\.(?:local|localhost|internal|test|invalid|example|onion)$/i.test(u.hostname)){skipped++;continue;}
  const sourceUrl=u.origin+u.pathname;
  const title=String(tab?.title||u.hostname).replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,100)||u.hostname;
  for(const candidate of scopedGoogleCandidates(u.href,{limit:16})){
   if(!candidate.template||seen.has(candidate.template))continue;
   seen.add(candidate.template);
   entries.push({name:'Google 定向 · '+candidate.scope,url:sourceUrl,template:candidate.template,groupPath:'当前网页 / '+title,selected:false,source:'google-site-fallback',originSource:'current-tabs',scope:candidate.scope});
   if(entries.length>=maxCandidates){truncated=true;break;}
  }
  if(truncated)break;
 }
 return {entries,skipped,processedTabs,truncated,note:'仅使用明确读取的 HTTPS 标签页 URL；每个网站只生成当前主机及实际 URL 目录范围，不推断父域名。候选默认不勾选，依赖 Google 索引，不代表站点原生搜索。'};
}
function parsePseAbout(raw){
 let value=String(raw||'').trim();if(!value||value.length>2048||/[?#\s]/.test(value))return null;
 let includeSubdomains=false;value=value.replace(/^(https?:\/\/)?\*\./i,(all,scheme)=>{includeSubdomains=true;return scheme||'';});
 const wildcardPath=value.endsWith('/*');if(value.includes('*')&&!wildcardPath)return null;if(wildcardPath)value=value.slice(0,-1);
 if(!/^https?:\/\//i.test(value))value='https://'+value;
 let u;try{u=new URL(value);}catch{return null;}
 const host=u.hostname.toLowerCase(),rawAuthority=value.replace(/^https?:\/\//i,'').split('/')[0];if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||u.search||u.hash||rawAuthority.toLowerCase()!==host||u.host.toLowerCase()!==host||! /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(host)||/\.(?:local|localhost|internal|test|invalid|example|onion)$/i.test(host)||hasDotPathSegment(value.replace(/^https?:\/\//i,'').slice(rawAuthority.length)))return null;
 u.protocol='https:';const scope=host+(u.pathname==='/'?'':u.pathname);
 if(!googleSiteTemplate(scope))return null;
 return {url:u.href,scope,includeSubdomains,scopeApproximate:includeSubdomains,name:host+(u.pathname==='/'?'':u.pathname)};
}
function googlePseEntries(files,Parser=globalThis.DOMParser){
 if(!Array.isArray(files)||!files.length||files.length>8||typeof Parser!=='function')throw Error('请选择 Google PSE 的 annotations.xml，可同时选择 context.xml');
 let total=0;const annotations=[],contexts=[];
 for(const file of files){const text=String(file?.text??'');total+=text.length;if(!text||total>MAX_BYTES||/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text))throw Error('Google PSE XML 文件为空、超过64 MiB或包含禁止的 DTD/ENTITY');
  const doc=new Parser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Google PSE XML 格式无效：'+String(file.name||'未命名文件'));
  const root=doc.documentElement?.localName;if(root==='Annotations')annotations.push(doc);else if(root==='CustomSearchEngine'||root==='Context')contexts.push(doc);
 }
 if(!annotations.length)throw Error('未找到 Annotations 根节点；请至少选择 annotations.xml');
 const modes=new Map();for(const doc of contexts){for(const bg of Array.from(doc.getElementsByTagName('BackgroundLabels'))){for(const label of Array.from(bg.getElementsByTagName('Label'))){const name=String(label.getAttribute('name')||'').trim(),mode=String(label.getAttribute('mode')||'').toUpperCase();if(!name)throw Error('Google PSE 标签名称缺失');if(modes.has(name)&&modes.get(name)!==mode)throw Error('Google PSE 标签模式冲突：'+name);modes.set(name,mode);}}}
 if(!contexts.length){modes.set('_include_','FILTER');modes.set('_exclude_','ELIMINATE');}
 const out=[],seen=new Set();let skipped=0,boosted=0,demoted=0,excluded=0,unresolved=0,totalAnnotations=0;
 for(const doc of annotations){const root=doc.documentElement;for(const annotation of Array.from(root.children).filter(x=>x.localName==='Annotation')){if(++totalAnnotations>MAX_NODES)throw Error('Google PSE 注释超过50000条安全上限');
  const labels=Array.from(annotation.children).filter(x=>x.localName==='Label').map(x=>String(x.getAttribute('name')||'').trim());
  if(!labels.length||labels.some(name=>!['FILTER','BOOST','DEMOTE','ELIMINATE'].includes(modes.get(name))))unresolved++;
  const eliminate=labels.some(name=>modes.get(name)==='ELIMINATE');const filters=labels.filter(name=>modes.get(name)==='FILTER');const boosts=labels.filter(name=>modes.get(name)==='BOOST');const demotes=labels.filter(name=>modes.get(name)==='DEMOTE');
  if(eliminate){excluded++;continue;}if(!filters.length){if(boosts.length)boosted++;else if(demotes.length)demoted++;else skipped++;continue;}
  const scoreRaw=annotation.getAttribute('score');const score=scoreRaw===null?1:Number(scoreRaw);if(!Number.isFinite(score)||score<-1||score>1||score<=0){skipped++;continue;}
  const site=parsePseAbout(annotation.getAttribute('about'));if(!site){skipped++;continue;}
  const key=JSON.stringify([site.scope,filters.slice().sort(),score]);if(seen.has(key))continue;seen.add(key);
  out.push({name:'Google PSE · '+site.name,url:site.url,template:'',groupPath:'Google PSE / '+filters.join(' + '),selected:false,source:'google-pse-filter',scope:site.scope,scopeApproximate:site.scopeApproximate,includeSubdomains:site.includeSubdomains,pseLabels:labels.filter(Boolean),pseScore:score,pseMode:'FILTER'});
 }}
 // An exclusion in a separate annotation can overlap an inclusion. A plain
 // site: query cannot reproduce PSE's exclusions. Keep preview only, fail closed.
 if(excluded||unresolved)for(const e of out)e.scopeBlocked=true;
 return {entries:out,skipped:skipped+boosted+demoted+excluded,boosted,demoted,excluded,unresolved,note:unresolved?'存在未解析标签或模式：仅预览 FILTER，禁止转换为普通 site: 搜索。':excluded?'存在 ELIMINATE 排除规则：仅预览 FILTER，禁止转换为普通 site: 搜索，避免扩大范围。':'仅转换 FILTER 正向范围候选；不是 PSE 排名或索引的等价复制。'};
}
// OpenSearch is declarative metadata, never executable code. Import local XML only.
// A conservative GET subset: exactly one query token, UTF-8, HTML results.
// POST and unimplemented extensions are reported, never rewritten into GET.
function openSearchEntries(text,Parser=globalThis.DOMParser){
 if(typeof text!=='string'||!text||text.length>1024*1024||typeof Parser!=='function'||/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text))throw Error('OpenSearch XML 无效或超限');
 const doc=new Parser().parseFromString(text,'application/xml'),root=doc.documentElement;
 const ns='http://a9.com/-/spec/opensearch/1.1/';
 if(doc.getElementsByTagName('parsererror').length||root?.localName!=='OpenSearchDescription'||root.namespaceURI!==ns)throw Error('需要 OpenSearch 1.1 描述文件');
 const children=Array.from(root.children);if(children.length>128)throw Error('OpenSearch 描述节点超限');
 const value=name=>children.find(n=>n.namespaceURI===ns&&n.localName===name)?.textContent.trim()||'';
 const encoding=value('InputEncoding');if(encoding&&!/^utf-?8$/i.test(encoding))throw Error('仅支持 UTF-8 OpenSearch');
 const out=[],seen=new Set();let skipped=0,post=0;
 for(const el of children.filter(n=>n.localName==='Url'&&n.namespaceURI===ns)){
  if(Array.from(el.attributes).some(a=>a.localName==='method'&&a.namespaceURI)){skipped++;continue;}
  const method=String(el.getAttribute('method')||'GET').toUpperCase();
  if(method==='POST'){post++;skipped++;continue;}
  if(method!=='GET'||el.getAttribute('type')!=='text/html'||(el.getAttribute('rel')||'results')!=='results'){skipped++;continue;}
  try{
   const raw=el.getAttribute('template');if(!raw||raw.includes('JINGSOU_OS_TOKEN'))throw Error('template');
   const paramNodes=Array.from(el.children);if(paramNodes.length>32)throw Error('params');
   let input=raw.replace(/\{searchTerms\??\}/g,'JINGSOU_OS_TOKEN');
   // No unknown optional parameters, no dynamic provider-specific substitutions.
   if(/[{}]|%7[BD]/i.test(input))throw Error('unsupported placeholder');
   const u=new URL(input);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw Error('unsafe URL');
   const keys=new Set();for(const [k] of u.searchParams){if(keys.has(k))throw Error('duplicate query key');keys.add(k);}
   for(const p of paramNodes){if(p.localName!=='Param'||!['http://a9.com/-/spec/opensearch/extensions/parameters/1.0/','http://www.mozilla.org/2006/browser/search/'].includes(p.namespaceURI)||p.children.length||Array.from(p.attributes).some(a=>!['name','value'].includes(a.name)&&a.namespaceURI!=='http://www.w3.org/2000/xmlns/'))throw Error('unsupported extension');
    const name=p.getAttribute('name'),rawValue=p.getAttribute('value');if(!name||!/^[-A-Za-z0-9_.]{1,64}$/.test(name)||rawValue===null||rawValue.length>512||keys.has(name)||rawValue.includes('JINGSOU_OS_TOKEN')||/[\x00-\x1f\x7f]/.test(rawValue))throw Error('param');
    const v=rawValue.replace(/\{searchTerms\??\}/g,'JINGSOU_OS_TOKEN');if(/[{}]/.test(v))throw Error('unknown param');keys.add(name);u.searchParams.append(name,v);
   }
   if(u.href.split('JINGSOU_OS_TOKEN').length!==2)throw Error('one query token required');
   const template=normalizeSearchTemplate(u.href.replace('JINGSOU_OS_TOKEN','{query}'));if(seen.has(template))continue;seen.add(template);
   out.push({name:(value('ShortName')||u.hostname).slice(0,120),url:u.origin,template,groupPath:'OpenSearch',selected:false,source:'opensearch-get'});
  }catch{skipped++;}
 }
 return {entries:out,skipped,post,note:'仅导入 UTF-8 HTML GET 搜索候选；POST、未知参数和非 HTML 结果未执行。'};
}
// Explicit, one-shot preview handoff. No query terms, document IDs, page
// contents or permissions are persisted in this envelope.
const FORM_HANDOFF_KEY='jingsouLearnedFormPreviewV1',FORM_HANDOFF_TTL=5*60*1000;
function formEntry(template,origin){
 const normalized=normalizeSearchTemplate(template),u=new URL(normalized);
 const entries=[...u.searchParams];if(u.origin!==origin||entries.length<1||entries.length>5||new Set(entries.map(x=>x[0])).size!==entries.length||entries.filter(x=>x[1]==='{query}').length!==1||entries.some(([k,v])=>v!=='{query}'&&(!/^(?:type|category|sort|language|lang|mode|filter)$/i.test(k)||! /^[a-zA-Z0-9_-]{1,40}$/.test(v))))throw Error('学习表单候选不符合单关键词及公开固定选项的同源 GET 契约');
 return {name:u.hostname+' · 搜索表单',url:u.origin,template:normalized,groupPath:'网页学习器',source:'learned-form-get',selected:false};
}
function formHandoff(data,token,now=Date.now()){
 if(!data||Object.keys(data).sort().join(',')!=='at,origin,template,token'||typeof token!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(token)||data.token!==token||!Number.isSafeInteger(data.at)||data.at>now||now-data.at>FORM_HANDOFF_TTL)throw Error('搜索表单交接无效或过期');
 return formEntry(data.template,data.origin);
}
// ContextSearch's explicit parameter arrays are a data contract, not code.
// Merge only unique names. A POST body is preview-only; it is never dispatched.
function contextRequest(e){
 const method=String(e.method||'GET').toUpperCase(),params=e.params??[];
 if(!['GET','POST'].includes(method)||!Array.isArray(params)||params.length>32||typeof e.template!=='string'||e.template.length>2000)throw Error('不支持的搜索请求');
 const marker='JINGSOU_CS_PARAM';const substitute=v=>{if(typeof v!=='string'||v.length>2000||v.includes(marker)||/[\x00-\x1f\x7f]/.test(v))throw Error('参数无效');const text=v.replace(/%7B(query|searchTerms)%7D/gi,'{query}').replace(/%s(?![a-zA-Z])|\{searchTerms\}|\{query\}/g,marker);if(/[{}]|%7[BD]/i.test(text))throw Error('未知占位符');return text;};
 const u=new URL(substitute(e.template));if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw Error('请求地址无效');
 const keys=new Set(),secret=sensitiveSearchParam;
 for(const [k] of u.searchParams){if(keys.has(k)||secret(k))throw Error('重复或敏感参数');keys.add(k);}
 const body=[];for(const p of params){if(!p||typeof p.name!=='string'||!/^[-A-Za-z0-9_.]{1,64}$/.test(p.name)||keys.has(p.name)||secret(p.name)||typeof p.value!=='string'||p.value.length>512)throw Error('参数重复或无效');keys.add(p.name);const v=substitute(p.value);if(method==='GET')u.searchParams.append(p.name,v);else body.push({name:p.name,value:v});}
 if(method==='GET')return {method,template:normalizeSearchTemplate(u.href.replace(marker,'{query}'))};
 if(u.search||u.href.toLowerCase().includes(marker.toLowerCase())||!body.length||body.filter(p=>p.value===marker).length!==1||body.some(p=>p.value!==marker&&p.value.includes(marker)))throw Error('POST 必须有唯一正文关键词参数');
 // Never expose arbitrary static values from imported POST bodies in the UI.
 return {method,url:u.href,parameterNames:body.map(p=>p.name)};
}
function executableSearchTemplate(entry){
 const method=String(entry?.method||'GET').toUpperCase();
 if(!entry||typeof entry!=='object'||Boolean(entry.scopeBlocked)||method!=='GET'||['contextsearch-post-preview','google-pse-filter','google-pse-boost','google-pse-demote','google-pse-eliminate'].includes(entry.source))throw Error('POST、非 GET 或受限候选仅供预览，禁止保存为 GET 搜索入口');
 const template=normalizeSearchTemplate(entry.template);
 if(entry.source==='google-site-fallback'&&googleSiteTemplate(entry.scope)!==template)throw Error('Google 定向范围与模板不一致');
 if(entry.source==='learned-form-get')formEntry(template,new URL(template).origin);
 return template;
}
function contextSearchEntries(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('不支持的 ContextSearch JSON');
 const engines=raw.searchEngines??[],root=raw.nodeTree,exported=raw.exportedNodes;if(!Array.isArray(engines)||engines.length>MAX_NODES||(!root&&!Array.isArray(exported)&&!engines.length))throw Error('不支持的 ContextSearch JSON 结构');
 const byId=new Map(),out=[],seen=new Set();let count=0,skipped=0;
 for(const e of engines){if(!e||typeof e.id!=='string'||byId.has(e.id))throw Error('引擎身份重复或无效');byId.set(e.id,e);}
 function add(e,path){try{if(!e||e.hidden===true||(e.queryCharset&&!/^utf-?8$/i.test(String(e.queryCharset))))throw Error('仅接受 UTF-8 搜索契约');const request=contextRequest(e),template=request.template||'',key=JSON.stringify([path,request]);if(seen.has(key))return;seen.add(key);const url=template?new URL(template.replace('{query}','')).origin:request.url;const entry={name:String(e.title||e.name||new URL(url).hostname).slice(0,512),url,template,groupPath:path.join(' / ').slice(0,300),selected:false,source:request.method==='GET'?'contextsearch-get':'contextsearch-post-preview'};if(request.method==='POST'){entry.scopeBlocked=true;entry.parameterNames=request.parameterNames;}out.push(entry);}catch{skipped++;}}
 function walk(n,path,depth){if(!n||typeof n!=='object'||++count>MAX_NODES||depth>32)throw Error('ContextSearch 树结构或容量无效');if(n.hidden===true){skipped++;return;}if(n.type==='folder'){if(!Array.isArray(n.children))throw Error('ContextSearch 文件夹无效');const next=n.title?[...path,String(n.title).slice(0,512)]:path;for(const child of n.children)walk(child,next,depth+1);}else if(['searchEngine','siteSearch','siteSearchFolder'].includes(n.type)){if(n.hidden===true){skipped++;return;}const e=n.searchEngine||byId.get(n.id)||n;add(e,path);}else skipped++;}
 if(root)walk(root,[],0);else if(Array.isArray(exported))for(const n of exported)walk(n,[],0);else for(const e of engines)add(e,[]);
 return {entries:out,skipped,note:out.some(e=>e.source==='contextsearch-post-preview')?'POST 正文契约仅预览参数名，不允许保存或自动提交。':''};
}
function treeFromRoot(root,{limit=MAX_NODES,depthLimit=32}={}){
  const tag=n=>String(n?.tagName||'').toUpperCase();
  const nodes=n=>Array.from(n?.children||[]);
  const excluded=new Set(['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','EMBED','NOSCRIPT','SVG','MATH']);
  const output=[];let count=0;
  const add=(list,item)=>{if(++count>limit)throw Error('书签节点（含文件夹）超过 '+limit+'；请减少导入内容，累计资源库也受此容量限制');list.push(item);return item;};
  function walk(parent,list,depth){
    if(depth>depthLimit)throw Error('书签文件夹嵌套过深');
    let pending=null;
    for(const n of nodes(parent)){
      const t=tag(n);if(excluded.has(t))continue;
      if(t==='DT'){
        const kids=nodes(n),h=kids.find(x=>tag(x)==='H3'),a=kids.find(x=>tag(x)==='A'),d=kids.filter(x=>tag(x)==='DL');
        pending=null;
        if(h){pending=add(list,{title:String(h.textContent||'').trim().slice(0,512),children:[]});for(const dl of d)walk(dl,pending.children,depth+1);if(d.length)pending=null;}
        else if(a){walk({children:[a]},list,depth+1);for(const dl of d)walk(dl,list,depth+1);}
        else walk(n,list,depth+1);
      }else if(t==='DL'||t==='UL'||t==='OL'){
        walk(n,pending?pending.children:list,depth+1);pending=null;
      }else if(t==='A'){
        const raw=n.getAttribute('href')||'';let u;try{u=new URL(raw);}catch{continue;}
        if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192)continue;
        add(list,{title:(String(n.textContent||'').trim()||u.hostname).slice(0,512),url:u.href});pending=null;
      }else if(t==='P'&&pending){if(nodes(n).length){walk(n,pending.children,depth+1);pending=null;}}
      else if(t==='DD'){const lists=nodes(n).filter(x=>['DL','UL','OL'].includes(tag(x)));for(const dl of lists)walk(dl,pending?pending.children:list,depth+1);if(lists.length)pending=null;}
      else if(nodes(n).length){walk(n,list,depth+1);pending=null;}
    }
  }
  walk(root,output,0);
  if(!count||!flattenTree(output).length)throw Error('HTML 中没有可导入的 HTTP(S) 书签链接');
  return output;
}
function flattenTree(tree){const out=[];function visit(items,path){for(const n of items){if(n.children)visit(n.children,[...path,n.title].filter(Boolean));else out.push({name:n.title,url:n.url,groupPath:path.join(' / ').slice(0,300),template:inferTemplate(n.url)});}}visit(tree,[]);return out;}
function readTree(html,doc=globalThis.document,Parser=globalThis.DOMParser,options={}){
 if(typeof html!=='string'||html.length>MAX_BYTES)throw Error('书签 HTML 不能超过 64 MiB');
 if(doc?.createElement){const inert=doc.createElement('template');inert.innerHTML=html;return treeFromRoot(inert.content,options);}
 if(typeof Parser==='function'){const parsed=new Parser().parseFromString(html,'text/html');return treeFromRoot(parsed.body||parsed,options);}
 throw Error('当前环境不支持 HTML 书签解析');
}
async function readFile(file){
 if(!file||!Number.isSafeInteger(file.size)||file.size<0||file.size>MAX_BYTES)throw Error('书签 HTML 不能超过 64 MiB');
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length>MAX_BYTES)throw Error('书签 HTML 不能超过 64 MiB');
 const decode=encoding=>new TextDecoder(encoding,{fatal:true}).decode(bytes);
 const fail=()=>{throw Error('书签字符编码无法识别，请另存为 UTF-8 HTML 后重试');};
 const bom=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':bytes[0]===239&&bytes[1]===187&&bytes[2]===191?'utf-8':'';
 if(bom){try{return decode(bom);}catch{return fail();}}
 // Detect BOM-less UTF-16 only with a strong alternating ASCII/NUL signature.
 const sample=bytes.subarray(0,Math.min(512,bytes.length));let even=0,odd=0;for(let i=0;i<sample.length;i++)if(sample[i]===0)i%2?odd++:even++;
 if(sample.length>=16&&Math.max(even,odd)>sample.length/4&&Math.min(even,odd)<sample.length/32){try{const value=decode(odd>even?'utf-16le':'utf-16be');if(/<(?:!doctype|html|meta|title|h1|dl|a\b)/i.test(value))return value;}catch{}return fail();}
 const prefix=new TextDecoder('windows-1252').decode(bytes.subarray(0,4096));
 const hint=/<meta\b[^>]*charset\s*=\s*["']?([a-z0-9_-]+)/i.exec(prefix)?.[1]?.toLowerCase();
 const legacy=['gbk','gb2312','gb18030','big5','shift_jis','windows-1252','iso-8859-1'];
 if(hint&&legacy.includes(hint)){try{return decode(hint);}catch{return fail();}}
 try{return decode('utf-8');}catch{}
 // Only try an undeclared Chinese legacy encoding for recognizable bookmark HTML.
 // Do not guess the encoding of arbitrary binary input or override explicit UTF-8.
 if(!hint&&/<(?:!doctype\s+netscape-bookmark-file-1|html\b|dl\b|a\s+[^>]*href\s*=)/i.test(prefix)){
  try{const value=decode('gb18030');if(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)&&/<a\s+[^>]*href\s*=/i.test(value))return value;}catch{}
 }
 return fail();
}
function parse(html,Parser=globalThis.DOMParser){return flattenTree(readTree(html,globalThis.document,Parser,{limit:MAX_NODES,depthLimit:32}));}
return {MAX_BYTES,MAX_NODES,inferTemplate,parse,readTree,treeFromRoot,flattenTree,readFile,normalizeSearchTemplate,browserTree,googleSiteTemplate,scopedGoogleTemplate,scopedGoogleCandidates,collectGoogleSiteScopes,contextSearchEntries,executableSearchTemplate,googlePseEntries,openSearchEntries,FORM_HANDOFF_KEY,FORM_HANDOFF_TTL,formEntry,formHandoff,contextRequest};
});
