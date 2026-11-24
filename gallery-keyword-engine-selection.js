/* Pure selection model for gallery second-search engines.
 * Selection is by stable engine ID, independent of visible group.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouKeywordEngineSelection=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const DEFAULT_GROUP="未分组";
 function groupOf(engine,builtinGroups){
  const assigned=engine?.groupPath||builtinGroups?.[engine?.id];
  return typeof assigned==="string"&&assigned.trim()?assigned.trim():DEFAULT_GROUP;
 }
 function groups(engines,builtinGroups,declared=[]){
  const entries=new Map();
  for(const name of Array.isArray(declared)?declared:[]){
   if(typeof name==="string"&&name.trim())entries.set(name.trim(),[]);
  }
  for(const engine of engines||[]){
   if(!engine||!["reverse","keyword","design"].includes(engine.category))continue;
   const name=groupOf(engine,builtinGroups);
   if(!entries.has(name))entries.set(name,[]);
   entries.get(name).push(engine);
  }
  return entries;
 }
 function visible(engines,builtinGroups,group){
  if(!group)return (engines||[]).filter(e=>e&&["reverse","keyword","design"].includes(e.category));
  return visible(engines,builtinGroups,"").filter(e=>groupOf(e,builtinGroups)===group);
 }
 function select(previous,ids,mode){
  const next=new Set(previous||[]);
  for(const id of ids||[]){
   if(typeof id!=="string")continue;
   if(mode==="select")next.add(id);
   else if(mode==="invert"){if(next.has(id))next.delete(id);else next.add(id);}
   else if(mode==="clear")next.delete(id);
  }
  return next;
 }
 function intersect(rect,box){
  if(!rect||!box||![rect.left,rect.right,rect.top,rect.bottom,box.left,box.right,box.top,box.bottom].every(Number.isFinite))return false;
  return rect.right>rect.left&&rect.bottom>rect.top&&box.right>box.left&&box.bottom>box.top&&
    rect.left<box.right&&rect.right>box.left&&rect.top<box.bottom&&rect.bottom>box.top;
 }
 function boxIds(entries,rect){
  return entries.filter(entry=>intersect(entry.rect,rect)).map(entry=>entry.id);
 }
 function range(ids,anchor,target){
  const from=ids.indexOf(anchor),to=ids.indexOf(target);
  return from<0||to<0?[target]:ids.slice(Math.min(from,to),Math.max(from,to)+1);
 }
 return {DEFAULT_GROUP,groupOf,groups,visible,select,range,intersect,boxIds};
});
