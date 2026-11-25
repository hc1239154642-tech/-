import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const c=require("../search-continuation.js");

assert.equal(c.boundedPages(99),5);
assert.equal(c.boundedPages(0),1);
assert.equal(c.boundedPages(undefined),5);
const p1="https://www.bing.com/images/search?q=sample&first=1";
const p2="https://www.bing.com/images/search?q=sample&first=36";
assert.equal(c.nextPage(p1,[{href:p2,next:true}]),p2);
assert.equal(c.nextPage(p1,[{href:p2,next:false}]),null);
assert.equal(c.nextPage(p1,[{href:"https://evil.example/images/search?q=x",next:true}]),null);
assert.equal(c.nextPage(p1,[{href:"https://www.bing.com/other?q=x",next:true}]),null);
assert.equal(c.nextPage(p1,[{href:p2,next:true}],[p2]),null);
assert.equal(c.nextPage(p1,[{href:"javascript:alert(1)",next:true}]),null);
assert.equal(c.nextPage(p1,[{href:"/images/search?q=sample&first=36",next:true}]),p2);

const pages=[
 {url:p1,links:[{href:p2,next:true}],images:[{url:"https://img.test/a.jpg",originalUrl:"https://src.test/a.jpg"},{url:"https://img.test/b.jpg"}]},
 {url:p2,links:[{href:"https://www.bing.com/images/search?q=sample&first=70",next:true}],images:[{url:"https://img.test/another-preview.jpg",originalUrl:"https://src.test/a.jpg"},{url:"https://img.test/c.jpg"}]},
 {url:"https://www.bing.com/images/search?q=sample&first=70",links:[],images:[{url:"https://img.test/d.jpg"}]}
];
let pointer=0;const updates=[],published=[];
const adapter={
 currentUrl:async()=>pages[pointer].url,
 collect:async()=>pages[pointer].images,
 pagination:async()=>pages[pointer].links,
 navigate:async(_id,url)=>{assert.equal(url,pages[pointer+1].url);pointer++;updates.push(url);},
 ready:async()=>{},
 delay:async()=>{}
};
const result=await c.collect(12,{id:"bing-visual"},adapter,{maxPages:5,onPage:async p=>published.push(p)});
assert.equal(result.images.length,4,"Repeated original on page 2 should not be inserted twice");
assert.equal(result.visitedPages,3);
assert.equal(result.stoppedReason,"NO_NEXT_PAGE");
assert.deepEqual(published.map(p=>p.added),[2,1,1]);
assert.deepEqual(published.map(p=>p.page),[1,2,3]);
assert.equal(published[1].newImages.length,1);
assert.deepEqual(result.images.map(p=>p.searchPageNumber),[1,1,2,3]);
assert.equal(updates.length,2);

const differentEngines=[];
c.mergePageResults(differentEngines,[{url:"https://src.test/a.jpg"}],1,"bing-visual");
c.mergePageResults(differentEngines,[{url:"https://src.test/a.jpg"}],1,"yandex");
assert.equal(differentEngines.length,2,"Independent engine cards must remain independent");
let count=0;
const limitAdapter={
 currentUrl:async()=>`https://site.test/search?p=${count}`,
 collect:async()=>[{url:`https://img.test/${count}.jpg`}],
 pagination:async()=>[{href:`https://site.test/search?p=${count+1}`,next:true}],
 navigate:async()=>{count++;},ready:async()=>{}
};
const limited=await c.collect(3,{id:"sample"},limitAdapter,{maxPages:5});
assert.equal(limited.visitedPages,5);
assert.equal(limited.images.length,5);
assert.equal(count,4);
const fails=await c.collect(9,{id:"sample"},{
 currentUrl:async()=>p1,
 collect:async()=>[{url:"https://img.test/a.jpg"}],
 pagination:async()=>[],
 navigate:async()=>{throw Error("unexpected navigation");},
 ready:async()=>{}
},{maxPages:5});
assert.equal(fails.visitedPages,1);
console.log("PASS v1.19.30 same-origin next-page selection, five-page cap, incremental page events, provenance and dedup");

const continuation = (await import("../search-continuation.js")).default;
let batch = 0;
let stop = false;
const apiUncapped = {
  currentUrl: async () => "https://example.com/search",
  collect: async () => [{url:"https://example.com/image-" + batch + ".jpg"}],
  pagination: async () => [],
  advanceDynamic: async () => {
    if (batch === 7) return {advanced:false, reason:"SCROLL_AT_END"};
    batch++;
    return {advanced:true,mode:"infinite-scroll"};
  }
};
const full = await continuation.collect(1,{id:"fixture"},apiUncapped,{unlimited:true});
assert.equal(full.visitedPages,8);
assert.equal(full.stoppedReason,"SCROLL_AT_END");
batch = 0;
const interrupted = await continuation.collect(1,{id:"fixture"},apiUncapped,{
  unlimited:true, isStopped:() => stop,
  onPage:info => {
    assert.equal(info.maxPages,null);
    if (info.page === 6) stop = true;
  }
});
assert.equal(interrupted.stoppedReason,"USER_STOPPED");
assert.equal(interrupted.images.length,6);
assert.equal(batch,5,"stopping must prevent the next scroll");
console.log("PASS manual continuation exceeds five pages and stops without discarding the last saved batch");

const malformedLaterPage = {
  page: 0,
  currentUrl: async () => "https://example.com/search",
  collect: async () => ++malformedLaterPage.page === 1
    ? [{url:"https://img.test/retained-first-batch.jpg"}] : undefined,
  pagination: async () => [],
  advanceDynamic: async () => ({advanced:true,mode:"infinite-scroll"})
};
const partial = await c.collect(33,{id:"fixture"},malformedLaterPage,{maxPages:3});
assert.equal(partial.visitedPages,1);
assert.equal(partial.images.length,1,"An adapter error on page 2 must retain page 1");
assert.equal(partial.stoppedReason,"PAGE_COLLECTION_FAILED");
await assert.rejects(
  c.collect(34,{id:"fixture"},{
    currentUrl:async()=>p1,
    collect:async()=>undefined
  }),
  /image array/,
  "A malformed first batch must be reported, not represented as zero results"
);
console.log("PASS malformed collector response: first batch explicit failure, later batch preserved");
