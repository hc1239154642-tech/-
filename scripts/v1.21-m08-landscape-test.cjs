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

test("M08 actual recognition rejects delayed results after source switch",async()=>{
 const src=fs.readFileSync("popup.js","utf8"),a=src.indexOf("let localModel;"),z=src.indexOf("function analyzeVisual(",a);
 const elements=Object.fromEntries(["#recognizeImage","#recognitionResult","#recognizedZh","#recognizedEn","#recognizedOcr"].map(id=>[id,{id:id.slice(1),disabled:false,value:"",hidden:false,textContent:""}]));
 const state={dataUrl:"data:image/png;base64,A",keywordReferenceSource:"",keywordRecognitionVersion:0};
 let classifyResolve,started=false;
 const model={classify:()=>{started=true;return new Promise(resolve=>classifyResolve=resolve);}};
 const recognize=new Function("state","$","mobilenet","chrome","Image","analyzeVisual","buildBilingualKeywords","recognizeTextLocally","buildRecognitionStrategies","setStatus",src.slice(a,z)+";return recognizeImage;")(state,id=>elements[id],{load:async()=>model},{runtime:{getURL:x=>x}},class{async decode(){}},()=>({color:"green",aspect:"landscape"}),K.buildBilingualKeywords,async()=>"",()=>({}),()=>{});
 const pending=recognize();
 for(let i=0;i<20&&!started;i++)await Promise.resolve();
 assert.ok(started);
 state.dataUrl="data:image/png;base64,B";
 classifyResolve([{className:"patio"}]);assert.equal(await pending,undefined);
 assert.equal(elements["#recognizedZh"].value,"");assert.equal(elements["#recognitionResult"].hidden,true);assert.equal(elements["#recognizeImage"].disabled,false);
});
test("M08 reference change clears stale image-derived terms and OCR resources close on failure",()=>{
 const src=fs.readFileSync("popup.js","utf8");
 assert.ok(src.includes('state.keywordRecognitionVersion++;\n    $("#dualAiKeywords").value="";'));
 assert.ok(src.includes("source!==state.keywordReferenceSource"));
 assert.ok(src.includes("finally { bitmap?.close(); }"));
});

test("M08 actual batch parser supports advertised full-width separators and keeps AI term per query",()=>{
 const D=require("../dual-search.js");
 for(const sep of ["\n","\r\n","；",";","|","｜"]){
  const manual=["庭院","道路","水景"].join(sep);
  assert.deepEqual(D.splitManual(manual),["庭院","道路","水景"]);
  assert.deepEqual(D.planBatch({manual,ai:"景观总平面"}).queries,["庭院 景观总平面","道路 景观总平面","水景 景观总平面"]);
  assert.throws(()=>D.planBatch({manual,hasImage:true,ai:"植物"}),/暂不支持批量关键词/);
 }
 assert.deepEqual(D.planBatch({manual:"庭院",hasImage:true,ai:"植物"}).queries,["庭院 植物"]);
 assert.deepEqual(D.planBatch({ai:"庭院",hasImage:false}).queries,["庭院"]);
 const js=fs.readFileSync("popup.js","utf8");assert.ok(js.includes("keywordBatch?.queries||JingSouDualSearch.splitManual(value)"));
});

test("M08 material preset matrix preserves batch order, repeat safety and explicit constraints",()=>{
 const D=require("../dual-search.js");
 for(const term of ["景观总平面","道路街景","植物配置","景观剖面","铺装节点详图","景观小品","水景设计","景观效果图"])
 for(const sep of ["\n","\r\n","；",";","|","｜"])
 for(const count of [1,2,5])
 for(const ai of ["","灰色 横向构图"]){
  const manual=Array.from({length:count},(_,i)=>"庭院"+i).join(sep),augmented=K.appendDesignTerm(manual,term);
  assert.equal(K.appendDesignTerm(augmented,term),augmented);
  const plan=D.planBatch({manual:augmented,ai});
  assert.equal(plan.queries.length,count);
  assert.deepEqual(plan.queries,Array.from({length:count},(_,i)=>["庭院"+i,term,ai].filter(Boolean).join(" ")));
 }
});
