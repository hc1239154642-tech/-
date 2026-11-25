const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs");
const group=require("../group-settings-transfer.js");
const builtin=["google-images","bing-images","3d66"];
const custom={id:"custom-123",name:"设计网址",category:"design",mode:"keyword",color:"#64748b",template:"https://example.com/search?q={query}",groupPath:"园林模型"};
const stored={keywordGroups:["园林模型"],keywordBuiltinGroups:{"google-images":"参考图"},customEngines:[custom,{id:"custom-reverse-1",name:"原始反搜",category:"reverse",mode:"assist",home:"https://example.net"}],enabled:{keyword:["google-images"],design:["custom-123"],reverse:["google-lens"]}};
test("v2 export includes custom reverse websites but omits history, image data and credentials",()=>{
 const bundle=group.exportSettings({...stored,searchHistory:[{query:"secret"}],token:"private",lastUploadedImage:{dataUrl:"SECRET"}},builtin);
 const json=JSON.stringify(bundle);
 assert.equal(bundle.schema,"jingsou-site-settings-v2");
 for(const value of ["SECRET","private","secret"])assert.equal(json.includes(value),false);
 assert.equal(bundle.data.customEngines.length,2);
 assert.ok(bundle.data.customEngines.some(engine=>engine.id==="custom-reverse-1"));
});
test("round-trip restores group names, builtin associations and enabled choices",()=>{
 const normalized=group.normalize(group.exportSettings(stored,builtin),builtin);
 const next=group.mergeSettings(stored,normalized,{replace:true});
 assert.deepEqual(next.keywordGroups,["园林模型"]);
 assert.equal(next.keywordBuiltinGroups["google-images"],"参考图");
 assert.equal(next.customEngines.length,2);
 assert.deepEqual(next.enabled.reverse,["google-lens"]);
 assert.deepEqual(next.enabled.design,["custom-123"]);
});
test("merge preserves unrelated groups and appends new group",()=>{
 const incoming=group.normalize(group.exportSettings({...stored,keywordGroups:["新分组"],customEngines:[]},builtin),builtin);
 const next=group.mergeSettings(stored,incoming,{replace:false});
 assert.deepEqual(next.keywordGroups,["园林模型","新分组"]);
 assert.equal(next.customEngines.length,2);
});
test("invalid files and dangerous custom templates fail before saving",()=>{
 assert.throws(()=>group.normalize({schema:"unknown",data:{}},builtin),/UNSUPPORTED/);
 const data=group.exportSettings(stored,builtin);
 data.data.customEngines[0].template="javascript:alert(1){query}";
 assert.throws(()=>group.normalize(data,builtin),/INVALID_ENGINE_TEMPLATE/);
});
test("unknown builtin IDs are discarded rather than creating fake sites",()=>{
 const data=group.exportSettings(stored,builtin);
 data.data.keywordBuiltinGroups["unknown-engine"]="私有组";
 assert.equal(group.normalize(data,builtin).keywordBuiltinGroups["unknown-engine"],undefined);
});
test("group manager and settings use distinct pages; popup has manager entry",()=>{
 const options=fs.readFileSync("options.html","utf8");
 const manager=fs.readFileSync("group-management.html","utf8");
 const popup=fs.readFileSync("popup.html","utf8");
 const popupJs=fs.readFileSync("popup.js","utf8");
 const style=fs.readFileSync("group-management.css","utf8");
 assert.match(options,/data-page="settings"/);
 assert.match(manager,/data-page="groups"/);
 assert.match(style,/body\[data-page="settings"\] #keywordSiteManager/);
 assert.match(popup, /id="manageGroups"/);
 assert.match(popupJs, /group-management\.html#groupSettingsManager/);
 assert.match(manager,/id="exportGroupSettings"/);
 assert.match(manager,/id="mergeGroupSettings"/);
 assert.match(manager,/id="replaceGroupSettings"/);
});

test("legacy v1 group-only import still preserves existing reverse websites and enabled choices",()=>{
 const legacy={schema:"jingsou-group-settings-v1",data:{
  keywordGroups:["迁移旧组"],keywordBuiltinGroups:{},customEngines:[custom],
  enabled:{keyword:[],design:["custom-123"],reverse:[]}}};
 const normalized=group.normalize(legacy,builtin);
 const next=group.mergeSettings(stored,normalized,{replace:true});
 assert.equal(next.customEngines.filter(e=>e.category==="reverse").length,1);
 assert.deepEqual(next.enabled.reverse,["google-lens"]);
 assert.deepEqual(next.keywordGroups,["迁移旧组"]);
});

test("legacy imports cannot collide with protected reverse engine IDs in merge or replace",()=>{
 const prior={...stored,reverseEngineOrder:["custom-reverse-1"],enabled:{...stored.enabled,reverse:["custom-reverse-1"]}};
 const incoming={keywordGroups:["迁移旧组"],keywordBuiltinGroups:{},customEngines:[{...custom,id:"custom-reverse-1"}],enabled:{keyword:[],design:["custom-reverse-1"],reverse:[]}};
 const before=JSON.stringify(prior),backup=JSON.stringify(incoming);
 for(const replace of [false,true]){
  assert.throws(()=>group.mergeSettings(prior,incoming,{replace}),/LEGACY_REVERSE_ENGINE_ID_COLLISION/);
  assert.equal(JSON.stringify(prior),before);assert.equal(JSON.stringify(incoming),backup);
  const safe={...incoming,customEngines:[custom],enabled:{...incoming.enabled,design:[custom.id]}};
  const next=group.mergeSettings(prior,safe,{replace});
  assert.equal(new Set(next.customEngines.map(e=>e.id)).size,next.customEngines.length);
  assert.deepEqual(next.enabled.reverse,prior.enabled.reverse);
  assert.deepEqual(next.reverseEngineOrder,prior.reverseEngineOrder);
 }
});
