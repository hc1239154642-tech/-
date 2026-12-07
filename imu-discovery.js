/* Image Max URL domain leads, curated from the user-provided 2026.11.0 source.
 * Source sha256 b520b9e4304c6f126419800233cf47dcd1e23e565bd01f23bc80d0ab104ebf2c.
 * Site origins below are candidate mappings, not upstream search URLs or verified endpoints.
 * No discovery requests, upload, automatic search or executable rules. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouIMUDiscovery=api;})(globalThis,function(){'use strict';
const SOURCE='imu-domain-r5',KEYS=new Set(['q','query','keyword','keywords','wd','word','search','term','search_query','searchterm']);
const PAGE_KEYS=new Set(['page','start','first','offset','pn','pageno','pageindex','pagenumber','pg']);
function params(u){const pairs=[...u.searchParams],queries=pairs.filter(([k])=>KEYS.has(k.toLowerCase())),fixed=pairs.filter(([k])=>!KEYS.has(k.toLowerCase()));if(queries.length!==1||fixed.length>1||fixed.some(([k,v])=>!PAGE_KEYS.has(k.toLowerCase())||!['0','1'].includes(v)))return null;return queries[0];}
const raw=[
 ['behance','Behance','https://www.behance.net/','behance.net',29184,'design'],
 ['artstation','ArtStation','https://www.artstation.com/','artstation.com',34431,'design'],
 ['500px','500px','https://500px.com/','500px.com',44804,'stock'],
 ['duitang','堆糖','https://www.duitang.com/','duitang.com',25357,'design'],
 ['dribbble','Dribbble','https://dribbble.com/','cdn.dribbble.com',48636,'design'],
 ['pexels','Pexels','https://www.pexels.com/','images.pexels.com',23417,'stock'],
 ['pixabay','Pixabay','https://pixabay.com/','cdn.pixabay.com',35393,'stock'],
 ['archdaily','ArchDaily','https://www.archdaily.com/','images.adsttc.com',64402,'design'],
 ['vecteezy','Vecteezy','https://www.vecteezy.com/','static.vecteezy.com',28710,'stock'],
 ['rawpixel','Rawpixel','https://www.rawpixel.com/','images.rawpixel.com',65591,'stock'],
 ['openverse','Openverse','https://openverse.org/','openverse.org',68028,'stock'],
 ['wallhaven','Wallhaven','https://wallhaven.cc/','wallhaven.cc',34045,'stock'],
 ['metmuseum','The Met Collection','https://www.metmuseum.org/','images.metmuseum.org',43520,'stock'],
 ['nasa','NASA Image Library','https://images.nasa.gov/','images-assets.nasa.gov',43521,'stock'],
 ['wikimedia','Wikimedia Commons','https://commons.wikimedia.org/','upload.wikimedia.org',75799,'stock'],
 ['cartoonmovement','Cartoon Movement','https://www.cartoonmovement.com/','www.cartoonmovement.com',36199,'design'],
 ['wallpaperpulse','WallpaperPulse','https://wallpaperpulse.com/','wallpaperpulse.com',33526,'stock'],
 ['wallpapername','WallpaperName','https://wallpapername.com/','wallpapername.com',55423,'stock'],
 ['coloringhome','Coloring Home','https://coloringhome.com/','coloringhome.com',65626,'design']
];
const catalog=Object.freeze(raw.map(([slug,name,home,sourceHost,line,kind])=>Object.freeze({id:'v4-imu-'+slug,name,home,sourceHost,line,kind,region:'IMU 域名线索',mode:'observed-only',evidence:SOURCE,enabled:false,hostVerified:false,collectionVerified:false})));
const identity=raw=>{try{return new URL(raw).hostname.replace(/^www\./,'');}catch{return '';}};
function rows(existing=[],builtins=[]){const known=new Set([...existing,...builtins].flatMap(r=>[identity(r.home),identity(r.template)]).filter(Boolean));return catalog.filter(r=>!known.has(identity(r.home)));}
function exactRow(row){return catalog.find(r=>r.id===row?.id&&r.home===row.home&&r.kind===row.kind&&r.sourceHost===row.sourceHost&&r.line===row.line&&r.evidence===SOURCE);}
const PATHS=Object.freeze({'v4-imu-pexels':['/search/'],'v4-imu-pixabay':['/images/search/']});
function pathTerm(row,u){const prefixes=PATHS[row.id]||[];for(const prefix of prefixes){if(!u.pathname.startsWith(prefix))continue;const suffix=u.pathname.slice(prefix.length),m=suffix.match(/^([^/]+)(\/?)$/);if(!m)continue;let value;try{value=decodeURIComponent(m[1]);}catch{continue;}if(!/^[\p{L}\p{N} _-]{1,160}$/u.test(value)||!value.trim())continue;const pairs=[...u.searchParams];if(pairs.length>1||pairs.some(([k,v])=>!PAGE_KEYS.has(k.toLowerCase())||!['0','1'].includes(v)))continue;return {value,prefix,tail:m[2]};}return null;}
function observed(row,tab){const r=exactRow(row);if(!r||!Number.isSafeInteger(tab?.id)||tab.id<0||tab.status!=='complete'||tab.pendingUrl&&tab.pendingUrl!==tab.url||typeof tab.url!=='string'||tab.url.length>2048)return null;try{const u=new URL(tab.url);if(u.origin!==new URL(r.home).origin||u.username||u.password||u.hash||u.port||u.pathname.includes('{query}')||u.pathname.includes('__JINGSOU_TEMPLATE__'))return null;const pair=params(u),path=pair?null:pathTerm(r,u);if(!pair&&!path)return null;const value=pair?pair[1]:path.value;if(!value.trim()||value.length>512||/[\u0000-\u001f\u007f]/.test(value)||value.includes('{query}')||value.includes('__JINGSOU_TEMPLATE__'))return null;const marker='JINGSOU_R5_QUERY_8392';if(u.href.includes(marker)||value.includes(marker))return null;if(pair)u.searchParams.set(pair[0],marker);else u.pathname=path.prefix+marker+path.tail;const template=u.href.replace(marker,'{query}');if(template.split('{query}').length!==2)return null;return {template,term:value.normalize('NFKC').trim().toLowerCase(),tabId:tab.id};}catch{return null;}}
function observations(row,tabs){const grouped=new Map();for(const tab of (Array.isArray(tabs)?tabs:[]).slice(0,1000)){const o=observed(row,tab);if(!o)continue;if(!grouped.has(o.template))grouped.set(o.template,[]);grouped.get(o.template).push(o);}const out=[];for(const [template,list] of grouped){if(new Set(list.map(a=>a.tabId)).size>1&&new Set(list.map(a=>a.term)).size>1)out.push({template,observedSamples:2});}return out.sort((a,b)=>a.template.localeCompare(b.template)).slice(0,30);}
function safeTemplate(row,template){if(typeof template!=='string'||template.length>2048||template.split('{query}').length!==2)return false;try{const token='IMU_TEST_WORD',test=template.replace('{query}',token),u=new URL(test),v=params(u),path=v?null:pathTerm(row,u);return !!(u.origin===new URL(row.home).origin&&!u.username&&!u.password&&!u.hash&&!u.port&&((v&&v[1]===token&&!u.pathname.includes(token))||(path&&path.value===token))&&u.href.replace(token,'{query}')===template);}catch{return false;}}
// Read-only form hints: no values, tokens, submissions, or network. Called only on an explicitly selected complete same-origin tab.
function inspectForms(expected){if(location.href!==expected)throw Error('RESULT_CONTEXT_CHANGED');const origin=new URL(expected).origin,out=[];for(const form of [...document.forms].slice(0,80)){if((form.method||'get').toLowerCase()!=='get'||form.closest('[hidden]'))continue;let url;try{url=new URL(form.getAttribute('action')||expected,document.baseURI);}catch{continue;}if(url.origin!==origin||url.protocol!=='https:'||url.username||url.password||url.search||url.hash)continue;const fields=[...form.elements].filter(e=>!e.disabled&&e.name&&['input','select','textarea'].includes(e.localName)&&!['submit','button','reset','image'].includes(e.type));if(fields.length!==1)continue;const f=fields[0];if(f.localName!=='input'||!['text','search'].includes(f.type)||!/^(q|query|keyword|keywords|wd|word|search|term|search_query|searchterm)$/i.test(f.name)||f.getClientRects().length===0)continue;url.searchParams.set(f.name,'JINGSOU_FORM_HINT');out.push(url.href.replace('JINGSOU_FORM_HINT','{query}'));}return [...new Set(out)].slice(0,10);}
// Only unique observed templates; existing registered sites are not re-added.
function batchPlan(available,tabs,existing=[],limit=20){if(!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error('INVALID_BATCH_LIMIT');const out=[],ids=new Set(existing.map(x=>x.id)),templates=new Set(existing.map(x=>x.template));for(const row of available){const choices=observations(row,tabs);if(choices.length!==1)continue;const d=definition(row,'design',choices[0].template,tabs);if(!d||ids.has(d.id)||templates.has(d.template))continue;ids.add(d.id);templates.add(d.template);out.push(d);if(out.length>=limit)break;}return out;}
function definition(row,category,template,tabs){const r=exactRow(row);if(!r||category!=='design'||!safeTemplate(r,template)||!observations(r,tabs).some(o=>o.template===template))return null;return {id:'custom-'+r.id+'-design',name:r.name+'（IMU 试验）',category:'design',mode:'keyword',color:'#64748b',groupPath:'IMU 视觉网站候选',template,discovery:{source:SOURCE,sourceHost:r.sourceHost,line:r.line,observedSamples:2}};}
function validateDefinition(e){const r=catalog.find(r=>'custom-'+r.id+'-design'===e?.id);if(!r||e.category!=='design'||e.mode!=='keyword'||!safeTemplate(r,e.template)||e.discovery?.source!==SOURCE||e.discovery.sourceHost!==r.sourceHost||e.discovery.line!==r.line||e.discovery.observedSamples!==2)return null;return {id:e.id,title:r.name,url:r.home,template:e.template};}
// Data-only transfer into resource workbench. Keep stable existing tree IDs; never overwrite templates or selectors.
function resourcePlan(engines,tree,core){const existing=new Set(core.flatten(tree).filter(x=>!x.disabled).map(x=>identity(x.url)));const next=[];for(const e of Array.isArray(engines)?engines:[]){const row=validateDefinition(e);if(!row||existing.has(identity(row.url)))continue;existing.add(identity(row.url));next.push(row);}return next.slice(0,20);}
return {SOURCE,catalog,rows,observations,definition,validateDefinition,resourcePlan,inspectForms,batchPlan,safeTemplate};});
