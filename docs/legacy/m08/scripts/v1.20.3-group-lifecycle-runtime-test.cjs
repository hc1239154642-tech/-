const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const options=fs.readFileSync("options.js","utf8");
const engineSource=fs.readFileSync("engines.js","utf8");
const key=new Function(engineSource.slice(0,engineSource.indexOf("const DEFAULT_ENABLED"))+"\nreturn jingsouManagedSiteKey;")();
const start=options.indexOf("function groupPathName(");
const end=options.indexOf('$("#addKeywordGroup").addEventListener',start);
assert.ok(start>=0&&end>start,"group lifecycle source missing");
const actual=options.slice(start,end);
function instance(){
 let saved={keywordGroups:[],keywordBuiltinGroups:{},
   customEngines:[{id:"custom-s",name:"模型站",category:"design",
     template:"https://example.com/search?q={query}",groupPath:""}]};
 let renders=0;
 const chrome={storage:{local:{
   get:async()=>structuredClone(saved),
   set:async patch=>{saved={...saved,...structuredClone(patch)}}
 }}};
 const navigator={locks:{request:async(_,fn)=>fn()}};
 const catalog=[{id:"google-images",category:"keyword",
   template:"https://example.com/search?q={query}"}];
 const api=new Function("chrome","navigator","ENGINE_CATALOG","render","document","setTimeout","$","managedSitePairKey",
   'let customEngines='+JSON.stringify(saved.customEngines)+';'+
   'let keywordGroups=[];let keywordBuiltinGroups={};'+actual+
   ';return {createKeywordGroup,moveAnyKeywordSite,renameKeywordGroup,removeKeywordGroup};'
 )(chrome,navigator,catalog,()=>renders++,{querySelectorAll:()=>[]},setTimeout,()=>null,key);
 return {api,get state(){return saved},get renders(){return renders}};
}
test("new group persists and duplicate group fails without data loss",async()=>{
 const t=instance();
 await t.api.createKeywordGroup("景观素材");
 assert.deepEqual(t.state.keywordGroups,["景观素材"]);
 await assert.rejects(()=>t.api.createKeywordGroup("景观素材"),/该分组已经存在/);
 assert.deepEqual(t.state.keywordGroups,["景观素材"]);
});
test("both builtin and custom engines move to new group and survive rename",async()=>{
 const t=instance();
 await t.api.createKeywordGroup("景观素材");
 await t.api.moveAnyKeywordSite("google-images","景观素材");
 await t.api.moveAnyKeywordSite("custom-s","景观素材");
 assert.equal(t.state.keywordBuiltinGroups["google-images"],"景观素材");
 assert.equal(t.state.customEngines[0].groupPath,"景观素材");
 await t.api.renameKeywordGroup("景观素材","设计素材");
 assert.deepEqual(t.state.keywordGroups,["设计素材"]);
 assert.equal(t.state.keywordBuiltinGroups["google-images"],"设计素材");
 assert.equal(t.state.customEngines[0].groupPath,"设计素材");
});
test("delete group only unassigns members; original engines retained",async()=>{
 const t=instance();
 await t.api.createKeywordGroup("景观素材");
 await t.api.moveAnyKeywordSite("google-images","景观素材");
 await t.api.moveAnyKeywordSite("custom-s","景观素材");
 await t.api.removeKeywordGroup("景观素材");
 assert.deepEqual(t.state.keywordGroups,[]);
 assert.deepEqual(t.state.keywordBuiltinGroups,{});
 assert.equal(t.state.customEngines.length,1);
 assert.equal(t.state.customEngines[0].id,"custom-s");
 assert.equal(t.state.customEngines[0].groupPath,"");
});
test("cannot move to nonexistent group or rename into existing group",async()=>{
 const t=instance();
 await t.api.createKeywordGroup("组A");
 await t.api.createKeywordGroup("组B");
 await assert.rejects(()=>t.api.moveAnyKeywordSite("google-images","不存在"),/目标分组不存在/);
 await assert.rejects(()=>t.api.renameKeywordGroup("组A","组B"),/目标分组已存在/);
 assert.deepEqual(t.state.keywordGroups,["组A","组B"]);
});
