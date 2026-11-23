/* Shift range selection for the current displayed gallery order.
 * Always track stable result IDs, never DOM indices across sort/filter changes.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGallerySelection=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function intersects(rect,selection){
 const left=Math.min(selection.x1,selection.x2),right=Math.max(selection.x1,selection.x2);
 const top=Math.min(selection.y1,selection.y2),bottom=Math.max(selection.y1,selection.y2);
 return rect.left<right&&rect.right>left&&rect.top<bottom&&rect.bottom>top;
}
// CSS multi-column masonry is column-major in DOM order. Shift selection
// must follow visible row/column geometry, not array insertion order.
function visualOrder(rects,rowTolerance=44){
 const items=(Array.isArray(rects)?rects:[]).filter(item=>item&&item.id&&
   Number.isFinite(item.top)&&Number.isFinite(item.left));
 const ordered=[...items].sort((a,b)=>a.top-b.top||a.left-b.left);
 const rows=[];
 for(const item of ordered){
   let row=rows.find(r=>Math.abs(r.top-item.top)<=rowTolerance);
   if(!row){row={top:item.top,items:[]};rows.push(row);}
   row.items.push(item);
 }
 rows.sort((a,b)=>a.top-b.top);
 return rows.flatMap(row=>row.items.sort((a,b)=>a.left-b.left).map(x=>x.id));
}
function apply(selected,visibleIds,anchorId,targetId,shift=false){
 const next=new Set(selected||[]);
 const ids=Array.isArray(visibleIds)?visibleIds:[];
 const current=ids.indexOf(targetId);
 if(current<0||!targetId)return {selected:next,anchorId:null,range:false,count:0};
 const first=ids.indexOf(anchorId);
 if(shift&&first>=0){
  const lower=Math.min(first,current),upper=Math.max(first,current);
  for(let i=lower;i<=upper;i++)if(ids[i])next.add(ids[i]);
  return {selected:next,anchorId,range:true,count:upper-lower+1};
 }
 if(next.has(targetId))next.delete(targetId);else next.add(targetId);
 return {selected:next,anchorId:targetId,range:false,count:1};
}
return {apply,intersects,visualOrder};
});
