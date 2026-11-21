import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
assert.ok(!/snapshot = await inspectCollectorSnapshot\(workerTab\.id, engine\)/.test(bg),"unbound snapshot assignment must not abort sequential collector");
assert.ok(!/stage = "COLLECTING";\s*const outcome=/.test(bg),"unbound stage must not abort sequential collector");
const required=[
  "async function sequentialCollectSearches(",
  "async function collectBatchImage(",
  "async function liveCollectSearches(",
  "async function retryLiveEngine("
];
const ranges=required.map((name,i)=>{
 const start=bg.indexOf(name);
 assert.ok(start>=0,name);
 let end=bg.length;
 for(const other of required)if(other!==name){
  const pos=bg.indexOf(other,start+name.length);
  if(pos>start&&pos<end)end=pos;
 }
 return bg.slice(start,end);
});
for(const [i,kind] of ["sequential","batch","live","retry"].entries()){
  assert.ok(ranges[i].includes("JingSouSearchContinuation.collect("),kind+" must share pagination engine");
  assert.ok(ranges[i].includes("maxPages:5"),kind+" must have 5 page cap");
}
const start=bg.indexOf("async function advanceSearchResultContent(");
const end=bg.indexOf("\nfunction createSearchPageAPI(",start);
assert.ok(start>0&&end>start);
const hosts=[
  ["bing-images","keyword","https://www.bing.com/images/search?q=buildings","www.bing.com"],
  ["yandex-images","keyword","https://yandex.com/images/search?text=forest","yandex.com"],
  ["flickr","keyword","https://www.flickr.com/search/?text=buildings","www.flickr.com"],
  ["pinterest","keyword","https://in.pinterest.com/search/pins/?q=forest","in.pinterest.com"],
  ["pinterest-lens","reverse","https://www.pinterest.com/lens-search/","in.pinterest.com"],
  ["lenso","reverse","https://lenso.ai/zh/results/record123","lenso.ai"]
];
for(const [id,category,url,hostname] of hosts){
 let called=false,scrolls=0;
 const location=new URL(url);
 const root={
  scrollTop:0,clientHeight:700,scrollHeight:3500,
  dispatchEvent:()=>{scrolls++;}
 };
 const document={
  scrollingElement:root,documentElement:root,
  body:{innerText:"results"},
  querySelectorAll(selector){
   if(selector.startsWith("button"))return [];
   if(selector.startsWith("main"))return [];
   if(selector.includes("img"))return Array.from({length:10},()=>({}));
   return Array.from({length:5},()=>({}));
  }
 };
 const chrome={scripting:{async executeScript({func,args}){
  assert.equal(args[0],id);
  called=true;
  return [{result:await func(...args)}];
 }}};
 const context=vm.createContext({chrome,URL,document,location,innerHeight:700,
   getComputedStyle:()=>({overflowY:"auto",display:"block",visibility:"visible"}),
   Event:class{constructor(){}},
   setTimeout(cb){cb();}
 });
 vm.runInContext(bg.slice(start,end),context);
 const result=await context.advanceSearchResultContent(1,{
   id,category,template:"https://"+hostname+"/search?q={query}",
   home:"https://"+hostname+"/"
 });
 assert.equal(called,true,id+" must call safe dynamic adapter");
 assert.ok(scrolls>0,id+" result scroll must be triggered");
 assert.notEqual(result.reason,"ENGINE_NOT_SUPPORTED",id);
 assert.notEqual(result.reason,"NOT_SEARCH_RESULT_PAGE",id);
}
const uploadUrl=new URL("https://lenso.ai/zh");
let clicked=false;
const noOpChrome={scripting:{async executeScript({func,args}){
 const context=vm.createContext({location:uploadUrl,document:{},getComputedStyle:()=>({})});
 return [{result:await vm.runInContext("("+func.toString()+")",context)(...args)}];
}}};
const noOp=vm.createContext({chrome:noOpChrome,URL});
vm.runInContext(bg.slice(start,end),noOp);
const blocked=await noOp.advanceSearchResultContent(1,{id:"lenso",category:"reverse",home:"https://lenso.ai/zh"});
assert.equal(blocked.reason,"NOT_SEARCH_RESULT_PAGE");
console.log("PASS P0: live, retry, sequential and batch all invoke continuation; configured keyword/design/reverse engines scroll only results");
