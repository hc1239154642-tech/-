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
