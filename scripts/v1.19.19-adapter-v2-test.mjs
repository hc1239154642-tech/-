import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf("async function collectImagesFromTab(");
const end=bg.indexOf("\nasync function inspectCollectorSnapshot(",start);
assert.ok(start>=0&&end>start);

async function collect(id,href,nestedCard) {
  const u=new URL(href);
  const rule={parser:id.startsWith("yandex")?"yandex":"bing",itemSelector:".legacy-selector"};
  const fakeDocument={
    documentElement:{scrollHeight:400},
    querySelectorAll(selector) {
      if (selector === ".legacy-selector" || selector==="img" || selector==="[data-state]") return [];
      if (selector.includes("[data-itemid]") || selector.includes("[class*='Cbir']")) return [nestedCard];
      return [];
    }
  };
  const ctx=vm.createContext({
    location:{hostname:u.hostname,pathname:u.pathname,search:u.search,href:u.href},
    document:fakeDocument,URL,URLSearchParams,Map,Number,Object,Promise,
    setTimeout(fn){fn();},window:{scrollTo(){}},getComputedStyle(){return {backgroundImage:"none"}},
    globalThis:{JingSouResultRules:{[id]:rule}},
    chrome:{scripting:{async executeScript({func,args}){return [{result:await func(...args)}];}}}
  });
  vm.runInContext(bg.slice(start,end),ctx);
  return ctx.collectImagesFromTab(77,{id,name:id});
}
function card(payload) {
  return {
    getAttribute(name){return name==="data-m" || name==="data-bem" ? JSON.stringify(payload) : null;},
    matches(){return false;},
    querySelector(){return null;},closest(){return null;},
    bg:"none"
  };
}
const bingMetadata={container:{results:[{
  murl:"https://cdn.example/scene-full.jpg",
  turl:"https://cdn.example/scene-thumb.jpg",
  purl:"https://publisher.example/projects/scene",
  w:2500,h:1600
}]}};
const bing=await collect("bing-visual","https://www.bing.com/search?q=sample&bcid=token&FORM=SBIIRP",card(bingMetadata));
assert.ok(bing.some(x=>x.originalUrl==="https://cdn.example/scene-full.jpg"&&
  x.sourcePage==="https://publisher.example/projects/scene"),"Bing nested metadata missing");
const bingLanding=await collect("bing-visual","https://www.bing.com/images",card(bingMetadata));
assert.equal(bingLanding.length,0,"Bing landing page must not be treated as reverse-search results");

const yandexMetadata={"serp-item":{viewerData:{originalImage:{
  origUrl:"https://cdn.example/yandex-full.jpg",
  thumb:"https://cdn.example/yandex-thumb.jpg",
  sourceUrl:"https://publisher.example/yandex/project"
}}}};
const yandex=await collect("yandex-az","https://yandex.az/images/search?rpt=imageview&cbir_id=xyz",card(yandexMetadata));
assert.ok(yandex.some(x=>x.originalUrl==="https://cdn.example/yandex-full.jpg"),
  "Yandex nested metadata missing");
const yandexLanding=await collect("yandex-az","https://yandex.az/images/",card(yandexMetadata));
assert.equal(yandexLanding.length,0,"Yandex landing page must not be counted as CBIR");
console.log("JINGSOU_1_19_19_NESTED_CBIR_OK");
