const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const guard=require("../keyword-result-route-guard.js");
const all=require("../engines.js"); // engines.js binds ENGINE_CATALOG in module scope
const {runInNewContext}=require("node:vm");
const sandbox={URL}; sandbox.globalThis=sandbox;
runInNewContext(fs.readFileSync("engines.js","utf8"),sandbox);
const find=id=>sandbox.ENGINE_CATALOG.find(e=>e.id===id);
const query="砾石 汀步";
test("Google Hong Kong homepage is not a completed search",()=>{
 const e=find("google-hk-images");
 assert.equal(guard.check(e,"https://www.google.com.hk/",query).valid,false);
 assert.equal(guard.check(e,"https://www.google.com.hk/",query).reason,"GOOGLE_IMAGE_MODE_CHANGED");
 const url=guard.retryUrl(e,query,0);
 assert.equal(new URL(url).searchParams.get("q"),query);
 assert.equal(new URL(url).searchParams.get("gl"),"HK");
 assert.equal(guard.check(e,url,query).valid,true);
 assert.equal(guard.retryUrl(e,query,1),null);
});
test("Bing images homepage is rejected; one text query retry only",()=>{
 const e=find("bing-images");
 assert.equal(guard.check(e,"https://www.bing.com/images",query).valid,false);
 const url=guard.retryUrl(e,query,0);
 assert.equal(new URL(url).searchParams.get("q"),query);
 assert.equal(guard.check(e,url,query).valid,true);
 assert.equal(guard.retryUrl(e,query,1),null);
});
test("keyword guard never triggers image upload or touches reverse engines",()=>{
 const e=find("google-hk-images");
 assert.equal(guard.check(e,"https://evil.example.com/search?q="+encodeURIComponent(query),query).reason,"HOST_CHANGED");
 const reverse=find("pinterest-lens");
 assert.equal(guard.check(reverse,"https://in.pinterest.com/lens-search/",query).applicable,false);
 assert.equal(guard.retryUrl(reverse,query,0),null);
});
test("malformed paths are safely rejected, not runtime crashes",()=>{
 const e=find("bing-images");
 assert.equal(guard.check(e,"https://www.bing.com/%E0%A4%A",query).valid,false);
});
test("live search verifies keyword query after page navigation and before collecting",()=>{
 const source=fs.readFileSync("background.js","utf8");
 assert.match(source,/importScripts\([^\n]*keyword-result-route-guard\.js/);
 assert.match(source,/await ensureKeywordResultRoute\(workerTab\.id,engine,input\)/);
 assert.match(source,/await chrome\.tabs\.update\(tabId,\{url:target,active:false\}\)/);
 assert.match(source,/KEYWORD_QUERY_NOT_SUBMITTED/);
 assert.match(source,/PINTEREST_NAVIGATION_TIMEOUT/);
 assert.match(source,/await waitForProviderReadiness\(workerTab\.id,engine,\{/);
 assert.match(source,/pinterest:\(ms,budget\)=>waitForPinterestLensResults\(tabId,ms,engine,session,budget\)/);
 assert.match(source,/function shouldAutoUploadLocalImage\(engine,value\)[\s\S]*engine\?\.category!=="reverse"[\s\S]*JingSouEngineCapabilities\.describe\(engine\)/);
});
