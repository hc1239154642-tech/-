import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
const require=createRequire(import.meta.url);
const {collect}=require("../search-continuation.js");
const bg=fs.readFileSync("background.js","utf8");
assert.match(bg,/context\?\.mode==="first"\|\|context\?\.mode==="next-link"/);
assert.match(bg,/primeScroll:primeScroll&&round===0/);
assert.match(bg,/if\(shouldPrimeScroll\)window\.scrollTo/);
assert.match(bg,/args: \[engine\.id, engine\.name, rule, primeScroll\]/);
assert.match(bg,/root\.scrollTop=Math\.min\(end/);
assert.match(bg,/engineId\.startsWith\("yandex"\)/);
assert.match(bg,/engineCategory==="keyword"\|\|engineCategory==="design"/);
assert.match(bg,/SITE_REQUIRES_VERIFICATION/);
const first="https://www.bing.com/images/search?q=trees";
const other="https://www.bing.com/images";
let current=first, calls=0;
const streamed=[];
const api={
 currentUrl:async()=>current,
 collect:async()=>{calls++;return [{url:"https://cdn.example.net/trees-original.jpg"}];},
 pagination:async()=>[],
 advanceDynamic:async()=>{current=other;return {advanced:true,mode:"infinite-scroll"};}
};
const changed=await collect(5,{id:"bing-visual"},api,{maxPages:5,onPage:async e=>streamed.push(e)});
assert.equal(changed.stoppedReason,"RESULT_CONTEXT_CHANGED");
assert.equal(changed.visitedPages,1);
assert.equal(changed.images.length,1);
assert.equal(calls,1,"must never sample the redirected non-result page");
assert.equal(streamed.length,1);
let page=0;const progress=[];
const stable=await collect(6,{id:"yandex"},{
 currentUrl:async()=>`https://yandex.com/images/search?cbir_id=123&page=${page}`,
 collect:async(_tab,_engine,ctx)=>{
   assert.equal(ctx.page,page+1);
   return [{url:`https://imgs.example.net/photo${page}.jpg`}];
 },
 pagination:async()=>page===0?[{href:"https://yandex.com/images/search?cbir_id=123&page=1",next:true}]:[],
 navigate:async()=>{page=1;},ready:async()=>{},delay:async()=>{}
},{maxPages:5,onPage:async e=>progress.push(e)});
assert.equal(stable.visitedPages,2);
assert.deepEqual(progress.map(x=>x.added),[1,1]);
assert.equal(stable.images[0].searchPageNumber,1);
assert.equal(stable.images[1].searchPageNumber,2);
console.log("PASS v1.19.30 preserve scroll, engine selectors, redirect stop, incremental provenance");
