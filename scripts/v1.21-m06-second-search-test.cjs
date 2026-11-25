const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const bg=fs.readFileSync("background.js","utf8"),dialog=fs.readFileSync("gallery-keyword-second-search.js","utf8"),gallery=fs.readFileSync("gallery.js","utf8");
function wrapper(runLiveSearch){
 const a=bg.indexOf("const activeLiveSearches = new Map();"),z=bg.indexOf("async function ensureKeywordResultRoute",a);
 assert.ok(a>=0&&z>a);
 return new Function("runLiveSearch",bg.slice(a,z)+";return liveCollectSearches;")(runLiveSearch);
}
const args=[[{id:"bing-images"}],"trees","search","",false,true,[],"trees",null];
test("M06 early open acknowledgement resolves only after confirmed gallery; ordinary callers await final result",async()=>{
 let launch,finish,calls=0;
 const fn=wrapper((...all)=>{calls++;launch=all.at(-1);return new Promise(r=>finish=r);});
 const first=fn(...args,{ackOnOpen:true}),second=fn(...args,{ackOnOpen:true}),full=fn(...args);
 let opened=false,done=false;first.then(()=>opened=true);full.then(()=>done=true);
 await Promise.resolve();assert.equal(opened,false);assert.equal(done,false);assert.equal(calls,1);assert.equal(first,second);
 launch({taskId:"a",galleryTabId:7,opened:true,running:true});
 assert.deepEqual(await first,{taskId:"a",galleryTabId:7,opened:true,running:true});
 assert.equal(done,false);finish({taskId:"a",count:8});assert.deepEqual(await full,{taskId:"a",count:8});
});
test("M06 launch failure is rejected without false acknowledgement and dedup lease is released",async()=>{
 let calls=0;
 const fn=wrapper(async()=>{calls++;throw Error("TAB_CREATE_FAILED");});
 await assert.rejects(fn(...args,{ackOnOpen:true}),/TAB_CREATE_FAILED/);
 await Promise.resolve();await Promise.resolve();
 await assert.rejects(fn(...args,{ackOnOpen:true}),/TAB_CREATE_FAILED/);assert.equal(calls,2);
});
test("M06 actual wiring: only verified open ack closes dialog; failure after open is recorded",()=>{
 assert.ok(bg.includes('onOpened({taskId,galleryTabId:galleryTab.id,opened:true,running:true})'));
 assert.ok(bg.indexOf("await writeGalleryTask(resultData, true)")<bg.indexOf("onOpened({taskId"));
 assert.ok(bg.includes('taskFailure:"LIVE_SEARCH_INTERRUPTED"'));
 assert.ok(dialog.includes('ackOnOpen:true'));
 assert.ok(dialog.includes('if(confirmed)close()'));
 assert.ok(dialog.includes('if(!opened||submitting)return;'));
 assert.ok(gallery.includes("if(selected.length>1)"));
 assert.ok(gallery.includes("参考图片载入状态见弹窗"));
});

test("M06 separate explicit launches do not reuse another gallery's dedup lease",async()=>{
 let calls=0;const controls=[];
 const fn=wrapper((...all)=>{calls++;const opened=all.at(-1);return new Promise(resolve=>controls.push({opened,resolve}));});
 const a=fn(...args,{ackOnOpen:true,launchKey:"a"}),a2=fn(...args,{ackOnOpen:true,launchKey:"a"}),b=fn(...args,{ackOnOpen:true,launchKey:"b"});
 assert.equal(calls,2);assert.equal(a,a2);
 controls[0].opened({taskId:"a"});controls[1].opened({taskId:"b"});
 assert.equal((await a).taskId,"a");assert.equal((await b).taskId,"b");
 controls.forEach((c,i)=>c.resolve({taskId:String(i)}));
});
test("M06 failed tab launch removes only its pending task and restores latest prior alias",async()=>{
 const a=bg.indexOf("let livePublishQueue=Promise.resolve();"),z=bg.indexOf("// Explicit recovery:",a);
 let data={"galleryTask:old":{taskId:"old",images:[1]},extractedImages:{taskId:"old",images:[0]}};
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,data[k]])),set:async v=>Object.assign(data,v),remove:async keys=>{for(const k of Array.isArray(keys)?keys:[keys])delete data[k];}};
 const env=new Function("chrome",bg.slice(a,z)+";return {writeGalleryTask,rollbackPendingGallery};")({storage:{local:storage}});
 const previous=await env.writeGalleryTask({taskId:"pending",images:[]},true);
 await env.rollbackPendingGallery("pending",previous);
 assert.deepEqual(data.extractedImages,{taskId:"old",images:[1]});assert.equal(data["galleryTask:pending"],undefined);
 const prior=await env.writeGalleryTask({taskId:"pending2"},true);
 await env.writeGalleryTask({taskId:"new"},true);
 await env.rollbackPendingGallery("pending2",prior);assert.equal(data.extractedImages.taskId,"new");
});
test("M06 retry is bound to original group input, not selected result, and task switch prevents dispatch",async()=>{
 const a=gallery.indexOf("async function galleryRetryValue("),z=gallery.indexOf("function galleryEngineIcon",a);
 const state={taskId:"a",engineCategory:"reverse",searchValue:"https://img.test/original",sourceImage:"data:image/png;base64,AA",images:[{url:"https://img.test/selected"}]};
 const messages=[];let release;const elements={};
 const env=new Function("state","$","chrome","isCustomReverseEngine","openEnginePage","readGalleryImage","asGalleryUploadEngine","alert",gallery.slice(a,z)+";return {retryEngine,galleryRetryValue};")(state,key=>elements[key]??(elements[key]={}),{runtime:{sendMessage:async m=>{messages.push(m);return {ok:true,count:2};}}},()=>false,()=>{},async()=>new Promise(r=>release=r),e=>e,()=>{});
 await env.retryEngine({id:"bing-visual",mode:"url"});assert.equal(messages[0].taskId,"a");assert.equal(messages[0].value,state.searchValue);
 await env.retryEngine({id:"pinterest-lens",mode:"assist"});assert.equal(messages[1].value,state.sourceImage);
 state.sourceImage="";const work=env.retryEngine({id:"pinterest-lens",mode:"assist"});state.taskId="b";release("data:image/png;base64,BB");await work;
 assert.equal(messages.length,2);
});

