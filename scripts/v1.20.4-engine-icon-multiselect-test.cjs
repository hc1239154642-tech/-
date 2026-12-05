const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const model=require("../gallery-keyword-engine-selection.js");
const popup=fs.readFileSync("popup.js","utf8");
const gallery=fs.readFileSync("gallery-keyword-second-search.js","utf8");
const popupHtml=fs.readFileSync("popup.html","utf8");
const galleryHtml=fs.readFileSync("gallery.html","utf8");
const catalog=[
 {id:"lens",category:"reverse"},
 {id:"reverse-custom",category:"reverse",groupPath:"视觉组"},
 {id:"google",category:"keyword"},
 {id:"cad",category:"design",groupPath:"设计组"},
 {id:"su",category:"design",groupPath:"设计组"}];
test("shared model preserves category-aware group mapping and empty groups",()=>{
 const map=model.groups(catalog,{google:"常规组"},["空组","设计组"]);
 assert.deepEqual(map.get("空组"),[]);
 assert.deepEqual(map.get("设计组").map(x=>x.id),["cad","su"]);
 assert.deepEqual(model.visible(catalog,{google:"常规组"},"视觉组").map(x=>x.id),["reverse-custom"]);
 assert.equal(model.groupOf(catalog[2],{google:"常规组"}),"常规组");
});
test("group select, invert, clear only modify target IDs",()=>{
 const before=new Set(["google","reverse-custom"]);
 const all=model.select(before,["cad","su"],"select");
 assert.deepEqual([...all].sort(),["cad","google","reverse-custom","su"]);
 const flipped=model.select(all,["cad","su"],"invert");
 assert.deepEqual([...flipped].sort(),["google","reverse-custom"]);
 const cleared=model.select(all,["cad","su"],"clear");
 assert.deepEqual([...cleared].sort(),["google","reverse-custom"]);
});
test("Shift range selects contiguous visible IDs without touching hidden group",()=>{
 const ordered=["google","cad","su","reverse-custom"];
 assert.deepEqual(model.range(ordered,"cad","reverse-custom"),["cad","su","reverse-custom"]);
 assert.deepEqual(model.range(["cad","su"],"google","su"),["su"]);
});
test("rectangle selection intersects only visible icons",()=>{
 const cards=[
  {id:"a",rect:{left:0,top:0,right:30,bottom:30}},
  {id:"b",rect:{left:40,top:0,right:70,bottom:30}},
  {id:"c",rect:{left:0,top:40,right:30,bottom:70}}];
 assert.deepEqual(model.boxIds(cards,{left:15,top:10,right:45,bottom:36}),["a","b"]);
});
async function popupSave(tab,shown,checked,enabled){
 const start=popup.indexOf("async function saveSelection() {");
 const end=popup.indexOf("\nasync function toggleAll()",start);
 assert.ok(start>=0&&end>start);
 const fragment=popup.slice(start,end);
 let persisted;
 const state={tab,enabled:structuredClone(enabled)};
 const $$=sel=>sel==="#engineList input:checked"?checked.map(value=>({value})):
   sel==="#engineList input[type=checkbox]"?shown.map(value=>({value})):[];
 const chrome={storage:{local:{get:async()=>({enabled,customEngines:[]}),set:async v=>{persisted=v.enabled;}}}};
 const run=new Function("state","$$","chrome","engineListForCurrentTab","updatePopupEngineCount","navigator","ENGINE_CATALOG","DEFAULT_ENABLED","renderEngines","setStatus","structuredClone",
  fragment+"\nreturn saveSelection;")(state,$$,chrome,()=>catalog.filter(e=>shown.includes(e.id)),()=>{}, {locks:{request:async(_,fn)=>fn()}},catalog,enabled,()=>{},()=>{},structuredClone);
 await run();
 return persisted;
}
test("reverse picker switching groups preserves previously enabled hidden engines",async()=>{
 const r=await popupSave("reverse",["reverse-custom"],[],{
   reverse:["lens","reverse-custom"],keyword:["google"],design:["cad"]});
 assert.deepEqual(r.reverse,["lens"]);
 assert.deepEqual(r.keyword,["google"]);
 assert.deepEqual(r.design,["cad"]);
});
test("keyword/design category and group edits never erase unshown engines",async()=>{
 const r=await popupSave("keyword",["cad","su"],["su"],{
  reverse:["lens"],keyword:["google"],design:["cad"]});
 assert.deepEqual(r.reverse,["lens"]);
 assert.deepEqual(r.keyword,["google"]);
 assert.deepEqual(r.design,["su"]);
});
test("both popup tabs expose group filtering, icon selection, inverse, box and Shift",()=>{
 for(const id of ["popupEngineGroup","toggleAll","invertEngineGroup","clearEngineGroup","engineList"])
  assert.ok(popupHtml.includes('id="'+id+'"'),"popup missing "+id);
 assert.match(popup,/beginEngineBoxSelection/);
 assert.match(popup,/JingSouKeywordEngineSelection\.range/);
 assert.match(popup,/JingSouKeywordEngineSelection\.boxIds/);
 assert.match(popup,/state\.tab==="reverse"/);
 assert.match(popupHtml,/gallery-keyword-engine-selection\.js/);
});
test("gallery second-search reuses groups and preserves offscreen checkbox IDs",()=>{
 for(const id of ["galleryKeywordGroup","galleryKeywordSelectGroup","galleryKeywordInvertGroup",
   "galleryKeywordClearGroup","galleryKeywordSelectionRect","galleryKeywordSelectionStatus"])
   assert.ok(galleryHtml.includes('id="'+id+'"'),"gallery missing "+id);
 assert.match(gallery,/selectedIds=new Set/);
 assert.match(gallery,/const choices=engineCache\.filter\(e=>selectedIds\.has\(e\.id\)\)/);
 assert.match(gallery,/JingSouKeywordEngineSelection\.range/);
 assert.match(gallery,/JingSouKeywordEngineSelection\.boxIds/);
 assert.match(gallery,/saved\.keywordBuiltinGroups/);
 assert.match(gallery,/saved\.keywordGroups/);
 assert.match(gallery,/sourceImage:reference\|\|""/);
});
