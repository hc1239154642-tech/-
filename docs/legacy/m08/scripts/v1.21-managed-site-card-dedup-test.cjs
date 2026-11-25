// R3 follow-up: one managed card per explicitly matched provider/region.
// Tests actual helper code from options.js without requiring an extension host.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,"..");
const src=fs.readFileSync(path.join(root,"options.js"),"utf8");
const start=src.indexOf("function managedSitePairKey("),end=src.indexOf("function siteCandidateList(",start);
assert.ok(start>=0&&end>start);
const engineSrc=fs.readFileSync(path.join(root,"engines.js"),"utf8");
const ctx=vm.createContext({});
vm.runInContext(engineSrc.slice(0,engineSrc.indexOf("const DEFAULT_ENABLED"))+"\n"+src.slice(start,end)+"\nthis.catalog=ENGINE_CATALOG;",ctx);
const sites=ctx.catalog.map(e=>({...e,_builtin:true,groupPath:""}));
const cards=ctx.managedSiteCards(sites);
assert.equal(cards.flatMap(c=>c._members).length,sites.length);
assert.equal(new Set(cards.flatMap(c=>c._members.map(e=>e.id))).size,sites.length);
assert.ok(cards.filter(c=>c._members.length>1).every(c=>c._members.length===2&&c._members.some(e=>e.category==="reverse")&&c._members.some(e=>e.category!=="reverse")));
const sample=sites.filter(e=>["google-images","google-lens","google-jp-images","google-lens-jp"].includes(e.id));
const partial=ctx.managedSiteCards(sample.map(e=>({...e,groupPath:e.id==="google-images"?"外网搜索":""})));
assert.equal(partial.length,2);
const google=partial.find(c=>c.id==="google-images");
assert.equal(google.groupPath,"外网搜索");
assert.ok(google._partialGroup);
assert.equal(ctx.managedSiteModeLabel(google),"关键词找图 / 以图搜图");
const conflict=ctx.managedSiteCards(sample.map(e=>({...e,groupPath:e.id==="google-images"?"A":e.id==="google-lens"?"B":""}))).find(c=>c.id==="google-images");
assert.ok(conflict._groupConflict);
assert.equal(conflict.groupPath,"A");
assert.equal(ctx.managedSiteCards([{id:"google-images",category:"keyword"}])[0]._members.length,1);
assert.ok(src.includes("for(const id of ids){if(path==="));
console.log("Managed site card invariants passed:",sites.length,"routes,",cards.length,"cards");
