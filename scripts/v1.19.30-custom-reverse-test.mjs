import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context = vm.createContext({URL});
vm.runInContext(fs.readFileSync("engines.js", "utf8"), context);
const image = "https://image.example/photo.jpg?width=500&height=300";
const template = "https://search.example/find?img={imageUrl}&view=grid";
const direct = context.customReverseDefinition("url", template);
const requestUrl = context.buildEngineUrl(direct, image);
assert.equal(new URL(requestUrl).searchParams.get("img"), image);
const detected = context.customReverseDefinition("url", requestUrl, image);
assert.equal(detected.template, template);
assert.throws(() => context.customReverseDefinition("url", requestUrl + "&other=" + encodeURIComponent(image), image), /唯一/);
assert.throws(() => context.customReverseDefinition("url", "https://{imageUrl}.example/find"), /路径或参数/);
assert.throws(() => context.customReverseDefinition("assist", "http://search.example/upload"), /HTTPS/);

const background = fs.readFileSync("background.js", "utf8");
const start = background.indexOf("async function openCustomReverseSearches(");
const end = background.indexOf("async function openSearches(", start);
const sites = [
  {id: "custom-url", name: "网址站", category: "reverse", ...direct},
  {id: "custom-upload", name: "上传站", category: "reverse", mode: "assist", home: "https://search.example/upload"}
];
const opened = [];
let permitted = true;
let inputResult = "";
Object.assign(context, {
  requireFeature: async () => {},
  waitForTabReady: async () => {},
  chrome: {
    storage: {local: {get: async () => ({customEngines: sites}), set: async () => {}}},
    permissions: {contains: async () => permitted},
    tabs: {create: async ({url}) => {opened.push(url); return {id: opened.length};}},
    scripting: {executeScript: async ({args}) => {
      assert.equal(args[0], sites[1].home);
      assert.match(args[2], /^data:image/);
      return [{result: inputResult}];
    }}
  }
});
vm.runInContext(background.slice(start, end), context);
const search = async (id, value) => (await context.openCustomReverseSearches([id], value)).results[0];
assert.equal((await search("custom-url", image)).status, "opened");
assert.equal(opened[0], requestUrl);
assert.equal((await search("custom-url", "data:image/png;base64,AQID")).status, "failed");
assert.equal((await search("custom-upload", image)).status, "failed");
assert.equal((await search("custom-upload", "data:image/png;base64,AQID")).status, "input-set");
inputResult = "未能唯一匹配";
assert.equal((await search("custom-upload", "data:image/png;base64,AQID")).status, "manual");
permitted = false;
assert.equal((await search("custom-url", image)).status, "failed");
assert.equal(opened.length, 3);
console.log("PASS Custom reverse search URL matching, site permission, upload and manual fallback");
