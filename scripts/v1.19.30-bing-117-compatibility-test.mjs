import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("background.js","utf8");
const a=source.indexOf("async function waitForVisualSearchResults(");
const b=source.indexOf("\nasync function runConcurrent(",a);
assert.ok(a>0&&b>a,"Bing visual search ready gate exists");
const waitCode=source.slice(a,b);
const bing="https://www.bing.com/search?q=%E4%BF%9D%E5%88%A9%E7%86%99%E5%9B%AD&bcid=T8fk9TOFT54KAJS9B2OqatUKYqrwYjhrkzU&FORM=SBIIRP&hq=1";
const engine={id:"bing-visual",name:"Bing 视觉搜索"};
const initial="https://www.bing.com/images";
async function scenario({url,images,uploadStartUrl=initial,otherEngine=false}){
 let now=0,collectorCalls=0;
 const FakeDate={now:()=>{now+=1300;return now;}};
 const ctx=vm.createContext({
  Date:FakeDate,Promise,URL,Error,console,
  setTimeout:fn=>{fn();},
  inspectVisualSearchResults:()=>{},
  executeReadAfterNavigation:async (_tab,operation)=>operation(),
  async collectImagesFromTab(_tab,_engine,opts){
   collectorCalls++;
   assert.equal(opts.primeScroll,false);
   return images;
  },
  chrome:{
   tabs:{get:async()=>({url})},
   scripting:{executeScript:async()=>[{result:{ready:false,imageSearchRoute:false,url:"https://www.bing.com/search",imageCount:0}}]}
  }
 });
 vm.runInContext(waitCode,ctx);
 const selected=otherEngine?{id:"yandex-ru",name:"Yandex"}:engine;
 let result=null,error=null;
 try{result=await ctx.waitForVisualSearchResults(4,selected,8500,uploadStartUrl);}
 catch(e){error=e;}
 return {result,error,collectorCalls};
}
const success=await scenario({url:bing,images:[
 {url:"https://static.example.com/a.jpg"},
 {url:"https://static.example.com/b.jpg"}
]});
assert.equal(success.error,null);
assert.equal(success.result.ready,true);
assert.equal(success.result.legacyBingResultFallback,true);
assert.equal(success.result.parsed,2);
const single=await scenario({url:bing,images:[{url:"https://static.example.com/only-result.jpg"}]});
assert.equal(single.error,null,"one actual post-upload image must pass legacy collector");
assert.equal(single.result.parsed,1);
assert.ok(success.collectorCalls>=1);
const empty=await scenario({url:bing,images:[]});
assert.ok(empty.error,"no actual result cards must not pass");
const directLink=await scenario({url:bing,uploadStartUrl:bing,images:[{url:"a"},{url:"b"}]});
assert.ok(directLink.error,"unchanged search URL must not fabricate an upload");
assert.equal(directLink.collectorCalls,0);
const unrelated=await scenario({url:"https://www.bing.com/search?q=buildings",images:[{url:"a"},{url:"b"}]});
assert.ok(unrelated.error,"normal text search must not count as image result");
assert.equal(unrelated.collectorCalls,0);
const other=await scenario({url:bing,images:[{url:"a"},{url:"b"}],otherEngine:true});
assert.ok(other.error,"Bing fallback must not enable Yandex");
assert.equal(other.collectorCalls,0);
console.log("PASS Bing v1.17 regression bridge: real SBIIRP cards pass; empty, unverified URL, keyword, other engine remain blocked");
