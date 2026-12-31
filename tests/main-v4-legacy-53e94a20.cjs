const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs"),vm=require("node:vm");
vm.runInThisContext(fs.readFileSync('engines.js','utf8'),{filename:'engines.js'});
globalThis.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
globalThis.V4Expansion=require('../research/v4-visual-lab/expansion.js');
globalThis.V4CandidatesN=require('../visual-v4/candidates.js');
vm.runInThisContext(fs.readFileSync('engine-registry.js','utf8'),{filename:'engine-registry.js'});
const group=require("../group-settings-transfer.js");
const builtin=["google-images","bing-images","3d66"];
const custom={id:"custom-123",name:"设计网址",category:"design",mode:"keyword",color:"#64748b",template:"https://example.com/search?q={query}",groupPath:"园林模型"};
const stored={keywordGroups:["园林模型"],keywordBuiltinGroups:{"google-images":"参考图"},customEngines:[custom,{id:"custom-reverse-1",name:"原始反搜",category:"reverse",mode:"assist",home:"https://example.net"}],enabled:{keyword:["google-images"],design:["custom-123"],reverse:["google-lens"]}};
test("v2 export retains configured reverse engines but omits user content, history and credentials",()=>{
 const bundle=group.exportSettings({...stored,searchHistory:[{query:"secret"}],token:"private",lastUploadedImage:{dataUrl:"SECRET"}},builtin);
 const json=JSON.stringify(bundle);
 assert.equal(bundle.schema,"jingsou-site-settings-v2");
 assert.equal(bundle.data.includesReverse,true);
 for(const value of ["SECRET","private","secret"])assert.equal(json.includes(value),false);
 assert.equal(bundle.data.customEngines.length,2);
 assert.equal(bundle.data.customEngines.filter(x=>x.category==="reverse")[0].id,"custom-reverse-1");
});
test("round-trip restores group names, builtin associations and enabled choices",()=>{
 const normalized=group.normalize(group.exportSettings(stored,builtin),builtin);
 const next=group.mergeSettings(stored,normalized,{replace:true});
 assert.deepEqual(next.keywordGroups,["园林模型"]);
 assert.equal(next.keywordBuiltinGroups["google-images"],"参考图");
 assert.equal(next.customEngines.length,2);
 assert.deepEqual(next.enabled.reverse,["google-lens"]);
 assert.deepEqual(next.enabled.keyword,["google-images","custom-123"]);assert.equal(next.enabled.design,undefined);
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
