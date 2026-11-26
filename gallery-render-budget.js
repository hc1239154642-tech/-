/* Optional paged DOM budget. Data/filter/selection stay in full gallery state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouRenderBudget=api;})(globalThis,function(){'use strict';
const PAGE_SIZE=120;
function page(items,enabled,index){const list=Array.isArray(items)?items:[],pages=enabled?Math.max(1,Math.ceil(list.length/PAGE_SIZE)):1;const pageIndex=enabled?Math.min(pages-1,Math.max(0,Number.isSafeInteger(index)?index:0)):0;const start=enabled?pageIndex*PAGE_SIZE:0;return {items:enabled?list.slice(start,start+PAGE_SIZE):list,index:pageIndex,pages,start,total:list.length};}
// Fixed-slot virtual grid, 3 rows overscan on either side. Data stays outside DOM.
const ROW_HEIGHT=344,GAP=12;
function windowSlice(items,width,scrollOffset,viewportHeight,minWidth=210){const list=Array.isArray(items)?items:[],num=(v,d)=>Number.isFinite(v)?v:d,cols=Math.min(12,Math.max(1,Math.floor((Math.max(0,num(width,0))+GAP)/(Math.max(120,num(minWidth,210))+GAP)))),rows=Math.ceil(list.length/cols),stride=ROW_HEIGHT+GAP,view=Math.max(0,num(viewportHeight,0)),offset=Math.max(0,Math.min(num(scrollOffset,0),Math.max(0,rows*stride-view))),first=Math.min(rows,Math.max(0,Math.floor(offset/stride)-3)),last=Math.min(rows,Math.max(first+1,Math.ceil((offset+view)/stride)+3)),start=first*cols,end=Math.min(list.length,last*cols);return {items:list.slice(start,end),start,end,total:list.length,cols,top:first*stride,bottom:Math.max(0,(rows-last)*stride),rows};}
return {PAGE_SIZE,page,ROW_HEIGHT,GAP,windowSlice};});