const selection=require("../gallery-keyword-engine-selection.js");
test("M06 category-scoped configuration rejects duplicate IDs, malformed entries and preserves explicit empty settings",()=>{
 const a={id:"a",name:"A",category:"keyword"},b={id:"b",name:"B",category:"design"},reverse={id:"r",name:"R",category:"reverse"};
 const catalog=selection.prepareCatalog([a,b,reverse],[null,{...a,name:"shadow"},{...reverse,category:"keyword"},{id:"c",name:"C",category:"design"},{id:"c",name:"duplicate",category:"keyword"},{id:"invalid"}]);
 assert.deepEqual(catalog.map(e=>e.id),["a","b","c"]);assert.equal(catalog[0],a);
 let count=0;
 for(const keyword of [undefined,[],["a"],["b","c"],"a",null])for(const design of [undefined,[],["b"],["a"],["c"],"c"]){
  const enabled=selection.enabledForCatalog(catalog,{keyword,design},{keyword:["a"],design:["b"]});
  assert.equal(enabled.has("a"),Array.isArray(keyword)?keyword.includes("a"):true);
  assert.equal(enabled.has("b"),Array.isArray(design)?design.includes("b"):true);
  assert.equal(enabled.has("c"),Array.isArray(design)&&design.includes("c"));count++;
 }
 assert.equal(count,36);
});
function fakeDialog(saved,send){
 class Node{
  constructor(tag="div"){this.tag=tag;this.children=[];this.events={};this.dataset={};this.style={};this.classList={toggle(){}};this.hidden=true;this.disabled=false;this.value="";this.open=false;}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(){this.children=[];}
  get options(){return this.children;}
  addEventListener(k,f){(this.events[k]??=[]).push(f);}
  emit(k,event={}){for(const f of this.events[k]||[])f({target:this,preventDefault(){},...event});}
  querySelectorAll(q){const all=this.children.flatMap(n=>[n,...n.querySelectorAll("*")]);return q==="*"?all:all.filter(n=>q==="input[type=checkbox]"?n.type==="checkbox":n.className==="gallery-keyword-engine");}
  closest(){return this.parent;}
  removeAttribute(k){delete this[k];}
  showModal(){this.open=true;}
  close(){this.open=false;this.emit("close");}
 }
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
 const doc={getElementById:get,createElement:t=>new Node(t),addEventListener:(k,fn)=>fn()};
 const root={},chrome={storage:{local:{get:()=>saved}},runtime:{sendMessage:send}};
 let serial=0;
 new Function("globalThis","document","window","chrome","crypto","Image","JingSouKeywordEngineSelection","DEFAULT_ENABLED","setTimeout",dialog)(root,doc,{addEventListener(){},removeEventListener(){}},chrome,{randomUUID:()=>String(++serial)},class{async decode(){}},selection,{keyword:["a"],design:[]},fn=>fn());
 return {api:root.JingSouGalleryKeywordSecond,get};
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
test("M06 real dialog controller: remove pending reference, reject false ACK and close only on confirmed new gallery",async()=>{
 let config,reply,reads=0;const messages=[];
 const {api,get}=fakeDialog(new Promise(r=>config=r),m=>{messages.push(m);return new Promise(r=>reply=r);});
 const run=api.open({url:"https://img.test/a",title:"trees"},{readImage:async()=>{reads++;return "data:image/png;base64,AA";},engines:[{id:"a",name:"A",category:"keyword"}]});
 get("galleryKeywordRemoveImage").emit("click");config({enabled:{keyword:["a"]}});await run;
 assert.equal(reads,0);assert.equal(get("galleryKeywordSubmit").disabled,false);
 get("galleryKeywordSubmit").emit("click");assert.equal(get("galleryKeywordGroup").disabled,true);
 get("galleryKeywordClearGroup").emit("click");reply({ok:true});await flush();
 assert.equal(get("galleryKeywordDialog").open,true);assert.equal(get("galleryKeywordSubmit").disabled,false);
 get("galleryKeywordSubmit").emit("click");assert.equal(messages.length,2);assert.equal(messages[1].sourceImage,"");assert.deepEqual(messages[1].engines.map(e=>e.id),["a"]);
 reply({ok:true,opened:true,taskId:"new",galleryTabId:12});await flush();assert.equal(get("galleryKeywordDialog").open,false);
});
test("M06 late reference decode from closed draft never repopulates reopened draft",async()=>{
 let resolveOld;const {api,get}=fakeDialog(Promise.resolve({enabled:{keyword:["a"]}}),async()=>({}));
 const engines=[{id:"a",name:"A",category:"keyword"}];
 const first=api.open({url:"https://img.test/a",title:"old"},{engines,readImage:()=>new Promise(r=>resolveOld=r)});
 await flush();api.close();
 await api.open({url:"https://img.test/b",title:"new"},{engines,readImage:async()=>{throw Error("offline");}});
 resolveOld("data:image/png;base64,AA");await first;
 assert.equal(get("galleryKeywordImage").hidden,true);assert.equal(get("galleryKeywordQuery").value,"new");assert.equal(get("galleryKeywordSubmit").disabled,false);
});
