import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const a=bg.indexOf("async function advanceSearchResultContent(");
const b=bg.indexOf("\nfunction createSearchPageAPI(",a);
assert.ok(a>=0&&b>a);
async function scenario({height,initialTop=0}){
 const scroll={scrollTop:initialTop,scrollHeight:height,clientHeight:600,
   dispatchEvent(){}};
 const url=new URL("https://www.bing.com/images/search?q=trees");
 const document={scrollingElement:scroll,documentElement:scroll,body:{innerText:"image results"},
  querySelectorAll(selector){
   if(selector.startsWith("button"))return [];
   if(selector.startsWith("main"))return [];
   return Array.from({length:10},()=>({}));
  }};
 const context=vm.createContext({URL,location:url,document,innerHeight:600,
  getComputedStyle:()=>({overflowY:"auto",display:"block",visibility:"visible"}),
  Event:class {constructor(){}},setTimeout:fn=>fn(),
  chrome:{scripting:{executeScript:async({func,args})=>[{result:await func(...args)}]}}
 });
 vm.runInContext(bg.slice(a,b),context);
 return await context.advanceSearchResultContent(1,{id:"bing-images",category:"keyword",template:"https://www.bing.com/images/search?q={query}"});
}
const moving=await scenario({height:3000});
assert.equal(moving.advanced,true,"actual scroll movement must trigger a verification extraction even when DOM count is unchanged");
assert.equal(moving.unverifiedDomChange,true);
const atEnd=await scenario({height:3000,initialTop:2400});
assert.equal(atEnd.advanced,false);
assert.equal(atEnd.reason,"SCROLL_AT_END");
const unscrollable=await scenario({height:600});
assert.equal(unscrollable.advanced,false);
assert.equal(unscrollable.reason,"NO_SCROLL_SURFACE");
console.log("PASS P0: constant-size virtual grid is sampled once after real scroll; at-end and no-scroll stop");
