/* Target-aware pre-search capabilities. A bookmark folder groups sites but
 * does not grant search operators unsupported by the sites themselves.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouTargetPolicy=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function groups(catalog){
 const map=new Map();
 for(const engine of catalog||[]){
  if(engine.category!=="keyword")continue;
  const name=engine.groupPath||"内置网站 / 未分组";
  if(!map.has(name))map.set(name,[]);
  map.get(name).push(engine);
 }
 return [...map].map(([name,engines])=>({name,ids:engines.map(x=>x.id),count:engines.length}));
}
function resolve(catalog,selectedIds,group=""){
 const keyword=(catalog||[]).filter(x=>x.category==="keyword");
 const targets=group?keyword.filter(x=>(x.groupPath||"内置网站 / 未分组")===group)
  :keyword.filter(x=>(selectedIds||[]).includes(x.id));
 const google=targets.filter(x=>JingSouSearchGuide.isGoogleSearchEngine(x));
 return {count:targets.length,ids:targets.map(x=>x.id),googleOnly:targets.length>0&&google.length===targets.length,
   googleCount:google.length,nonGoogleCount:targets.length-google.length,
   hasBookmarkGroups:targets.some(x=>Boolean(x.groupPath)),
   support:{universal:true,googleOperators:targets.length>0&&google.length===targets.length,
     imageAIKeywords:true,postSearchTextIndex:true,nativeImageText:false}};
}
return {groups,resolve};
});
