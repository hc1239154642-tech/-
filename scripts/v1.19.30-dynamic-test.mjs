import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const continuation=require("../search-continuation.js");
const root="https://www.bing.com/images/search?q=forest";
const store=[
 [{url:"https://img.example/a.jpg",originalUrl:"https://source.example/a.jpg"}],
 [{url:"https://img.example/a-thumb-new.jpg",originalUrl:"https://source.example/a.jpg"},{url:"https://img.example/b.jpg"}],
 [{url:"https://img.example/b.jpg"},{url:"https://img.example/c.jpg"}]
];
let batch=0,attempts=0;
const events=[];
const api={
  currentUrl:async()=>root,
  collect:async()=>store[batch],
  pagination:async()=>[],
  advanceDynamic:async()=>{
    attempts++;
    if(batch<2){batch++;return {advanced:true,mode:batch===1?"load-more":"infinite-scroll"};}
    return {advanced:false,reason:"DYNAMIC_NO_CHANGE"};
  },
  delay:async()=>{}
};
const result=await continuation.collect(8,{id:"bing-visual"},api,{maxPages:5,onPage:async p=>events.push(p)});
assert.equal(result.images.length,3);
assert.equal(result.visitedPages,3);
assert.equal(result.stoppedReason,"DYNAMIC_NO_CHANGE");
assert.deepEqual(events.map(x=>x.added),[1,1,1]);
assert.deepEqual(events.map(x=>x.mode),["first","load-more","infinite-scroll"]);
assert.equal(events[1].newImages[0].searchPageNumber,2);
assert.equal(events[1].newImages[0].searchBatchMode,"load-more");
assert.equal(attempts,3);

let pages=0;
const stale=await continuation.collect(3,{id:"yandex"},{
  currentUrl:async()=>root,
  collect:async()=>[{url:"https://img.example/never-changes.jpg"}],
  pagination:async()=>[],
  advanceDynamic:async()=>{pages++;return {advanced:true,mode:"infinite-scroll"};}
},{maxPages:5});
assert.equal(stale.visitedPages,2,"must stop at first dynamic batch without new images");
assert.equal(stale.stoppedReason,"DYNAMIC_NO_NEW_RESULTS");
assert.equal(pages,1);

let n=0;
const noAdvance=await continuation.collect(3,{id:"sogou-visual"},{
  currentUrl:async()=>root,
  collect:async()=>[{url:"https://img.example/only-first.jpg"}],
  pagination:async()=>[],
  advanceDynamic:async()=>{n++;return {advanced:false,reason:"SITE_REQUIRES_VERIFICATION"};}
});
assert.equal(noAdvance.visitedPages,1);
assert.equal(noAdvance.stoppedReason,"SITE_REQUIRES_VERIFICATION");
assert.equal(n,1);

const existing=require("node:fs").readFileSync("background.js","utf8");
assert.match(existing,/advanceDynamic:advanceSearchResultContent/);
assert.match(existing,/DYNAMIC_NO_CHANGE/);
assert.match(existing,/SITE_REQUIRES_VERIFICATION/);
assert.match(existing,/maxPages:5/);
console.log("PASS v1.19.30 dynamic batches, load-more, scroll, repeated image safety and verification stop");
