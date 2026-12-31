/* One deterministic ordering policy for keyword/design/reverse site groups.
 * Explicit keywordGroups order wins; legacy groups inferred from assignments are
 * appended in stable engine-catalog order, never in the current filtered view.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouKeywordGroupOrder=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function normalize(declared,catalog,builtinAssignments){
  const out=[],seen=new Set();
  const add=value=>{
   if(typeof value!=="string")return;
   const name=value.trim();
   if(!name||name==="未分组"||name.length>300||/[\x00-\x1f\x7f]/.test(name)||seen.has(name))return;
   seen.add(name);out.push(name);
  };
  for(const name of Array.isArray(declared)?declared:[])add(name);
  const assignments=builtinAssignments&&typeof builtinAssignments==="object"&&!Array.isArray(builtinAssignments)?builtinAssignments:{};
  for(const engine of Array.isArray(catalog)?catalog:[]){
   if(!engine||typeof engine.id!=="string")continue;
   add(typeof engine.groupPath==="string"&&engine.groupPath?engine.groupPath:assignments[engine.id]);
  }
  return out;
 }
 return {normalize};
});
