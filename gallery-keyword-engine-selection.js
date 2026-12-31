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
 function prepareCatalog(builtins,custom,categories=["keyword"]){
  const valid=e=>e&&typeof e.id==="string"&&e.id.trim()&&typeof e.name==="string"&&e.name.trim()&&["reverse","keyword"].includes(e.category);
  const seen=new Set(),result=[];
  for(const list of [builtins,custom]){
   for(const e of Array.isArray(list)?list:[]){
    if(!valid(e)||seen.has(e.id))continue;
    seen.add(e.id);
    const normalized=e.category==="design"?{...e,category:"keyword"}:e;
    if(categories.includes(normalized.category))result.push(normalized);
   }
  }
  return result;
 }
 function enabledForCatalog(catalog,saved,defaults){
  return new Set(catalog.filter(e=>{
   const ids=e.category==="keyword"
   ? [...(Array.isArray(saved?.keyword)?saved.keyword:defaults?.keyword||[]),...(Array.isArray(saved?.design)?saved.design:[])]
   : Array.isArray(saved?.[e.category])?saved[e.category]:defaults?.[e.category];
   return Array.isArray(ids)&&ids.includes(e.id);
  }).map(e=>e.id));
 }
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
   if(!engine||!["reverse","keyword"].includes(engine.category))continue;
   const name=groupOf(engine,builtinGroups);
   if(!entries.has(name))entries.set(name,[]);
   entries.get(name).push(engine);
  }
  return entries;
 }
 function visible(engines,builtinGroups,group){
  if(!group)return (engines||[]).filter(e=>e&&["reverse","keyword"].includes(e.category));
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
 return {DEFAULT_GROUP,prepareCatalog,enabledForCatalog,groupOf,groups,visible,select,range,intersect,boxIds};
});
