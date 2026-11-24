const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const context={URL};context.globalThis=context;
vm.runInNewContext(fs.readFileSync("engines.js","utf8"),context,{filename:"engines.js"});
const order=require("../reverse-engine-order.js");
const entries=context.ENGINE_CATALOG;
const lens=entries.filter(e=>e.category==="reverse"&&e.id.startsWith("google-lens"));
const expected=[
 ["google-lens-fr","fr","FR"],
 ["google-lens-ca","en-CA","CA"],
 ["google-lens-au","en-AU","AU"]
];
test("all previous Lens regions are kept and exactly three regions are added",()=>{
 const ids=lens.map(x=>x.id);
 for(const id of ["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de"])
   assert.ok(ids.includes(id),"original region missing "+id);
 assert.equal(lens.length,8);
 assert.equal(new Set(entries.map(x=>x.id)).size,entries.length);
});
test("three new Lens regions have correct URL-mode templates and encode image URLs",()=>{
 for(const [id,hl,gl] of expected){
   const e=lens.find(x=>x.id===id);
   assert.ok(e,id);
   assert.equal(e.mode,"url");
   assert.equal(e.category,"reverse");
   assert.equal(e.template.split("{imageUrl}").length-1,1);
   const url=new URL(e.template.replace("{imageUrl}",encodeURIComponent("https://example.org/image a.jpg")));
   assert.equal(url.protocol,"https:");
   assert.equal(url.hostname,"lens.google.com");
   assert.equal(url.pathname,"/uploadbyurl");
   assert.equal(url.searchParams.get("hl"),hl);
   assert.equal(url.searchParams.get("gl"),gl);
   assert.equal(url.searchParams.get("url"),"https://example.org/image a.jpg");
 }
});
test("existing enabled selections are not changed by new region definitions",()=>{
 const enabled=context.DEFAULT_ENABLED;
 assert.deepEqual([...enabled.reverse].filter(id=>id.startsWith("google-lens")),
  ["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de"]);
 for(const [id] of expected)assert.ok(!enabled.reverse.includes(id));
});
test("previous custom sort order remains intact and new regions append safely",()=>{
 const previous=["google-lens-de","custom-fr","google-lens-hk"];
 const custom=[{id:"custom-fr",category:"reverse",name:"User supplied French Lens"}];
 const actual=order.normalize(previous,[...entries,...custom]);
 assert.deepEqual(actual.slice(0,3),previous);
 for(const [id] of expected)assert.ok(actual.includes(id));
 assert.equal(actual.length,new Set(actual).size);
 assert.equal(order.arrange([...entries,...custom],previous).length,
  entries.filter(e=>e.category==="reverse").length+1);
});
test("keyword Google country engines remain unchanged",()=>{
 const keys=entries.filter(e=>e.category==="keyword"&&e.id.startsWith("google-"));
 assert.equal(keys.length,8);
 for(const suffix of ["images","hk-images","jp-images","uk-images","de-images","fr-images","ca-images","au-images"])
   assert.ok(keys.some(e=>e.id==="google-"+suffix));
});
