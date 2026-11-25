import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,existsSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const server=createServer((req,res)=>{
 const pathname=new URL(req.url,"http://127.0.0.1").pathname;
 const file=resolve(root,"."+pathname);
 if(!file.startsWith(root+sep)||!existsSync(file)){res.writeHead(404).end("not found");return;}
 const ext=extname(file);
 res.writeHead(200,{"content-type":ext===".js"?"application/javascript":"text/html; charset=utf-8"});
 res.end(readFileSync(file));
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1300,height:920}});
 await page.goto(base+"/gallery.html",{waitUntil:"domcontentloaded"});
 const check=await page.evaluate(async()=>{
   // Load production modules while bypassing extension-only controller script.
   // gallery.html may log extension-API errors but this test exercises real
   // browser DOM insertion, reordering and unchanged image-node retention.
   const get=(p)=>fetch(p).then(r=>r.text());
   const source=await get("/gallery-grid-reconcile.js");
   const cross=await get("/gallery-cross-engine.js");
   (0,eval)(source+"\n"+cross);
   const grid=document.createElement("div");
   grid.id="testReconcileGrid";
   document.body.append(grid);
   const make=(id,source,size)=>({resultId:id,engineId:source,sourceEngine:source,
     url:"https://imgs.test/"+id+".jpg",width:size,height:400});
   const records=[make("one","bing-visual",800),make("two","yandex",900),
     make("three","google-lens",1000)];
   const selected=new Set();
   let made=0;
   const factory=(image)=>{
     made++;
     const card=document.createElement("div");
     card.className="item";
     const input=document.createElement("input");
     input.type="checkbox";
     const img=document.createElement("img");
     img.alt=image.resultId;
     // No external requests: the image is a real browser node with a
     // deterministic local data URI and cannot reveal test traffic.
     img.src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
     card.append(input,img);
     return card;
   };
   const module=globalThis.JingSouGridReconcile;
   const id=image=>image.resultId;
   const first=module.render(grid,records,factory,id,selected);
   const nodes=[...grid.children];
   const imageNode=grid.children[0].querySelector("img");
   const append=module.render(grid,[...records,make("four","bing-visual",1200)],factory,id,selected);
   const stable=grid.children[0]===nodes[0]&&grid.children[0].querySelector("img")===imageNode;
   selected.add("two");
   const selection=module.render(grid,[...records,make("four","bing-visual",1200)],
     factory,id,selected);
   const selectionReused=grid.children[1]===nodes[1]&&grid.children[1].querySelector("input").checked;
   const changed=[records[0],{...records[1],originalVerified:true,
      originalCandidateUrl:"https://imgs.test/full.jpg",
      verifiedOriginalUrl:"https://imgs.test/full.jpg",
      originalWidth:4000,originalHeight:3000},records[2],make("four","bing-visual",1200)];
   const replace=module.render(grid,changed,factory,id,selected);
   const replacedOnlyOne=grid.children[1]!==nodes[1]&&grid.children[0]===nodes[0]&&
      grid.children[2]===nodes[2]&&grid.children[1].querySelector("input").checked;
   const withSources=[...changed];
   withSources[2]={...changed[2],originalCandidateUrls:[
     "https://imgs.test/full-4096.jpg","https://imgs.test/full-8192.jpg"
   ]};
   const previousThird=grid.children[2];
   const candidates=module.render(grid,withSources,factory,id,selected);
   const candidateMetadataUpdated=candidates.created===1&&
     grid.children[2]!==previousThird&&grid.children[0]===nodes[0];
   const beforeReorder=new Map([...grid.children].map(n=>[n.dataset.jingsouCardKey,n]));
   const reversed=[...withSources].reverse();
   const reordered=module.render(grid,reversed,factory,id,selected);
   const keptNodes=[...grid.children].every(n=>beforeReorder.get(n.dataset.jingsouCardKey)===n);
   const filtered=module.render(grid,[withSources[1]],factory,id,selected);
   const filterCorrect=grid.children.length===1&&grid.children[0].dataset.jingsouCardKey==="two|0";
   const reset=module.render(grid,[],factory,id,selected);
   const cleared=grid.children.length===0;
   return {first,append,selection,replace,reordered,filtered,reset,
     stable,selectionReused,replacedOnlyOne,candidates,candidateMetadataUpdated,keptNodes,filterCorrect,cleared,made};
 });
 assert.equal(check.first.created,3);
 assert.equal(check.append.created,1);
 assert.equal(check.append.reused,3);
 assert.ok(check.stable,"first preview DOM/image node must survive progressive append");
 assert.equal(check.selection.reused,4);
 assert.ok(check.selectionReused,"selection checkbox must update without recreating image");
 assert.equal(check.replace.created,1);
 assert.equal(check.replace.reused,3);
 assert.ok(check.replacedOnlyOne,"only changed original verification evidence rebuilds its card");
 assert.equal(check.candidates.created,1);
 assert.ok(check.candidateMetadataUpdated,
  "new original source alternatives must refresh old verification-button closures");
 assert.equal(check.reordered.created,0);
 assert.equal(check.reordered.reused,4);
 assert.ok(check.keptNodes,"reordering must move nodes, not refetch preview content");
 assert.ok(check.filterCorrect&&check.cleared,"filtering and clearing remove stale cards safely");
 console.log("PASS v1.20 Chromium progressive DOM: append, selection, verification update, reorder and filter reuse");
 const visual=await page.evaluate(async()=>{
   const code=await(await fetch("/gallery.js")).text();
   const start=code.indexOf("function reportFirstVisibleImageReady(image,img){");
   const end=code.indexOf("\nfunction makeCard(image, index)",start);
   if(start<0||end<start)throw Error("production first visible callback not found");
   const make=Function("state","document","window","chrome","$","requestAnimationFrame",
     "let visualFirstPending=false,visualFirstRecorded=false;\n"+
     code.slice(start,end)+"\nreturn reportFirstVisibleImageReady;");
   const task={taskId:"task-visual-fixture",taskCreatedAt:Date.now()-1200};
   const requests=[],note={hidden:true,textContent:""};
   const runtime={runtime:{sendMessage:async request=>{
     requests.push(request);return {ok:true,firstVisibleReadyMs:1200};
   }}};
   const run=make(task,document,window,runtime,()=>note,requestAnimationFrame);
   const img=document.createElement("img");
   img.style.cssText="position:fixed;top:15px;left:20px;width:48px;height:48px";
   img.src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1kAAAAASUVORK5CYII=";
   document.body.append(img);
   await img.decode();
   run({engineId:"bing-visual",url:"https://secret.example/hidden"},img);
   run({engineId:"yandex",url:"https://secret.example/hidden2"},img);
   await new Promise(resolve=>setTimeout(resolve,180));
   const output={requests:[...requests],text:note.textContent,hidden:note.hidden};
   img.remove();return output;
 });
 assert.equal(visual.requests.length,1,"first visible display signal must be recorded once");
 assert.deepEqual(visual.requests[0],{
   type:"galleryFirstVisibleReady",taskId:"task-visual-fixture",engineId:"bing-visual"
 });
 assert.equal(visual.hidden,false);
 assert.match(visual.text,/首张可见图加载就绪/);
 assert.ok(!JSON.stringify(visual).includes("secret.example"));
 console.log("PASS v1.20 Chromium on-screen first image signal: loaded and visible, no raw URL leakage");
 await page.close();
}finally{
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
