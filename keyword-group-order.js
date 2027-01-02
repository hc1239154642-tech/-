/* One deterministic ordering policy for the two resource categories.
 * Explicit keywordGroups order wins; legacy groups inferred from assignments are
 * appended in stable catalog order, never in the current filtered view.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouKeywordGroupOrder=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
 "use strict";
 const CATEGORIES=Object.freeze(["reverse","keyword"]);
 function categoryOf(engine){
  const raw=engine?.category;
  const category=typeof root?.JingSouResourceCategoryMigration?.canonicalCategory==="function"?
   root.JingSouResourceCategoryMigration.canonicalCategory(raw):raw;
  return CATEGORIES.includes(category)?category:null;
 }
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
   if(!engine||typeof engine.id!=="string"||!categoryOf(engine))continue;
   const assigned=assignments[engine.id];
   add(typeof assigned==="string"&&assigned.trim()?assigned:engine.groupPath);
  }
  return out;
 }
 return {normalize,categoryOf,categories:CATEGORIES};
});
