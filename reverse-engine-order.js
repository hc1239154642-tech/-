/* Reverse image engine ordering: pure, backward-compatible ordering policy.
 * Never mutate catalog, custom engines, category, enabled selections or IDs.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.JingSouReverseOrder=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const KEY="reverseEngineOrder";
 function ids(engines){
  return [...new Set((Array.isArray(engines)?engines:[])
   .filter(e=>e&&e.category==="reverse"&&typeof e.id==="string")
   .map(e=>e.id))];
 }
 function normalize(order,engines){
  const valid=ids(engines),known=new Set(valid),seen=new Set(),out=[];
  for(const id of Array.isArray(order)?order:[]){
   if(typeof id!=="string"||!known.has(id)||seen.has(id))continue;
   seen.add(id);out.push(id);
  }
  for(const id of valid)if(!seen.has(id))out.push(id);
  return out;
 }
 function arrange(engines,order){
  const raw=Array.isArray(engines)?engines:[];
  const ranks=new Map(normalize(order,raw).map((id,i)=>[id,i]));
  return raw.filter(e=>e&&e.category==="reverse")
   .sort((a,b)=>ranks.get(a.id)-ranks.get(b.id));
 }
 function move(order,engines,source,target){
  const result=normalize(order,engines);
  const from=result.indexOf(source),to=result.indexOf(target);
  if(from<0||to<0||from===to)return result;
  result.splice(from,1);
  result.splice(result.indexOf(target),0,source);
  return result;
 }
 function shift(order,engines,id,direction){
  const result=normalize(order,engines),index=result.indexOf(id),next=index+direction;
  if(index<0||!Number.isInteger(direction)||Math.abs(direction)!==1||
     next<0||next>=result.length)return result;
  [result[index],result[next]]=[result[next],result[index]];
  return result;
 }
 function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function selectedRange(order,engines,anchor,target){
 const list=normalize(order,engines),a=list.indexOf(anchor),b=list.indexOf(target);
 return b<0?[]:a<0?[target]:list.slice(Math.min(a,b),Math.max(a,b)+1);
}
function moveSelected(order,engines,selection,target,side="before"){
 const list=normalize(order,engines),chosen=new Set(selection||[]);
 const block=list.filter(id=>chosen.has(id)),rest=list.filter(id=>!chosen.has(id));
 if(!block.length||!["before","after","top","bottom"].includes(side))return list;
 if(side==="top")return [...block,...rest];
 if(side==="bottom")return [...rest,...block];
 const pos=rest.indexOf(target);
 if(pos<0)return list;
 rest.splice(pos+(side==="after"?1:0),0,...block);return rest;
}
function shiftSelected(order,engines,selection,direction){
 const list=normalize(order,engines),chosen=new Set(selection||[]);
 if(direction===-1){
  for(let i=1;i<list.length;i++)if(chosen.has(list[i])&&!chosen.has(list[i-1]))[list[i-1],list[i]]=[list[i],list[i-1]];
 }else if(direction===1){
  for(let i=list.length-2;i>=0;i--)if(chosen.has(list[i])&&!chosen.has(list[i+1]))[list[i],list[i+1]]=[list[i+1],list[i]];
 }
 return list;
}
function normalizeLayout(value){return ["single","double","triple","quad","auto"].includes(value)?value:"double";}
function dropSide(box,x,y,columns){
 if(!box||!Number.isFinite(x)||!Number.isFinite(y))return "before";
 return (columns>1?x>=box.left+box.width/2:y>=box.top+box.height/2)?"after":"before";
}
 return {KEY,normalize,arrange,move,shift,same,selectedRange,moveSelected,shiftSelected,normalizeLayout,dropSide};
});
