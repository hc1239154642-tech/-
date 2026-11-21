import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8"),gallery=fs.readFileSync("gallery.js","utf8");
const a=bg.indexOf("function isExistingEngineResultRoute("),b=bg.indexOf("\n// Recover already-rendered Bing Visual Search",a);
assert.ok(a>0&&b>a,"generic existing-result entry should be present");
const ctx=vm.createContext({URL,Error,Map,Set,Promise,Number,ENGINE_CATALOG:[]});
vm.runInContext(bg.slice(a,b),ctx);
function engine(id,category,template,home){return {id,category,template,home};}
const cases=[
 [engine("google-lens","reverse","https://lens.google.com/uploadbyurl?url={imageUrl}"),"https://lens.google.com/v3/search?vsrid=123"],
 [engine("yandex-ru","reverse","https://ya.ru/images/search?rpt=imageview&img_url={imageUrl}"),"https://ya.ru/images/search?rpt=imageview&cbir_id=123"],
 [engine("lenso","reverse",null,"https://lenso.ai/zh"),"https://lenso.ai/zh/results/testToken?scroll=true"],
 [engine("bing-images","keyword","https://www.bing.com/images/search?q={query}"),"https://www.bing.com/images/search?q=landscape"]
];
ctx.JingSouResultReadiness={resultRoute:(id,url)=>{
 const u=new URL(url);
 return id==="yandex-ru"?u.hostname==="ya.ru"&&u.searchParams.has("cbir_id"):id==="lenso"?u.pathname.startsWith("/zh/results/"):false;
}};
for(const [entry,url] of cases)assert.equal(ctx.isExistingEngineResultRoute(entry,url),true,entry.id);
assert.equal(ctx.isExistingEngineResultRoute(cases[1][0],"https://ya.ru/images/"),false);
assert.equal(ctx.isExistingEngineResultRoute(cases[3][0],"https://www.bing.com/images/"),false);
assert.equal(ctx.isExistingEngineResultRoute(cases[2][0],"https://evil.example/zh/results/test"),false);
assert.match(gallery,/单击筛选 · 双击打开 · 右击重新搜索 · Shift\+左击续采已打开的结果页/);
assert.match(gallery,/if \(event.shiftKey && engine.category !== "design" && !isCustomReverseEngine\(engine\)\) \{[\s\S]*?collectExistingEngineFromGallery\(engine, true\)/);
assert.match(gallery,/if \(status\) button.title = button.title.split\(" \| 状态："\)\[0\]/);
assert.match(bg,/if \(message.type === "collectExistingEngineResults"\)/);
console.log("PASS per-engine existing result page URL gating, familiar right-click retry, Shift-right-click collection, persistent tooltip");

const html=fs.readFileSync("gallery.html","utf8");
assert.match(html,/id="searchMaxUrl"[^>]*>链接找大图<\/button><button id="continueEngineResults"/);
assert.match(gallery,/collectExistingEngineFromGallery\(engine, true\)/);

const pinterest = engine("pinterest-lens", "reverse", null, "https://in.pinterest.com/lens-search/");
const lensTab = {id: 7, url: "https://www.pinterest.com/lens-search/"};
const originalImage = {url: "https://i.pinimg.com/old.jpg", engineId: pinterest.id, resultId: "existing"};
const newImage = {url: "https://i.pinimg.com/new.jpg", sourcePage: "https://www.pinterest.com/pin/123/"};
let galleryData = {taskId: "target", images: [originalImage]};
let advanced = false;
let gotPage;
Object.assign(ctx, {
  ENGINE_CATALOG: [pinterest],
  chrome: {
    tabs: {query: async () => [lensTab]},
    storage: {local: {
      get: async () => ({extractedImages: galleryData}),
      set: async ({extractedImages}) => {galleryData = extractedImages;}
    }}
  },
  readGalleryTask:async id => id === galleryData.taskId ? galleryData : null,
  writeGalleryTask:async data => {galleryData=data;},
  waitForPinterestLensResults:async () => ({parsed:1}),
  requireCollectorTab: async () => lensTab,
  createSearchPageAPI: () => ({
    currentUrl: async () => lensTab.url,
    collect: async (_tab, _engine, {page}) => {
      gotPage = page;
      return advanced ? [originalImage, newImage] : [originalImage];
    },
    pagination: async () => [],
    advanceDynamic: async () => {
      if (advanced) return {advanced: false, reason: "SCROLL_AT_END"};
      advanced = true;
      return {advanced: true, mode: "infinite-scroll"};
    }
  }),
  appendUnmergedResult: (items, image, id) => {
    items.set(image.url, {...image, engineId: id});
    return true;
  }
});
vm.runInContext(fs.readFileSync("search-continuation.js", "utf8"), ctx);
vm.runInContext("let livePublishQueue=Promise.resolve();", ctx);
const resumed = await ctx.collectExistingEngineResults(pinterest.id, "target", 7, true);
assert.equal(gotPage, 2);
assert.equal(resumed.pages, 2);
assert.equal(resumed.added, 1);
assert.equal(galleryData.images.length, 2);
assert.equal(galleryData.images[0].resultId, "existing");
assert.equal(galleryData.images[1].sourcePage, newImage.sourcePage);
assert.equal(galleryData.engineStatuses[pinterest.id].batchMode, "infinite-scroll");
await assert.rejects(ctx.collectExistingEngineResults(pinterest.id, "wrong-gallery", 7, true), /SEARCH_TASK_CHANGED/);
console.log("PASS gallery continuation merges newly scrolled Pinterest results into the selected task");
