/* Optional paged DOM budget. Data/filter/selection stay in full gallery state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouRenderBudget=api;})(globalThis,function(){'use strict';
const PAGE_SIZE=120;
function page(items,enabled,index){const list=Array.isArray(items)?items:[],pages=enabled?Math.max(1,Math.ceil(list.length/PAGE_SIZE)):1;const pageIndex=enabled?Math.min(pages-1,Math.max(0,Number.isSafeInteger(index)?index:0)):0;const start=enabled?pageIndex*PAGE_SIZE:0;return {items:enabled?list.slice(start,start+PAGE_SIZE):list,index:pageIndex,pages,start,total:list.length};}
return {PAGE_SIZE,page};});
