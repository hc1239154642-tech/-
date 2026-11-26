/* Explicit experimental registration; original catalog remains immutable. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouCandidateIntegration=api;})(globalThis,function(){
'use strict';
function rows(base,expansion,candidates){return candidates.catalog(base,expansion);}
function match(row,tab,templates){if(!row||!tab?.url)return null;try{const u=new URL(tab.url),h=new URL(row.home);if(u.origin!==h.origin||u.username||u.password||u.hash)return null;const keys=[...u.searchParams.keys()];if(keys.length!==1||u.searchParams.getAll(keys[0]).length!==1)return null;const d=templates.derive(u.href,'keyword');if(d?.status!=='ready'||!d.template||d.observedKey!==keys[0])return null;return d;}catch{return null;}}
function definition(row,category,observed){if(!row||!/^v4-[a-z0-9-]+$/.test(row.id)||!['reverse','keyword','design'].includes(category))return null;const home=new URL(row.home);if(home.protocol!=='https:'||home.username||home.password)return null;const base={id:'custom-'+row.id+'-'+category,name:row.name+'（试验）',category,color:'#64748b',groupPath:'新增试验引擎'};
 if(category==='reverse'){if(row.mode!=='manual'||row.evidence!=='provider-doc'||!['reverse','stock','product'].includes(row.kind))return null;return {...base,mode:'assist',home:home.href};}
 if(!observed?.template||!observed.template.includes('{query}')||new URL(observed.template).origin!==home.origin||['api','semantic'].includes(row.kind))return null;
 return {...base,mode:'keyword',template:observed.template};}
function observations(row,tabs,templates){const found=new Map();for(const tab of tabs||[]){const o=match(row,tab,templates);if(o&&!found.has(o.template))found.set(o.template,o);}return [...found.values()].sort((a,b)=>a.template.localeCompare(b.template)).slice(0,30);}
return {rows,match,definition,observations};});
