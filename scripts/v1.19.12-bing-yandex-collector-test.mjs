import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source=fs.readFileSync("background.js","utf8");
const start=source.indexOf("async function collectImagesFromTab(");
const end=source.indexOf("\nasync function collectImagesWithStability(",start);
assert.ok(start>=0&&end>start,"collector source missing");

async function capture(engineId,rule,href,cards) {
  const u=new URL(href);
  const fakeDocument={
    documentElement:{scrollHeight:900},
    querySelectorAll(selector) {
      if(selector==='img')return [];
      if(selector==='[data-state]')return [];
      if(selector===rule.itemSelector)return [];
      if(selector.includes('[m]')||selector.includes('[class*="Cbir"]'))return cards;
      return [];
    }
  };
  const context=vm.createContext({
    location:{hostname:u.hostname,pathname:u.pathname,search:u.search,href},
    document:fakeDocument, URL, URLSearchParams, Map, Number, Object, Promise,
    setTimeout(fn){fn();},
    window:{scrollTo(){}},
    getComputedStyle(el){return {backgroundImage:el.bg||"none"};},
    chrome:{scripting:{async executeScript({func,args}) {
      const result=await func(...args);
      return [{result}];
    }}},
    globalThis:{JingSouResultRules:{[engineId]:rule}}
  });
  vm.runInContext(source.slice(start,end),context);
  return context.collectImagesFromTab(1,{id:engineId,name:engineId});
}

const bingCard={
  getAttribute(n){return n==="m"?JSON.stringify({turl:"https://cdn.test/thumb-300.jpg",murl:"https://cdn.test/original-3200.jpg",purl:"https://site.test/item"}):null;},
  matches(){return false;},querySelector(){return null;},closest(){return null;},bg:"none"
};
const bing=await capture("bing-visual",{parser:"bing",itemSelector:"a.iusc"},
  "https://www.bing.com/search?q=object&bcid=abc&FORM=SBIIRP",[bingCard]);
assert.ok(bing.some(x=>x.originalUrl==="https://cdn.test/original-3200.jpg"),"Bing modern image result not captured");
const yandexCard={
  getAttribute(){return null;},matches(){return false;},
  querySelector(){return null;},closest(){return null;},
  bg:'url("https://cdn.test/yandex-image.jpg")'
};
const yandex=await capture("yandex-az",{parser:"yandex",itemSelector:".serp-item,[data-bem]"},
  "https://yandex.az/images/search?rpt=imageview&cbir_id=abc",[yandexCard]);
assert.ok(yandex.some(x=>x.url==="https://cdn.test/yandex-image.jpg"),"Yandex CSS-backed image missing");
console.log("PASS Bing metadata original, Yandex image CSS result collector mock");
