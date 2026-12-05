import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const script=readFileSync(new URL("../adapters/visual-entry.js",import.meta.url),"utf8");
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const page=await browser.newPage();
await page.route("**/*",route=>route.fulfill({status:200,contentType:"text/html",body:"<html><body></body></html>"}));
try{
 await page.goto("https://yandex.kz/images/");
 await page.setContent('<input id="unrelated" type="file" accept="image/png"><button aria-label="Поиск по картинке" id="camera">Camera</button>');
 await page.evaluate(()=>{
  window.clicks=0;
  document.querySelector("#camera").onclick=()=>{
   window.clicks++;
   const dlg=document.createElement("div");dlg.setAttribute("role","dialog");
   dlg.innerHTML='<input type="file" accept="image/png" id="modalImage">';
   document.body.append(dlg);
  };
 });
 await page.addScriptTag({content:script});
 const yandex=await page.evaluate(()=>{
  const before=JingSouVisualEntry.scan("yandex-kz").status;
  const first=JingSouVisualEntry.open("yandex-kz");
  const after=JingSouVisualEntry.scan("yandex-kz").status;
  // Drop the modal to check the same camera cannot be clicked a second time.
  document.querySelector('[role="dialog"]').remove();
  const second=JingSouVisualEntry.open("yandex-kz");
  return {before,after,reason:first.reason,reason2:second.reason,clicks:window.clicks};
 });
 assert.equal(yandex.before,"button-ready","unrelated generic file input must not mask camera");
 assert.equal(yandex.after,"input-ready");
 assert.equal(yandex.reason2,"VISUAL_ENTRY_ALREADY_CLICKED");
 assert.equal(yandex.clicks,1);
 console.log("PASS RC3.1 Yandex: unrelated input ignored, modal CBIR recognized, camera not double toggled");

 await page.goto("https://www.pinterest.com/");
 await page.setContent('<div data-test-id="create-pin"><input type="file" accept="image/png"></div><main id="shadow-holder"></main>');
 await page.evaluate(()=>{
   const host=document.querySelector("#shadow-holder");
   const root=host.attachShadow({mode:"open"});
   const button=document.createElement("button");
   button.setAttribute("aria-label","Lens image search");
   button.onclick=()=>{
     window.lensClicks=(window.lensClicks||0)+1;
     if(!root.querySelector("#lens-file-upload")){
       const input=document.createElement("input");
       input.type="file";input.accept="image/png";input.id="lens-file-upload";
       input.dataset.testId="lens-file-upload";root.append(input);
     }
   };
   root.append(button);
 });
 await page.addScriptTag({content:script});
 const pin=await page.evaluate(()=>{
  const before=JingSouVisualEntry.scan("pinterest-lens").status;
  const first=JingSouVisualEntry.open("pinterest-lens");
  const after=JingSouVisualEntry.scan("pinterest-lens").status;
  return {before,after,reason:first.reason,clicks:window.lensClicks,
    creatorFiles:document.querySelector('[data-test-id="create-pin"] input').files.length};
 });
 assert.equal(pin.before,"button-ready");
 assert.equal(pin.after,"input-ready");
 assert.equal(pin.clicks,1);
 assert.equal(pin.creatorFiles,0);
 console.log("PASS RC3.1 Pinterest: open shadow-root Lens recognized, Create Pin remains untouched");

 await page.goto("https://yandex.com/images/");
 await page.setContent('<input type="file" accept="image/png" id="avatarFile"><button style="display:none" aria-label="Search by image"></button>');
 await page.addScriptTag({content:script});
 const negative=await page.evaluate(()=>JingSouVisualEntry.scan("yandex").status);
 assert.equal(negative,"not-found");
 console.log("PASS RC3.1 negative: hidden image button and generic file cannot authorize upload");
}finally{await browser.close();}
