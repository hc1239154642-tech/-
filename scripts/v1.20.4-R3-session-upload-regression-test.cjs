const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const dialogSource=fs.readFileSync("gallery-keyword-second-search.js","utf8");
const model=require("../gallery-keyword-engine-selection.js");
const bg=fs.readFileSync("background.js","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const catalog=[{id:"a",name:"A",category:"keyword",groupPath:"A"},{id:"b",name:"B",category:"design",groupPath:"B"}];
const settings={enabled:{keyword:["a"],design:["b"]},keywordGroups:["A","B"]};
function fixture(getSettings=async()=>settings,send=async()=>({ok:true})){
 const nodes=new Map(),root={},messages=[];
 function element(){
  return {children:[],events:{},value:"",hidden:false,disabled:false,open:false,style:{},dataset:{},
    classList:{toggle(){}},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},
    get options(){return this.children},removeAttribute(k){delete this[k]},addEventListener(k,f){this.events[k]=f},
    querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false;this.events.close?.({})}};
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const document={getElementById:get,createElement:element,addEventListener(k,f){if(k==="DOMContentLoaded")f();}};
 const chrome={storage:{local:{get:getSettings}},runtime:{sendMessage:async payload=>{messages.push(payload);return send(payload);}}};
 new Function("globalThis","document","chrome","Image","DEFAULT_ENABLED","JingSouKeywordEngineSelection","setTimeout",dialogSource)
 (root,document,chrome,class{async decode(){}},{keyword:[],design:[]},model,fn=>fn());
 return {api:root.JingSouGalleryKeywordSecond,get,messages,click:id=>get(id).events.click?.({})};
}
test("pending reference blocks accidental text-only and duplicate submission",async()=>{
 const d=deferred(),out=deferred(),f=fixture(undefined,()=>out.promise);
 const opening=f.api.open({url:"a",title:"query"},{engines:catalog,readImage:()=>d.promise});
 await flush();assert.equal(f.get("galleryKeywordSubmit").disabled,true);
 f.click("galleryKeywordSubmit");assert.equal(f.messages.length,0);
 d.resolve("data:image/png;base64,AA");await opening;
 assert.equal(f.get("galleryKeywordSubmit").disabled,false);
 f.click("galleryKeywordSubmit");f.click("galleryKeywordSubmit");
 assert.equal(f.messages.length,1);assert.equal(f.messages[0].sourceImage,"data:image/png;base64,AA");
 out.resolve({ok:true});await flush();assert.equal(f.get("galleryKeywordDialog").open,false);
});
test("remove reference before site config arrives preserves choices and starts text-only",async()=>{
 const settingsGate=deferred(),f=fixture(()=>settingsGate.promise);
 let reads=0;
 const opening=f.api.open({url:"a",title:"query"},{engines:catalog,readImage:async()=>{reads++;return "data:image/png;base64,AA";}});
 f.click("galleryKeywordRemoveImage");assert.equal(f.get("galleryKeywordSubmit").disabled,true);
 settingsGate.resolve(settings);await opening;
 assert.equal(reads,0);assert.equal(f.get("galleryKeywordSubmit").disabled,false);
 f.click("galleryKeywordSubmit");await flush();
 assert.equal(f.messages[0].sourceImage,"");assert.deepEqual(f.messages[0].engines.map(x=>x.id),["a","b"]);
});
test("close/reopen rejects stale config and image completion",async()=>{
 const old=deferred(),f=fixture();let calls=0;
 const first=f.api.open({url:"old",title:"old"},{engines:catalog,readImage:()=>old.promise});await flush();
 f.api.close();
 await f.api.open({url:"new",title:"new"},{engines:catalog,readImage:async()=>{calls++;return "data:image/png;base64,BB";}});
 old.resolve("data:image/png;base64,AA");await first;
 assert.equal(calls,1);assert.equal(f.get("galleryKeywordImage").src,"data:image/png;base64,BB");
 f.click("galleryKeywordSubmit");await flush();assert.equal(f.messages[0].value,"new");
});
test("late response to closed dialog does not close next session",async()=>{
 const old=deferred(),f=fixture(undefined,()=>old.promise);
 await f.api.open({url:"old",title:"old"},{engines:catalog,readImage:async()=>"data:image/png;base64,AA"});
 f.click("galleryKeywordSubmit");f.api.close();
 await f.api.open({url:"new",title:"new"},{engines:catalog,readImage:async()=>"data:image/png;base64,BB"});
 old.resolve({ok:true});await flush();
 assert.equal(f.get("galleryKeywordDialog").open,true);
 assert.equal(f.get("galleryKeywordImage").src,"data:image/png;base64,BB");
});
test("trusted upload expression selects Lens input, rejects wrong or ambiguous inputs",()=>{
 const a=bg.indexOf("expression: "+String.fromCharCode(96)+"(() => {",bg.indexOf("async function setTrustedFileInput("));
 const b=bg.indexOf(String.fromCharCode(96)+",\n        returnByValue: false",a);
 assert.ok(a>=0&&b>a);
 const build=new Function("engineId","return "+bg.slice(a+"expression: ".length,b+1));
 const input=(id,name,accept,disabled=false)=>({id,name,className:"",disabled,getAttribute:k=>k==="accept"?accept:"",hasAttribute:()=>false,closest:()=>null});
 const run=(nodes,id)=>new Function("document","return "+build(id))({querySelectorAll:q=>q==="*"?[]:nodes});
 const avatar=input("avatar","profile","image/*"),lens=input("","encoded_image","image/*"),doc=input("doc","attachment","application/pdf");
 assert.equal(run([avatar,doc,lens],"google-lens-fr"),lens);
 assert.equal(run([avatar,doc],"google-lens"),null);
 assert.equal(run([lens,input("lens-2","encoded_image","image/*")],"google-lens"),null);
 assert.equal(run([input("sbi","image","image/*",true)],"bing-visual"),null);
});
test("route guards on first search, retry, batch; merged gallery category and box cancellation",()=>{
 assert.equal((bg.match(/await waitForProviderReadiness\(/g)||[]).length,3);
 assert.equal((bg.match(/waitForPinterestLensResults\([^,\n]+, 25000,engine\)/g)||[]).length,1);
 const P=require("../adapters/provider-readiness.js");
 for(const mode of ["live","retry","batch"])assert.equal(P.plan({engine:{id:"pinterest-lens",category:"reverse"},capability:{family:"pinterest",trustedUpload:false},local:true,mode}).timeoutMs,25000);
 assert.ok(bg.includes('stage:"UPLOAD_HANDOFF_ATTEMPTED"'));
 assert.ok(gallery.includes('textTask?["keyword","design"].includes(engine.category)'));
 assert.ok(popup.includes('filter(id=>!visibleIds.has(id))'));
 assert.ok(popup.includes('if(ev?.type==="pointercancel")'));
});
