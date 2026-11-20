import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg = fs.readFileSync("background.js", "utf8");
const popup = fs.readFileSync("popup.js", "utf8");
const start = bg.indexOf("async function createCollectorTab(");
const end = bg.indexOf("\nfunction recordEngineDiagnostic(", start);
assert.ok(start >= 0 && end > start, "collector helper not found");
const calls = [];
let nextId = 100;
const chrome = {
  tabs: { async create(options) { calls.push(["tabs.create", options]); return { id: ++nextId, ...options }; },
    async remove(id) { calls.push(["tabs.remove", id]); } },
  windows: { async create() { throw Error("worker popup window must never be created"); } }
};
const context = vm.createContext({ chrome, Error });
vm.runInContext(bg.slice(start, end), context);
for (const isolate of [false, true]) {
  const result = await context.createCollectorTab("https://images.example.test/", isolate);
  assert.equal(result.isolated, false);
  assert.equal(result.tab.active, false);
  assert.ok(result.tab.id);
  await context.releaseCollectorTab(result.isolated);
  await chrome.tabs.remove(result.tab.id);
}
assert.equal(calls.filter(([method]) => method === "tabs.create").length, 2);
assert.ok(calls.filter(([method]) => method === "tabs.create").every(([, options]) => options.active === false));
assert.ok(!bg.slice(start, end).includes("chrome.windows.create"));
console.log("PASS no popup windows, every worker created as an inactive tab");

const searchStart = bg.indexOf("async function liveCollectSearches(");
const searchEnd = bg.indexOf("\nfunction isTrustedUploadEngine(", searchStart);
const live = bg.slice(searchStart, searchEnd);
assert.match(live, /chrome\.tabs\.create\(\{ url: \x60\$\{chrome\.runtime\.getURL\("gallery\.html"\)\}/);
assert.match(live, /active: true/);
assert.match(live, /createCollectorTab\(buildEngineUrl\(engine, value\), !keepTabs\)/);
assert.match(live, /if \(!keepTabs && workerTab\?\.id\) try \{ await chrome\.tabs\.remove/);
assert.match(popup, /keepTabs: searchSettings\.openAllEngines === true/);
console.log("PASS gallery stays visible, worker cleanup controlled by explicit open-all setting");
console.log("BACKGROUND_SEARCH_TABS_OK 2 checks + 2 mock scenarios");
