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
