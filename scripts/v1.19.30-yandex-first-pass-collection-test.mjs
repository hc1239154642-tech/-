import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf("async function waitForYandexFirstResults(");
const end=bg.indexOf("\n// Lenso renders its /zh/results/",start);
assert.ok(start>0&&end>start,"Yandex initial ready helper must exist");
const snippet=bg.slice(start,end);
const cases=[
 ["yandex","https://yandex.com/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-ru","https://ya.ru/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-tr","https://yandex.com.tr/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-kz","https://yandex.kz/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-by","https://yandex.by/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-uz","https://yandex.uz/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-az","https://yandex.az/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-ge","https://yandex.ge/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-md","https://yandex.md/images/search?rpt=imageview&cbir_id=123"],
 ["yandex-am","https://yandex.com.am/images/search?rpt=imageview&cbir_id=123"]
];
const rd=vm.createContext({module:{exports:{}},URL});
vm.runInContext(fs.readFileSync("search-result-readiness.js","utf8"),rd);
for(const [id,url] of cases){
 assert.equal(rd.module.exports.resultRoute(id,url),true,id+" CBIR result route recognized");
 let now=0,parses=0,tabUrl="https://"+new URL(url).hostname+"/images/";
 const sandbox=vm.createContext({
  Date:{now:()=>{now+=500;return now;}},Promise,Error,String,
  chrome:{tabs:{get:async()=>({id:7,url:tabUrl})}},
  JingSouResultReadiness:rd.module.exports,
  collectImagesFromTab:async(_tab,_engine,opts)=>{
   parses++;assert.equal(opts.primeScroll,false);
   if(parses>=3)return [{url:"https://publisher.example.com/one.jpg"}];
   return [];
  },
  setTimeout(fn){tabUrl=url;fn();}
 });
 vm.runInContext(snippet,sandbox);
 const ready=await sandbox.waitForYandexFirstResults(7,{id,category:"reverse",name:id},12000);
 assert.equal(ready.ready,true,id);
 assert.equal(ready.parsed,1,id);
 assert.equal(parses,3,id+" must wait for actual cards rather than first page load");
}
{
 const ctx=vm.createContext({
  Date:{now:(()=>{let n=0;return ()=>{n+=1000;return n;};})()},
  Promise,Error,String,
  chrome:{tabs:{get:async()=>({id:7,url:"https://ya.ru/images/"})}},
  JingSouResultReadiness:rd.module.exports,
  collectImagesFromTab:async()=>{throw Error("uploader must not be harvested")},
  setTimeout(fn){fn();}
 });
 vm.runInContext(snippet,ctx);
 await assert.rejects(ctx.waitForYandexFirstResults(7,{id:"yandex-ru",category:"reverse"},5000),
 /YANDEX_FIRST_RESULTS_TIMEOUT/);
}
assert.match(bg,/await waitForYandexFirstResults\(workerTab\.id,engine,45000\)/);
assert.equal((bg.match(/await waitForYandexFirstResults\(tab\.id,engine,45000\)/g)||[]).length,3,
 "retry and batch local/URL should call readiness helper; removed unreachable duplicate first-worker branch");
console.log("PASS Yandex RU/TR/KZ/BY/UZ/AZ/GE/MD/AM/international: first search waits until parser finds actual CBIR cards, no homepage false positive");
