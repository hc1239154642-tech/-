import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const unpacked=resolve(process.env.JINGSOU_UNPACKED_PATH||"");
assert.ok(process.env.JINGSOU_UNPACKED_PATH,"JINGSOU_UNPACKED_PATH is required");
const expected=process.env.JINGSOU_TEST_VERSION||"1.20.0";
const manifest=JSON.parse(readFileSync(unpacked+"/manifest.json","utf8"));
assert.equal(manifest.name,"镜搜");
assert.equal(manifest.version,expected);
assert.ok(manifest.version_name.includes("rc.4+test.")||expected==="1.19.32");
const context=await chromium.launchPersistentContext("",{
 channel:"chromium",headless:true,
 args:["--no-sandbox","--disable-dev-shm-usage",
  "--disable-extensions-except="+unpacked,"--load-extension="+unpacked]
});
const errors=[];
function observe(page,name){
 page.on("pageerror",err=>errors.push({page:name,error:err.message}));
}
try{
 const worker=context.serviceWorkers()[0]||
   await context.waitForEvent("serviceworker",{timeout:25000});
 const meta=await worker.evaluate(()=>({
   id:chrome.runtime.id,version:chrome.runtime.getManifest().version,
   workerUrl:location.href
 }));
 assert.equal(meta.version,expected);
 assert.match(meta.id,/^[a-p]{32}$/,"extension ID must come from actual unpacked Chromium installation");
 assert.match(meta.workerUrl,/^chrome-extension:\/\//);
 const origin="chrome-extension://"+meta.id;
 const settings=await context.newPage();observe(settings,"settings");
 await settings.goto(origin+"/options.html",{waitUntil:"domcontentloaded"});
 await settings.locator("#sitePalette .site-candidate").first().waitFor({timeout:18000});
 const candidateCount=await settings.locator("#sitePalette .site-candidate").count();
 assert.ok(candidateCount>=10,"built-in site candidate icons must render in real extension");
 assert.equal(await settings.locator("#addKeywordGroup").count(),1);
 const stored=await settings.evaluate(async()=>{
   const m=chrome.runtime.getManifest();
   await chrome.storage.local.set({jingsouRC1SmokeMarker:"extension-load-check"});
   const result=await chrome.storage.local.get("jingsouRC1SmokeMarker");
   return {version:m.version,value:result.jingsouRC1SmokeMarker};
 });
 assert.equal(stored.version,expected);
 assert.equal(stored.value,"extension-load-check");
 console.log("PASS installed Chromium extension: real service worker, version, storage and settings icon palette");

 const popup=await context.newPage();observe(popup,"popup");
 await popup.goto(origin+"/popup.html",{waitUntil:"domcontentloaded"});
 assert.equal(await popup.locator("body").count(),1);
 await popup.waitForTimeout(450);
 console.log("PASS installed Chromium extension: original popup HTML loads");

 const diagnostics=await context.newPage();observe(diagnostics,"diagnostics");
 await diagnostics.goto(origin+"/diagnostics.html",{waitUntil:"domcontentloaded"});
 await diagnostics.locator("#exportBugChain").waitFor({timeout:12000});
 await diagnostics.locator("#bugChainList").waitFor();
 assert.equal(await diagnostics.locator("#bugTaskFilter").count(),1);
 console.log("PASS installed Chromium extension: diagnostic panel and bug-chain export load");

 const taskId="rc1-smoke-gallery-001";
 const tiny="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=";
 await settings.evaluate(async({taskId,tiny})=>{
   const now=Date.now();
   await chrome.storage.local.set({
    ["galleryTask:"+taskId]:{
      taskId,createdAt:now,updatedAt:now,running:false,
      engineCategory:"reverse",engineStatuses:{
        "bing-visual":{name:"Bing Visual",status:"done",count:1}
      },
      images:[{resultId:"bing-visual:rc1",engineId:"bing-visual",
        sourceEngine:"Bing Visual",url:tiny,width:320,height:240,
        originalUrl:"",originalCandidateUrl:""}],
      pageTitle:"RC1 smoke test"
    }
   });
 },{taskId,tiny});
 const gallery=await context.newPage();observe(gallery,"gallery");
 await gallery.goto(origin+"/gallery.html?task="+taskId,{waitUntil:"domcontentloaded"});
 await gallery.waitForTimeout(1000);
 const galleryDebug=await gallery.evaluate(async(taskId)=>{
   const key="galleryTask:"+taskId;
   const task=await chrome.storage.local.get(key);
   return {
     exists:Boolean(task[key]),storedImages:task[key]?.images?.length,
     summary:document.querySelector("#summary")?.textContent,
     gridItems:document.querySelectorAll("#grid .item").length,
     gridCards:document.querySelector("#grid")?.children?.length,
     visibleBody:(document.body?.innerText||"").slice(0,600)
   };
 },taskId);
 console.log("INSTALLED_GALLERY_DIAGNOSTIC",JSON.stringify({
   ...galleryDebug,pageErrors:errors.filter(item=>item.page==="gallery")}));
 await gallery.locator("#grid .item").first().waitFor({timeout:12000,state:"attached"});
 const cards=await gallery.locator("#grid .item").count();
 assert.equal(cards,1);
 assert.equal(await gallery.locator("#exportCurrentBugChain").count(),1);
 assert.equal(await gallery.locator("#sameSourceView").count(),1);
 assert.match((await gallery.locator("#previewVersion").textContent())||"",/1\.20\.0|1\.19\.32/);
 console.log("PASS installed Chromium extension: bundled gallery renders a task, quality controls and bug-chain entry");

 // Run the actual RC2 gallery controller and real DOM in a side-loaded MV3
 // extension. Only the remote image response is controlled, not the UI code.
 if(expected==="1.20.0"){
   const hdTask="rc2-hd-progress-smoke-001";
   await settings.evaluate(async({hdTask,tiny})=>{
     const now=Date.now();
     await chrome.storage.local.set({["galleryTask:"+hdTask]:{
       taskId:hdTask,createdAt:now,updatedAt:now,running:false,
       engineCategory:"reverse",engineStatuses:{"bing-visual":{name:"Bing Visual",status:"done",count:4}},
       images:[1,2,3,4].map(i=>({
         resultId:"bing-visual:hd-"+i,engineId:"bing-visual",sourceEngine:"Bing Visual",
         url:tiny,width:320+i,height:240+i,
         originalCandidateUrl:"https://images.fixture.test/original-"+i+".jpg",
         originalCandidateUrls:["https://images.fixture.test/original-"+i+".jpg"]
       })),
       pageTitle:"RC2 original verification progress smoke"
     }});
   },{hdTask,tiny});
   const hdGallery=await context.newPage();observe(hdGallery,"hd-progress");
   await hdGallery.goto(origin+"/gallery.html?task="+hdTask,{waitUntil:"domcontentloaded"});
   await hdGallery.locator("#grid .item").first().waitFor({timeout:12000});
   assert.equal(await hdGallery.locator("#grid .item").count(),4);
   await hdGallery.evaluate(()=>{
     // Deterministic delayed responses prove intermediate percentages while
     // the production sidebar callback and DOM keep running unchanged.
     JingSouGalleryQuality.verifyCandidates=async image=>{
       const n=Number(String(image.resultId).split("-").pop());
       await new Promise(resolve=>setTimeout(resolve,[0,550,1250,1450,450][n]));
       const statuses=["","verified-large","verified-below-threshold","no-original","unverified"];
       const status=statuses[n];
       return {status,url:image.originalCandidateUrl,
         width:n===1?4000:1200,height:n===1?3000:800,
         attempted:status==="no-original"?0:1,failed:status==="unverified"?1:0};
     };
   });
   await hdGallery.locator("#verifyHighResolution").click();
   const panel=hdGallery.locator("#highResolutionProgress");
   await panel.waitFor({state:"visible",timeout:4000});
   assert.match(await hdGallery.locator("#highResolutionProgressCount").textContent(),/0\/4 · 0%/);
   await hdGallery.waitForFunction(()=>{
     const bar=document.querySelector("#highResolutionProgressBar");
     return bar&&bar.value>0&&bar.value<100;
   },{timeout:4500});
   const partial=await hdGallery.locator("#highResolutionProgressBar").evaluate(el=>el.value);
   assert.ok(partial>0&&partial<100,"visible progress must update before all images finish");
   await hdGallery.waitForFunction(()=>
     document.querySelector("#highResolutionProgress")?.dataset.phase==="done",{timeout:9000});
   const state=await hdGallery.evaluate(()=>({
     value:document.querySelector("#highResolutionProgressBar")?.value,
     count:document.querySelector("#highResolutionProgressCount")?.textContent,
     details:document.querySelector("#highResolutionProgressDetails")?.textContent,
     phase:document.querySelector("#highResolutionProgress")?.dataset.phase,
     disabled:document.querySelector("#verifyHighResolution")?.disabled
   }));
   assert.equal(state.value,100);
   assert.equal(state.phase,"done");
   assert.equal(state.count,"4/4 · 100%");
   assert.match(state.details,/≥4MP 1/);
   assert.match(state.details,/未达4MP 1/);
   assert.match(state.details,/无法核验 1/);
   assert.equal(state.disabled,false);
   console.log("PASS installed Chromium RC2 gallery: actual progress bar visible 0% → partial → 100%, counts and button restored");
   // Per-image '核验' uses the same real progress panel but reports 1 target.
   await hdGallery.evaluate(()=>{
     JingSouGalleryQuality.verifyCandidates=async image=>{
       await new Promise(resolve=>setTimeout(resolve,220));
       return {status:"verified-large",url:image.originalCandidateUrl,
         width:4200,height:3000,attempted:1,failed:0};
     };
   });
   await hdGallery.locator("#grid .item .verify-original-button").first().click();
   await hdGallery.waitForFunction(()=>
     document.querySelector("#highResolutionProgress")?.dataset.phase==="done"&&
     document.querySelector("#highResolutionProgressCount")?.textContent==="1/1 · 100%",
     null,{timeout:7000});
   const single=await hdGallery.evaluate(()=>({
     percent:document.querySelector("#highResolutionProgressBar")?.value,
     details:document.querySelector("#highResolutionProgressDetails")?.textContent,
     buttonDisabled:document.querySelector("#verifyHighResolution")?.disabled
   }));
   assert.equal(single.percent,100);
   assert.match(single.details,/≥4MP 1/);
   assert.equal(single.buttonDisabled,false);
   console.log("PASS installed Chromium RC2 gallery: single image verification uses 0/1 → 1/1 real progress");
   await hdGallery.close();
 }


 if(errors.length)throw Error("extension page runtime errors: "+JSON.stringify(errors.slice(0,8)));
 console.log("PASS v1.20 RC installed-extension smoke: 0 unhandled page errors");
}finally{
 await context.close();
}
