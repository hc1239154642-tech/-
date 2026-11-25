const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const engines=fs.readFileSync("engines.js","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const gallery=fs.readFileSync("gallery-keyword-second-search.js","utf8");
const shared=new Function(engines.slice(0,engines.indexOf("const DEFAULT_ENABLED"))+"\nreturn {ENGINE_CATALOG,jingsouManagedSiteGroup};")();
const catalog=shared.ENGINE_CATALOG;
const start=popup.indexOf("function popupManagedGroups("),end=popup.indexOf("let cancelPopupEngineBox",start);
assert.ok(start>=0&&end>start);
const groups=new Function("jingsouManagedSiteGroup",popup.slice(start,end)+"\nreturn popupManagedGroups;")(shared.jingsouManagedSiteGroup);
const rev=catalog.filter(e=>e.category==="reverse");
const kw=catalog.filter(e=>e.category!=="reverse");
const ids=items=>items.map(x=>x.id).sort();
test("legacy keyword-only assignments apply to reverse routes with no storage rewrite",()=>{
 const stored={"google-images":"外网搜索","google-hk-images":"外网搜索","yandex-images":"外网搜索"};
 const snapshot=JSON.stringify(stored);
 const m=groups(rev,["外网搜索","空组"],stored,catalog);
 assert.deepEqual(ids(m.get("外网搜索")),["google-lens","google-lens-hk","yandex"]);
 assert.deepEqual(m.get("空组"),[]);
 assert.equal(JSON.stringify(stored),snapshot);
 assert.equal([...m.values()].flat().length,rev.length);
});
test("reverse-only assignments inherit in keyword mode, with region isolation",()=>{
 const m=groups(kw,[],{"google-lens-jp":"日本","pinterest-lens":"图源"},catalog);
 assert.deepEqual(ids(m.get("日本")),["google-jp-images"]);
 assert.deepEqual(ids(m.get("图源")),["pinterest"]);
 assert.ok(m.get("内置网站 / 未分组").some(x=>x.id==="google-images"));
});
test("legacy split group uses managed card precedence without changing stored conflict",()=>{
 const stored={"google-lens":"B","google-images":"A"};
 const m=groups(rev,["A","B"],stored,catalog);
 assert.deepEqual(ids(m.get("A")),["google-lens"]);
 assert.deepEqual(m.get("B"),[]);
 assert.deepEqual(stored,{"google-lens":"B","google-images":"A"});
});
test("custom sites remain independent and all routes retained",()=>{
 const custom={id:"custom-test",category:"reverse",name:"自定义",groupPath:"独立"};
 const m=groups([...rev,custom],[],{"google-images":"A"},catalog);
 assert.deepEqual(ids(m.get("独立")),["custom-test"]);
 assert.deepEqual(ids([...m.values()].flat()),ids([...rev,custom]));
});
test("popup controls apply actual group members and disable empty group actions",()=>{
 assert.match(popup,/popupManagedGroups\(engines,state\.keywordGroups,state\.keywordBuiltinGroups,ENGINE_CATALOG\)/);
 assert.match(popup,/await selectEngineGroup\(items\)/);
 assert.match(popup,/runSearch\(items\.map\(engine=>engine\.id\)\)/);
 assert.match(popup,/select\.disabled=!items\.length/);
 assert.match(popup,/search\.disabled=!items\.length/);
 assert.match(popup,/changes\.keywordGroups\|\|changes\.keywordBuiltinGroups\|\|changes\.customEngines/);
 assert.match(gallery,/jingsouManagedSiteGroup\(engine,groupAssignments,engines\)/);
});
