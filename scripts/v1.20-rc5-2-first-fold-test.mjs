import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const start=gallery.indexOf("let progressiveRenderFrame=0;");
const end=gallery.indexOf("init();",start);
assert.ok(start>=0&&end>start);
const frames=[];let count=0;
const sandbox={Number,Math,
 requestAnimationFrame:fn=>{frames.push(fn);return frames.length},
 render:()=>count++};
const helpers=vm.runInNewContext(gallery.slice(start,end)+
 "\n({scheduleProgressiveRender,previewFetchPolicy})",sandbox);
for(let i=0;i<9;i++)helpers.scheduleProgressiveRender();
assert.equal(frames.length,1,"9 bursty storage events must cause only one paint render");
assert.equal(count,0);
frames.shift()();
assert.equal(count,1);
helpers.scheduleProgressiveRender();
assert.equal(frames.length,1);
frames.shift()();
assert.equal(count,2);
const expected=[[0,"eager","high"],[1,"eager","high"],[2,"eager","auto"],
 [7,"eager","auto"],[8,"lazy","auto"],[17,"lazy","auto"],
 [18,"lazy","low"],[200,"lazy","low"]];
for(const [i,loading,fetchPriority] of expected){
 const policy=helpers.previewFetchPolicy(i,true);
 assert.equal(policy.loading,loading);
 assert.equal(policy.fetchPriority,fetchPriority);
 assert.equal(policy.decoding,"async");
}
assert.equal(helpers.previewFetchPolicy(25,false).loading,"eager");
assert.ok(gallery.includes("scheduleProgressiveRender();"));
assert.ok(gallery.includes("img.loading=fetchPolicy.loading;img.fetchPriority=fetchPolicy.fetchPriority;"));
console.log("PASS RC5.2: first-fold eager/high fetch priorities and background lazy loads are bounded");
console.log("PASS RC5.2: nine incoming progressive storage updates render in one frame");

if(process.env.PLAYWRIGHT_ENTRY){
 const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY);
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage();
  const result=await page.evaluate(code=>{
    const fn=Function(code+";return previewFetchPolicy;")();
    return [0,1,8,20].map(index=>{
      const policy=fn(index,true),img=document.createElement("img");
      img.loading=policy.loading;
      img.fetchPriority=policy.fetchPriority;
      img.decoding=policy.decoding;
      return {index,loading:img.loading,priority:img.fetchPriority,decoding:img.decoding};
    });
  },gallery.slice(gallery.indexOf("function previewFetchPolicy("),gallery.indexOf("init();",gallery.indexOf("function previewFetchPolicy("))));
  assert.deepEqual(result.map(r=>r.loading),["eager","eager","lazy","lazy"]);
  assert.deepEqual(result.map(r=>r.priority),["high","high","auto","low"]);
  console.log("PASS RC5.2 Chromium: native HTMLImageElement loading and fetchPriority policy verified");
 }finally{await browser.close();}
}
