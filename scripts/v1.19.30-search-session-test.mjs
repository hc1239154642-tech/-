import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("background.js", "utf8");
const groupCode = source.slice(source.indexOf("const collectorGroups"), source.indexOf("async function releaseCollectorTab"));
const liveCode = source.slice(source.indexOf("const activeLiveSearches"), source.indexOf("async function runLiveSearch"));
const storageCode = source.slice(source.indexOf("let livePublishQueue="), source.indexOf("// Explicit recovery:"));
const data = {};
const created = [];
const grouped = [];
let calls = 0;
let releaseLive;
const pending = new Promise(resolve => { releaseLive = resolve; });
const ctx = vm.createContext({
  structuredClone, console,
  chrome: {
    tabs: {
      create: async ({url, windowId}) => {
        const tab = {id: created.length + 1, url, windowId};
        created.push(tab);
        return tab;
      },
      group: async args => {
        grouped.push(args);
        await Promise.resolve();
        return args.groupId ?? 90;
      }
    },
    tabGroups: {get: async () => ({id: 90}), update: async () => {}},
    storage: {local: {
      get: async keys => Object.fromEntries([].concat(keys).map(key => [key, structuredClone(data[key])])),
      set: async updates => Object.assign(data, structuredClone(updates))
    }}
  },
  runLiveSearch: async engines => { calls++; await pending; return engines.map(engine => engine.id); }
});
vm.runInContext(groupCode + liveCode + storageCode, ctx);
vm.runInContext('collectorWindows.set("job", 12)', ctx);
await Promise.all(Array.from({length: 26}, (_, i) => ctx.createCollectorTab("https://example.com/" + i, "job")));
assert.equal(created.length, 26);
assert.ok(created.every(tab => tab.windowId === 12));
assert.equal(grouped.filter(args => args.groupId === undefined).length, 1);
assert.equal(grouped.filter(args => args.groupId === 90).length, 25);
const one = {id: "yandex-ru"};
const two = {id: "pinterest-lens"};
const first = ctx.liveCollectSearches([one, two, one], "same image");
const second = ctx.liveCollectSearches([two, one], "same image");
assert.equal(first, second);
releaseLive();
assert.deepEqual(Array.from(await first), ["yandex-ru", "pinterest-lens"]);
assert.equal(calls, 1);
await ctx.writeGalleryTask({taskId: "old", sourceImage: "old photo", images: [], running: true}, true);
await ctx.writeGalleryTask({taskId: "new", sourceImage: "new photo", images: [], running: true}, true);
await ctx.publishLiveResults({taskId: "old", sourceImage: "old photo"}, new Map([["id", {url: "old result"}]]), {}, false);
assert.equal((await ctx.readGalleryTask("old")).images[0].url, "old result");
assert.equal((await ctx.readGalleryTask("new")).sourceImage, "new photo");
assert.equal(data.extractedImages.taskId, "new");
await ctx.writeGalleryTask({
  taskId: "new", running: true,
  images: [{resultId:"p-1",engineId:"pinterest-lens",url:"continued result"}],
  engineStatuses: {"pinterest-lens":{status:"done",continuedFromOpenTab:true}}
});
await ctx.publishLiveResults({taskId:"new"}, new Map([["b-1",{resultId:"b-1",engineId:"bing-visual",url:"new result"}]]),
  {"pinterest-lens":{status:"done"},"bing-visual":{status:"done"}}, false);
assert.deepEqual((await ctx.readGalleryTask("new")).images.map(image => image.url).sort(), ["continued result","new result"]);
assert.equal(await ctx.readGalleryTask("unknown"), null);
console.log("PASS 26 concurrent tabs share one group, matching searches coalesce, and gallery tasks stay independent");

const batchStart = source.indexOf("let fluxDownBatchActive");
const batchEnd = source.indexOf("async function ensureOffscreenDocument", batchStart);
const callsToManager = [];
const flux = vm.createContext({
  URL, AbortSignal,
  chrome: {
    storage: {local: {get: async () => ({fluxDownToken:"fixture"})}},
    permissions: {contains: async () => true}
  },
  fetch: async (address, options) => {
    assert.equal(address, "http://127.0.0.1:17800/api/v1/tasks");
    assert.equal(options.redirect, "error");
    const request = JSON.parse(options.body);
    if (!callsToManager.length) assert.equal(request.referrer,"https://publisher.example/");
    callsToManager.push(request.url);
    return {ok: callsToManager.length === 1, status: 401};
  }
});
vm.runInContext(source.slice(batchStart,batchEnd),flux);
const batch = await flux.sendFluxDownBatch([
  {url:"https://example.com/a.png",sourcePage:"https://publisher.example/photo?private=ignored"}, "https://example.com/a.png",
  "https://example.com/b.png","https://example.com/c.png"
]);
assert.deepEqual(callsToManager,["https://example.com/a.png","https://example.com/b.png"]);
assert.equal(batch.queued,1);
assert.equal(batch.total,3);
assert.match(batch.stopped,/401/);
console.log("PASS FluxDown batch deduplicates URLs and stops after a rejected submission");

let checkStatus = 200;
flux.chrome.storage.local.get = async () => ({fluxDownToken:"new-fixture",fluxDownPort:17900});
flux.fetch = async (address, options) => {
  assert.equal(address,"http://127.0.0.1:17900/api/v1/tasks");
  assert.equal(options.method,undefined);
  assert.equal(options.headers.Authorization,"Bearer new-fixture");
  return {ok:checkStatus === 200,status:checkStatus,headers:{get:()=>"application/json"}};
};
await flux.testFluxDownConnection();
checkStatus = 401;
await assert.rejects(flux.testFluxDownConnection(),/HTTP 401/);
checkStatus = 403;
await assert.rejects(flux.testFluxDownConnection(),/管理 API 不可用/);
const galleryScript = fs.readFileSync("gallery.js","utf8");
const filterStart = galleryScript.indexOf("function filterEngine(");
const filterEnd = galleryScript.indexOf("function handleViewerWheel",filterStart);
let renders = 0;
const grid = vm.createContext({state:{activeEngineId:""},updateEngineFilter(){},render(){renders++;}});
vm.runInContext(galleryScript.slice(filterStart,filterEnd),grid);
grid.filterEngine({id:"yandex-kz"});
assert.equal(grid.state.activeEngineId,"yandex-kz");
assert.equal(renders,1);
console.log("PASS FluxDown read-only connection diagnostics and gallery filter isolation");
