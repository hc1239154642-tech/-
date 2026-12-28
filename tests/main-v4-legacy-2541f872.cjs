const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const popup=fs.readFileSync("popup.js","utf8");
const html=fs.readFileSync("popup.html","utf8");
// A single selector returns an Element, which has no .forEach/.map.
// This exact regression broke tab bindings and saving search selections.
test("multi-element selectors always use querySelectorAll wrapper",()=>{
 const bad=popup.split("\n").map((line,i)=>({line:i+1,text:line}))
  .filter(({text})=>/(?<!\$)\$\([^)]*\)\.(forEach|map|filter|some|find|reduce)\(/.test(text));
 assert.deepEqual(bad,[],JSON.stringify(bad));
 for(const selector of [".tab","[data-site-category]","[data-keyword]","[data-design-term]"]){
  assert.ok(popup.includes('$$("'+selector+'").forEach'),"not bound: "+selector);
 }
 assert.match(popup,/new Set\(\$\$\("#engineList input:checked"\)\.map/);
 assert.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]).filter(x=>["reverse","keyword","resource","lab","design"].includes(x)),["reverse","keyword","resource","lab"]);
});
const begin=popup.indexOf("async function saveSelection() {");
const end=popup.indexOf("\nasync function toggleAll()",begin);
assert.ok(begin>=0&&end>begin,"real saveSelection function not found");
const source=popup.slice(begin,end);
const engines=[
 {id:"img-a",category:"keyword"},{id:"img-b",category:"keyword"},
 {id:"design-a",category:"design"},{id:"design-b",category:"design"},
 {id:"reverse-a",category:"reverse"}
];
async function evaluateSelection(category,filter,initial,chosen){
 const state={tab:category,keywordSiteCategory:filter,
  enabled:structuredClone(initial),customEngines:[]};
 const catalog=engines.filter(e=>e.category!=="reverse");
 const shown=category==="reverse"?engines.filter(e=>e.category==="reverse"):
  catalog.filter(e=>filter==="all"||e.category===filter);
 let saved;
 const $$=selector=>selector==="#engineList input:checked"?
  chosen.map(value=>({value})):selector==="#engineList input[type=checkbox]"?shown.map(e=>({value:e.id})):[];
 const chrome={storage:{local:{get:async()=>({enabled:initial,customEngines:[]}),set:async value=>{saved=value;}}}};
 const runner=new Function("state","$$","chrome","engineListForCurrentTab",
  "keywordSearchCatalog","navigator","ENGINE_CATALOG","DEFAULT_ENABLED","renderEngines","updatePopupEngineCount","setStatus","structuredClone",source+"\nreturn saveSelection;");
 await runner(state,$$,chrome,()=>shown,()=>catalog,{locks:{request:async(_,fn)=>fn()}},engines,initial,()=>{},()=>{},()=>{},structuredClone)();
 return saved.enabled;
}
test("design-only filter never clears keyword or reverse settings",async()=>{
 const init={keyword:["img-a"],design:["design-a"],reverse:["reverse-a"]};
 assert.deepEqual(await evaluateSelection("keyword","design",init,["design-b"]),
  {keyword:["img-a"],design:["design-b"],reverse:["reverse-a"]});
});
test("keyword-only filter never clears design sites",async()=>{
 const init={keyword:["img-a"],design:["design-a"],reverse:["reverse-a"]};
 assert.deepEqual(await evaluateSelection("keyword","keyword",init,["img-b"]),
  {keyword:["img-b"],design:["design-a"],reverse:["reverse-a"]});
});
test("all-sites filter saves both categories but preserves reverse",async()=>{
 const init={keyword:["img-a"],design:["design-a"],reverse:["reverse-a"]};
 assert.deepEqual(await evaluateSelection("keyword","all",init,["img-b","design-b"]),
  {keyword:["img-b"],design:["design-b"],reverse:["reverse-a"]});
});
test("reverse-only selection preserves both keyword and design",async()=>{
 const init={keyword:["img-a"],design:["design-a"],reverse:["reverse-a"]};
 assert.deepEqual(await evaluateSelection("reverse","all",init,[]),
  {keyword:["img-a"],design:["design-a"],reverse:[]});
});
