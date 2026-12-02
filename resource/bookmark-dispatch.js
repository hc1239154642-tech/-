/* M150: strict bookmark-search request normalization shared by Resource Hub and MV3 worker. */
(function(root){
'use strict';
function prepare(raw,hub=root.ResourceHub){
 if(!hub||typeof hub.searchUrl!=='function')throw Error('BOOKMARK_SEARCH_VALIDATOR_UNAVAILABLE');
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='query,targets')throw Error('书签搜索请求结构无效');
 const query=raw.query;
 if(typeof query!=='string'||!query.trim()||query.length>512||/[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f]/.test(query))throw Error('关键词无效');
 if(!Array.isArray(raw.targets)||raw.targets.length<1||raw.targets.length>10)throw Error('书签搜索目标必须为1至10个');
 const ids=new Set(),origins=new Map(),targets=[];
 for(const item of raw.targets){
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).sort().join(',')!=='expectedUrl,id,siteUrl,template,title')throw Error('书签搜索目标字段无效');
  const {id,title,siteUrl,template,expectedUrl}=item;
  if(typeof id!=='string'||!id||id.length>256||ids.has(id))throw Error('书签目标身份无效或重复');ids.add(id);
  if(typeof title!=='string'||!title.trim()||title.length>512)throw Error('书签目标名称无效');
  if(typeof expectedUrl!=='string'||expectedUrl.length>8192)throw Error('预览搜索网址无效');
  let source;try{source=new URL(siteUrl);}catch{throw Error('书签来源网址无效');}
  if(!['https:','http:'].includes(source.protocol)||source.username||source.password||source.href!==siteUrl)throw Error('书签来源必须为规范 HTTP(S) 地址');
  const generated=hub.searchUrl({url:siteUrl},template,query);
  if(generated!==expectedUrl)throw Error('搜索计划已变化，请重新生成任务');
  const prior=origins.get(source.origin);
  if(prior){if(prior.searchUrl!==generated)throw Error('同一网站存在多个不同搜索计划，请拆分后执行');continue;}
  const target={id,title,origin:source.origin,siteUrl,searchUrl:generated};
  origins.set(source.origin,target);targets.push(target);
 }
 if(!targets.length)throw Error('没有唯一有效的书签搜索目标');
 return Object.freeze({query,targets:Object.freeze(targets.map(Object.freeze))});
}
const api={prepare};
if(typeof module==='object'&&module.exports)module.exports=api;else root.ResourceBookmarkDispatch=api;
})(globalThis);
