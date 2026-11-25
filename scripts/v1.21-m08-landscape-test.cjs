const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const K=require("../keyword-map.js");
test("M08 grounded landscape labels are translated without fabricating style",()=>{
 for(const [label,expected] of [["patio, terrace","庭院"],["gazebo","亭廊构筑物"],["fountain","水景"],["bridge","桥梁"],["park bench","景观座椅"],["stone wall","石墙"],["garden","花园"],["walkway","步道"],["lawn","草坪"]]){
  const result=K.buildBilingualKeywords([{className:label}],{color:"green",aspect:"landscape"});
  assert.ok(result.zh.includes(expected));assert.ok(!result.zh.includes("新中式"));assert.ok(result.en.includes(label.split(",")[0]));
 }
});
test("M08 malformed or missing recognition metadata does not invent visual evidence",()=>{
 for(const input of [null,{},[null,{}, {className:5}]]){
  const result=K.buildBilingualKeywords(input,{color:"bad",aspect:"bad"});assert.deepEqual(result,{en:[],zh:["图片主体","视觉参考"]});
 }
 const legacy=K.buildBilingualKeywords([{className:"cat"}],{color:"blue",aspect:"portrait"});
 assert.ok(legacy.zh.includes("猫"));assert.ok(legacy.zh.includes("蓝色"));
});
test("M08 manual material intent preserves and augments every batch query",()=>{
 for(const separator of ["\n","；",";","|","｜"]){
  const input=["现代庭院","道路节点","景观总平面"].join(separator);
  const result=K.appendDesignTerm(input,"景观总平面");
  assert.equal(result,["现代庭院 景观总平面","道路节点 景观总平面","景观总平面"].join(separator));
  assert.equal(K.appendDesignTerm(result,"景观总平面"),result);
 }
 assert.equal(K.appendDesignTerm("","植物配置"),"植物配置");
});
test("M08 actual recognition click uses image source and manual shortcuts use existing keyword panel",()=>{
 const js=fs.readFileSync("popup.js","utf8"),html=fs.readFileSync("popup.html","utf8");
 assert.ok(js.includes('$("#recognizeImage").addEventListener("click", () => recognizeImage());'));
 assert.ok(js.includes("JingSouDesignKeywords.appendDesignTerm(input.value,term)"));
 for(const term of ["SketchUp 模型","CAD 图纸","景观设计案例","景观总平面","道路街景","植物配置","景观剖面","铺装节点详图","景观小品","水景设计","景观效果图"])assert.ok(html.includes('data-design-term="'+term+'"'));
});
