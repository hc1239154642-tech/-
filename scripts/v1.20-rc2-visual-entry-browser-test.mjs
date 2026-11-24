import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const entry=readFileSync(new URL("../adapters/visual-entry.js",import.meta.url),"utf8");
const rules=readFileSync(new URL("../adapters/upload-rules.js",import.meta.url),"utf8");
const runtime=readFileSync(new URL("../adapters/upload-runtime.js",import.meta.url),"utf8");
const browser=await chromium.launch({channel:"chromium",headless:true,args:["--no-sandbox"]});
const locales=[
 ["yandex.com","Search by image"],["yandex.ru","Поиск по картинке"],
 ["yandex.com.tr","Görselle ara"],["yandex.kz","Сурет бойынша іздеу"],
 ["yandex.by","Пошук па выяве"],["yandex.uz","Rasm orqali qidirish"],
 ["yandex.az","Şəkillə axtar"],["yandex.ge","სურათით ძიება"],
 ["yandex.md","Căutare după imagine"],["yandex.com.am","Որոնել նկարով"]
];
const context=await browser.newContext(),page=await context.newPage();
await page.route("**/*",async route=>route.fulfill({
 status:200,contentType:"text/html",body:"<!doctype html><html><head><meta charset=utf-8></head><body></body></html>"
}));
try{
 for(const [host,label] of locales){
   await page.goto("https://"+host+"/images/",{waitUntil:"domcontentloaded"});
   await page.evaluate(label=>{
     const plain=document.createElement("button");plain.id="ordinarySearch";
     plain.textContent="Search";plain.onclick=()=>document.body.dataset.wrong="1";
     const camera=document.createElement("button");camera.id="photoSearch";
     camera.setAttribute("aria-label",label);
     camera.onclick=()=>{
       document.body.dataset.camera="1";
       const file=document.createElement("input");file.type="file";file.id="cbirUpload";
       file.accept="image/png";document.body.append(file);
     };
     document.body.append(plain,camera);
   },label);
   await page.addScriptTag({content:entry});
   const result=await page.evaluate(()=>{
     const before=JingSouVisualEntry.scan("yandex-kz");
     const opened=JingSouVisualEntry.open("yandex-kz");
     const after=JingSouVisualEntry.scan("yandex-kz");
     return {before:before.status,opened:opened.opened,after:after.status,
       click:document.body.dataset.camera,wrong:document.body.dataset.wrong};
   });
   assert.deepEqual(result,{before:"button-ready",opened:true,after:"input-ready",
      click:"1",wrong:undefined},host+" must identify camera and never click generic Search");
 }
 console.log("PASS Yandex 10 regions: semantic camera recognized in English, Russian, Turkish, Kazakh, Belarusian, Uzbek, Azerbaijani, Georgian, Romanian and Armenian");

 await page.goto("https://yandex.kz/images/",{waitUntil:"domcontentloaded"});
 await page.setContent('<button id="search">普通搜索</button><input id="profilePhoto" type="file" accept="image/png" aria-label="User avatar">');
 await page.addScriptTag({content:entry});
 const safe=await page.evaluate(()=>({
   status:JingSouVisualEntry.scan("yandex-kz").status,
   clicked:JingSouVisualEntry.open("yandex-kz").opened
 }));
 assert.equal(safe.status,"not-found");
 assert.equal(safe.clicked,false);
 console.log("PASS Yandex false-positive guard: ordinary search and avatar upload rejected");

 await page.goto("https://www.pinterest.com/",{waitUntil:"domcontentloaded"});
 await page.setContent(
   '<div data-test-id="create-pin"><button id="createPin">Create Pin</button><input type="file" accept="image/png" id="createFile"></div>'+
   '<header data-test-id="search-bar"><button id="lensEntry" aria-label="Lens image search">Camera</button></header>'
 );
 await page.evaluate(()=>{
   document.querySelector("#createPin").onclick=()=>document.body.dataset.created="1";
   document.querySelector("#lensEntry").onclick=()=>{
     document.body.dataset.lens="1";
     const node=document.createElement("input");node.type="file";
     node.id="lens-file-upload";node.dataset.testId="lens-file-upload";
     node.accept="image/png";document.body.append(node);
   };
 });
 await page.addScriptTag({content:entry});
 const pin=await page.evaluate(()=>{
   const before=JingSouVisualEntry.scan("pinterest-lens");
   const opened=JingSouVisualEntry.open("pinterest-lens");
   return {before:before.status,opened:opened.opened,
     after:JingSouVisualEntry.scan("pinterest-lens").status,
     lens:document.body.dataset.lens,created:document.body.dataset.created};
 });
 assert.deepEqual(pin,{before:"button-ready",opened:true,after:"input-ready",
    lens:"1",created:undefined});
 console.log("PASS Pinterest: Lens button opens real Lens input, never Create Pin");

 await page.goto("https://www.pinterest.com/",{waitUntil:"domcontentloaded"});
 await page.setContent('<div data-test-id="create-pin"><button>Create Pin</button><input type="file" accept="image/png"></div>');
 await page.addScriptTag({content:entry});
 assert.equal(await page.evaluate(()=>JingSouVisualEntry.scan("pinterest-lens").status),"not-found");
 console.log("PASS Pinterest: creation/upload-only page is not misidentified as Lens");

 // End-to-end controlled upload on a site-origin page, using unchanged
 // production page runtime, DataTransfer, File and change event.
 await page.goto("https://yandex.com.tr/images/",{waitUntil:"domcontentloaded"});
 await page.setContent('<button id="camera" aria-label="Görselle ara">Camera</button>');
 await page.evaluate(()=>{
  document.querySelector("#camera").onclick=()=>{
    const node=document.createElement("input");node.type="file";node.id="cbirFile";
    node.accept="image/png";node.onchange=()=>document.body.dataset.uploaded=String(node.files?.length||0);
    document.body.append(node);
  };
 });
 await page.addScriptTag({content:rules});
 await page.addScriptTag({content:entry});
 await page.addScriptTag({content:runtime});
 const upload=await page.evaluate(async()=>({
   ok:await JingSouUploadRuntime.start({
     engineId:"yandex-tr",origin:location.origin,
     dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=",
     fileName:"fixture.png"
   }),
   uploaded:document.body.dataset.uploaded
 }));
 assert.equal(upload.ok,true);
 assert.equal(upload.uploaded,"1");
 console.log("PASS Yandex Turkish: real page upload runtime fills camera-triggered file input");

 await page.goto("https://www.pinterest.com/lens-search/",{waitUntil:"domcontentloaded"});
 await page.setContent('<button id="newImage" aria-label="Search a new image">Search</button><div data-test-id="create-pin"><button>Create Pin</button></div>');
 await page.evaluate(()=>{
  document.querySelector("#newImage").onclick=()=>{
    const input=document.createElement("input");input.type="file";input.accept="image/png";
    input.id="lens-file-upload";input.dataset.testId="lens-file-upload";
    input.onchange=()=>document.body.dataset.uploaded=String(input.files?.length||0);
    document.body.append(input);
  };
 });
 await page.addScriptTag({content:rules});
 await page.addScriptTag({content:entry});
 await page.addScriptTag({content:runtime});
 const pinterestUpload=await page.evaluate(async()=>({
   ok:await JingSouUploadRuntime.start({
     engineId:"pinterest-lens",origin:location.origin,
     dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=",
     fileName:"fixture.png"
   }),uploaded:document.body.dataset.uploaded
 }));
 assert.equal(pinterestUpload.ok,true);
 assert.equal(pinterestUpload.uploaded,"1");
 console.log("PASS Pinterest Lens: real page upload runtime accepts dedicated Lens input");

 // Web Components may place the camera and file control inside an open
 // shadow root; the original page-wide selector could not find either.
 await page.goto("https://yandex.kz/images/",{waitUntil:"domcontentloaded"});
 await page.setContent('<div id="component"></div>');
 await page.evaluate(()=>{
   for(let index=0;index<290;index++){
     const generic=document.createElement("button");
     generic.textContent="ordinary feed action "+index;
     generic.onclick=()=>{document.body.dataset.wrong="1";};
     document.body.append(generic);
   }
 });
 await page.evaluate(()=>{
   const root=document.querySelector("#component").attachShadow({mode:"open"});
   const avatar=document.createElement("input");avatar.type="file";
   avatar.id="profile-avatar";avatar.accept="image/jpeg";root.append(avatar);
   const camera=document.createElement("button");camera.textContent="Сурет бойынша іздеу";
   camera.setAttribute("data-testid","cbir-search");
   camera.onclick=()=>{
     document.body.dataset.cameraClicks=String(Number(document.body.dataset.cameraClicks||0)+1);
     const file=document.createElement("input");file.type="file";file.accept="image/png";file.id="cbir-image";
     file.onchange=()=>document.body.dataset.accepted=String(file.files?.length||0);
     root.append(file);
   };root.append(camera);
 });
 await page.addScriptTag({content:rules});
 await page.addScriptTag({content:entry});
 await page.addScriptTag({content:runtime});
 const shadow=await page.evaluate(async()=>({
   before:JingSouVisualEntry.scan("yandex-kz").status,
   success:await JingSouUploadRuntime.start({
     engineId:"yandex-kz",origin:location.origin,
     dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=",
     fileName:"shadow.png"
   }),
   accepted:document.body.dataset.accepted,
   cameraClicks:document.body.dataset.cameraClicks
 }));
 assert.deepEqual(shadow,{before:"button-ready",success:true,accepted:"1",cameraClicks:"1"});
 assert.equal(await page.evaluate(()=>document.body.dataset.wrong),undefined,"ordinary feed buttons must not be clicked");
 console.log("PASS Yandex open Shadow DOM: camera and proper file input found, avatar ignored, camera only clicked once");

 // If Lens input already exists, never re-click Reset / Search New Image:
 // that would close/recreate the input before File/change is dispatched.
 await page.goto("https://www.pinterest.com/lens-search/",{waitUntil:"domcontentloaded"});
 await page.setContent('<button id="reset" aria-label="Search a new image">Search a new image</button><input type="file" id="lens-file-upload" data-test-id="lens-file-upload" accept="image/png">');
 await page.evaluate(()=>{
   document.querySelector("#reset").onclick=()=>document.body.dataset.resetClicks="1";
   document.querySelector("#lens-file-upload").onchange=()=>
     document.body.dataset.accepted=String(document.querySelector("#lens-file-upload").files?.length||0);
 });
 await page.addScriptTag({content:rules});
 await page.addScriptTag({content:entry});
 await page.addScriptTag({content:runtime});
 const readyLens=await page.evaluate(async()=>({
   before:JingSouVisualEntry.scan("pinterest-lens").status,
   success:await JingSouUploadRuntime.start({
     engineId:"pinterest-lens",origin:location.origin,
     dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=",
     fileName:"ready.png"
   }),
   accepted:document.body.dataset.accepted,
   resetClicks:document.body.dataset.resetClicks
 }));
 assert.deepEqual(readyLens,{before:"input-ready",success:true,accepted:"1",resetClicks:undefined});
 console.log("PASS Pinterest ready Lens input: no duplicate new-image reset, native file/change preserved");
}finally{await context.close();await browser.close();}
