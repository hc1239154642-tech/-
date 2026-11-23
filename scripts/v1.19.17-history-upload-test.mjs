import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const html=fs.readFileSync("popup.html","utf8");
const css=fs.readFileSync("popup.css","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:17|1[8-9]|[2-9][0-9]+)$/);

// Actual history writer is in the background worker, not a popup that closes
// when the gallery opens. Batch image + batch keyword must also write.
const writer=bg.slice(bg.indexOf("let searchHistoryQueue ="),bg.indexOf("\nlet diagnosticQueue ="));
assert.ok(writer.includes("async function saveSearchHistory"));
assert.match(bg,/await saveSearchHistory\(taskId,engines,value,engines\[0\]\?\.category\|\|"reverse"\)/);
const batch=bg.slice(bg.indexOf("async function batchSearch("),bg.indexOf("async function processBatchTask("));
assert.match(batch,/saveSearchHistory\(taskId,engines,queue\[0\]\?\.dataUrl\|\|"","image"/);
assert.match(batch,/saveSearchHistory\(taskId,engines,queue\.join\("；"\),"keyword"/);
assert.doesNotMatch(popup,/async function addHistoryRecord\(/);
console.log("PASS background writer for live and batch search; popup no longer owns writes");

const store={searchHistory:[]};let historyEnabled=true;
const chrome={storage:{local:{
  async get(keys){if(keys==="historyEnabled")return {historyEnabled};if(keys==="searchHistory")return {searchHistory:store.searchHistory};return {};},
  async set(values){Object.assign(store,values);}
}}};
const ctx=vm.createContext({chrome,Promise,Date,Number,String,Array,Set,console,fetch:async()=>({blob:async()=>new Blob()}),createImageBitmap:async()=>({width:160,height:120,close(){}}),OffscreenCanvas:class{},blobToDataUrl:async()=>"",crypto:{randomUUID:()=>"test-uuid"}});
vm.runInContext(writer,ctx);
await ctx.saveSearchHistory("task-one",[{id:"bing-visual"}],"https://img.example/1.jpg","reverse");
await ctx.saveSearchHistory("task-one",[{id:"bing-visual"}],"https://img.example/1.jpg","reverse");
await ctx.saveSearchHistory("task-two",[{id:"yandex-az"}],"landscape design","keyword");
assert.equal(store.searchHistory.length,2,"dedup by task id");
assert.equal(store.searchHistory[0].id,"task-two");
assert.equal(store.searchHistory[1].type,"reverse");
assert.equal(store.searchHistory[0].engines[0],"yandex-az");
historyEnabled=false;
await ctx.saveSearchHistory("task-disabled",[{id:"a"}],"x","keyword");
assert.equal(store.searchHistory.length,2,"honors history off setting");
console.log("PASS persistent history writes, task dedup, max privacy setting");

const from=popup.indexOf("function historyRecordId("),to=popup.indexOf("function updateHistoryControls(",from);
assert.ok(from>=0 && to>from);
const dateContext=vm.createContext({Set,Number,Date,String,Array});
vm.runInContext(popup.slice(from,to),dateContext);
const now=Date.UTC(2026,10,20,12);
const records=[
 {id:"today",createdAt:now-1*86400000},
 {id:"day10",createdAt:now-10*86400000},
 {id:"day20",createdAt:now-20*86400000},
 {id:"day40",createdAt:now-40*86400000}
];
assert.deepEqual(Array.from(dateContext.historyDateIds(records,7,now)),["today"]);
assert.deepEqual(Array.from(dateContext.historyDateIds(records,15,now)),["today","day10"]);
assert.deepEqual(Array.from(dateContext.historyDateIds(records,30,now)),["today","day10","day20"]);
assert.equal(dateContext.historyDateIds(records,"all",now).size,0);
console.log("PASS recent 7, 15 and 30 day deletion boundaries");

for(const id of ["historySelectAll","deleteSelectedHistory","historyDateRange","deleteHistoryRange","clearHistory","historySelectedCount"])
  assert.ok(html.includes('id="'+id+'"'),"missing history control "+id);
for(const range of ["7","15","30"]) assert.ok(html.includes('value="'+range+'"'));
assert.match(popup,/const historySelection = new Set\(\)/);
assert.match(popup,/async function deleteHistoryWhere\(predicate,description\)/);
assert.match(popup,/await chrome\.storage\.local\.get\("searchHistory"\)/);
assert.match(popup,/confirm\("确定"\+description/);
assert.match(popup,/async function clearHistory\(\)/);
assert.match(popup,/changes\.searchHistory/);
assert.ok(css.includes(".history-card.selected"));
console.log("PASS selectable history, confirmed deletion, current storage refresh");

assert.match(popup,/lastUploadedImage: \{ dataUrl, fileName, createdAt: Date\.now\(\) \}/);
assert.match(popup,/const \{lastUploadedImage\} = await chrome\.storage\.local\.get\("lastUploadedImage"\)/);
assert.match(popup,/setPreview\(lastUploadedImage\.dataUrl, lastUploadedImage\.fileName/);
assert.match(popup,/if \(state\.tab === "reverse" && state\.previewPersist\) await state\.previewPersist/);
console.log("PASS original upload is persisted before search and restored after popup reopens");
console.log("JINGSOU_1_19_17_HISTORY_AND_UPLOAD_OK");
