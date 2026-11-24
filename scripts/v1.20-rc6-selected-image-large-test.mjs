import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const Prep=require("../selected-image-preparer.js");
const BugChain=require("../diagnostic-bugchain.js");
const jpeg=new Uint8Array([255,216,255,224,0,0,255,217]);
const makeFile=(bytes,mime="image/jpeg")=>{
 const data=new Uint8Array(bytes);
 data.set(jpeg.slice(0,Math.min(bytes,jpeg.length)));
 return new Blob([data],{type:mime});
};
let permitted=true,contentType="image/jpeg",payload=makeFile(1000),header=0,status=200;
const reads=[],bitmapClosed={count:0};
class Canvas{
 constructor(width,height){this.width=width;this.height=height;}
 getContext(){return {set fillStyle(x){},fillRect(){},drawImage(){}};}
 async convertToBlob(){
   return new Blob([makeFile(140000)],{type:"image/jpeg"});
 }
}
const opts={
 permissionContains:async origins=>{assert.deepEqual(origins,["https://photos.example/*"]);return permitted;},
 fetch:async(url,init)=>{
   reads.push({url,init});
   return {ok:status===200,status,headers:{get:k=>k==="content-type"?contentType:
     k==="content-length"?String(header):""},blob:async()=>payload};
 },
 createImageBitmap:async()=>({width:7600,height:4200,close(){bitmapClosed.count++;}}),
 OffscreenCanvas:Canvas,
 toDataUrl:async blob=>"data:"+blob.type+";base64,"+
   Buffer.from(await blob.arrayBuffer()).toString("base64")
};
const source="https://photos.example/work/photography.png";
let result=await Prep.prepare(source,opts);
assert.equal(result.normalized,false);
assert.equal(result.sourceBytes,1000);
assert.equal(result.size,1000);
assert.match(result.dataUrl,/^data:image\/jpeg;base64,/);
payload=makeFile(16*1024*1024);header=payload.size;
result=await Prep.prepare(source,opts);
assert.equal(result.normalized,true);
assert.equal(result.sourceBytes,payload.size);
assert.ok(result.size>0&&result.size<=5*1024*1024);
assert.equal(result.mime,"image/jpeg");
assert.ok(result.uploadWidth<=2048&&result.uploadHeight<=2048);
assert.equal(payload.size,16*1024*1024,"original source must stay untouched");
assert.equal(bitmapClosed.count,1);
assert.equal(reads.at(-1).init.credentials,"omit");
assert.equal(reads.at(-1).init.cache,"no-store");
console.log("PASS selected-image: 16MiB original generated a bounded upload-only JPEG without modifying source");

permitted=false;
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_PERMISSION_REQUIRED/);
permitted=true;
payload=makeFile(0);header=0;
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_EMPTY/);
payload=new Blob([new Uint8Array([60,104,116,109,108,62])],{type:"image/jpeg"});
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_INVALID_FORMAT/);
payload=makeFile(900);contentType="image/png";
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_MIME_MISMATCH/);
contentType="image/jpeg";header=45*1024*1024;
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_SOURCE_TOO_LARGE/);
header=0;status=403;
await assert.rejects(Prep.prepare(source,opts),/SELECTED_IMAGE_HTTP_403/);
status=200;
const wrongUrl="file:///C:/private.jpg";
await assert.rejects(Prep.prepare(wrongUrl,opts),/SELECTED_IMAGE_URL_INVALID/);
console.log("PASS selected-image: empty, fake image body, MIME mismatch, 40MiB hard bound, HTTP 403 and permission-denied all diagnosed separately");

const streamed={
 ok:true,status:200,headers:{get:k=>k==="content-type"?"image/jpeg":""},
 body:{getReader(){
  let n=0;
  return {read:async()=>({done:false,value:new Uint8Array(1024*1024).fill(n++%256)}),
    cancel:async()=>{}};
 }}
};
await assert.rejects(Prep.prepare(source,{...opts,fetch:async()=>streamed}),/SELECTED_IMAGE_SOURCE_TOO_LARGE/);
for(const code of ["SELECTED_IMAGE_EMPTY","SELECTED_IMAGE_SOURCE_TOO_LARGE",
 "SELECTED_IMAGE_INVALID_FORMAT","SELECTED_IMAGE_DECODE_FAILED",
 "SELECTED_IMAGE_MIME_MISMATCH","SELECTED_IMAGE_PERMISSION_REQUIRED"])
 assert.equal(BugChain.code(code+": URL=https://PRIVATE.test/?token=SECRET"),code);
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
assert.ok(bg.includes('"selected-image-preparer.js"'));
assert.ok(bg.includes("JingSouSelectedImageUpload.prepare(rawUrl,{"));
assert.ok(bg.includes('stage:"SELECTED_IMAGE_PREPARE_FAILED"'));
assert.ok(gallery.includes('engineId:"gallery-selected"'));
console.log("PASS selected-image: bounded chunk stream stops at 40MiB and sanitized Bug-chain receives actual error class");

if(process.env.PLAYWRIGHT_ENTRY){
 const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY);
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage();
  await page.addScriptTag({content:readFileSync(new URL("../selected-image-preparer.js",import.meta.url),"utf8")});
  const out=await page.evaluate(async()=>{
   const cv=document.createElement("canvas");cv.width=2700;cv.height=1700;
   const ctx=cv.getContext("2d");
   const pixels=ctx.createImageData(cv.width,cv.height);
   let seed=123456789;
   for(let i=0;i<pixels.data.length;i+=4){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     pixels.data[i]=seed&255;pixels.data[i+1]=(seed>>>8)&255;
     pixels.data[i+2]=(seed>>>16)&255;pixels.data[i+3]=255;
   }
   ctx.putImageData(pixels,0,0);
   const source=await new Promise(resolve=>cv.toBlob(resolve,"image/png"));
   if(!source||source.size<=5*1024*1024)throw Error("fixture too small");
   const prepared=await JingSouSelectedImageUpload.prepare("https://photos.example/hires.png",{
     permissionContains:async()=>true,
     fetch:async()=>({ok:true,headers:{get:k=>k==="content-type"?"image/png":
       k==="content-length"?String(source.size):""},blob:async()=>source}),
     toDataUrl:blob=>new Promise((resolve,reject)=>{
       const reader=new FileReader();reader.onload=()=>resolve(reader.result);
       reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
     })
   });
   const blob=await(await fetch(prepared.dataUrl)).blob();
   const decoded=await createImageBitmap(blob);
   const result={normalized:prepared.normalized,sourceBytes:prepared.sourceBytes,
     outputBytes:prepared.size,actualMime:prepared.mime,
     width:decoded.width,height:decoded.height,sourceUntouched:source.size};
   decoded.close();return result;
  });
  assert.equal(out.normalized,true);
  assert.equal(out.actualMime,"image/jpeg");
  assert.ok(out.sourceBytes>5*1024*1024);
  assert.ok(out.outputBytes<5*1024*1024);
  assert.ok(out.width<=2048&&out.height<=2048);
  assert.equal(out.sourceBytes,out.sourceUntouched);
  console.log("PASS selected-image Chromium: real high-entropy PNG decoded and converted to JPEG, then decoded again successfully");
 }finally{await browser.close();}
}
