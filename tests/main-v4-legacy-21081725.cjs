const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
vm.runInThisContext(fs.readFileSync('engines.js','utf8'),{filename:'engines.js'});
globalThis.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
globalThis.V4Expansion=require('../research/v4-visual-lab/expansion.js');
globalThis.V4CandidatesN=require('../visual-v4/candidates.js');
vm.runInThisContext(fs.readFileSync('engine-registry.js','utf8'),{filename:'engine-registry.js'});
const transfer=require("../group-settings-transfer.js");
const quality=require("../gallery-quality.js");
const popup=fs.readFileSync("gallery-evidence-popover.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const options=fs.readFileSync("options.js","utf8");
const original={
 keywordGroups:["设计"],keywordBuiltinGroups:{"google-images":"设计"},
 customEngines:[
  {id:"custom-reverse-fr",name:"Google Lens 法国",category:"reverse",mode:"url",color:"#4285f4",template:"https://lens.google.com/uploadbyurl?hl=fr&gl=FR&url={imageUrl}"},
  {id:"custom-reverse-upload",name:"手动上传",category:"reverse",mode:"assist",color:"#123456",home:"https://example.com/upload",uploadSelector:"input[type=file]"},
  {id:"custom-design",name:"模型",category:"design",mode:"keyword",color:"#123456",template:"https://example.com/search?q={query}"}
 ],
 enabled:{reverse:["custom-reverse-fr","google-lens"],keyword:["google-images"],design:["custom-design"]},
 reverseEngineOrder:["custom-reverse-fr","google-lens","custom-reverse-upload"]
};
test("full v2 export preserves both reverse adapters, ordering and enabled states",()=>{
 const backup=transfer.exportSettings(original,["google-images"]);
 assert.equal(backup.schema,"jingsou-site-settings-v2");
 const data=transfer.normalize(JSON.parse(JSON.stringify(backup)),["google-images"]);
 assert.equal(data.includesReverse,true);
 assert.equal(data.customEngines.filter(x=>x.category==="reverse").length,2);
 const restored=transfer.mergeSettings({customEngines:[],enabled:{reverse:[]},reverseEngineOrder:[]},data,{replace:true});
 assert.deepEqual(restored.reverseEngineOrder,original.reverseEngineOrder);
 assert.deepEqual(restored.enabled.reverse,original.enabled.reverse);
 assert.equal(restored.customEngines.find(x=>x.id==="custom-reverse-upload").uploadSelector,"input[type=file]");
});
test("legacy v1 import never erases reverse sites, ordering or selected reverse engines",()=>{
 const v1={schema:"jingsou-group-settings-v1",data:{
  keywordGroups:[],keywordBuiltinGroups:{},
  customEngines:[original.customEngines[2]],
  enabled:{keyword:[],design:[],reverse:[]}}};
 const restored=transfer.mergeSettings(original,transfer.normalize(v1,["google-images"]),{replace:true});
 assert.equal(restored.customEngines.filter(x=>x.category==="reverse").length,2);
 assert.deepEqual(restored.enabled.reverse,original.enabled.reverse);
 assert.deepEqual(restored.reverseEngineOrder,original.reverseEngineOrder);
});
test("unsafe reverse URL imports rejected before storage changes",()=>{
 const data=transfer.exportSettings(original,["google-images"]);
 data.data.customEngines.find(x=>x.id==="custom-reverse-fr").template="http://insecure.example/?url={imageUrl}";
 assert.throws(()=>transfer.normalize(data,["google-images"]),/INVALID_REVERSE_URL/);
});
test("35 selected images use batches of 30 followed by 5, no silent loss",()=>{
 const images=Array.from({length:35},(_,i)=>({id:"item-"+i,url:"https://example.org/preview"+i+".jpg",originalUrl:"https://example.org/original"+i+".jpg"}));
 const selected=new Set(images.map(x=>x.id));
 const first=quality.selectAuditBatch(images,selected,x=>x.id,{limit:30});
 assert.equal(first.targets.length,30);
 assert.equal(first.remaining,5);
 const second=images.map(x=>first.targets.includes(x)?{...x,originalVerificationStatus:"unverified"}:x);
 const next=quality.selectAuditBatch(second,selected,x=>x.id,{limit:30});
 assert.equal(next.targets.length,5);
 assert.equal(next.remaining,0);
});
test("2x2 evidence remains; measured original quality appears separately",()=>{
 assert.match(popup,/\["视觉",evidence\.visual\]/);
 assert.match(popup,/\["文字",evidence\.text\]/);
 assert.match(popup,/\["综合",evidence\.combined\]/);
 assert.match(popup,/\["来源",evidence\.source\]/);
 assert.match(popup,/evidence-popover-quality/);
 assert.match(gallery,/JingSouGalleryQuality\.verifiedOriginalMatches\(image\)/);
 assert.match(gallery,/for\(let offset=0;offset<snapshots\.length;offset\+=30\)/);
 assert.match(options,/reverseEngineOrder/);
});
