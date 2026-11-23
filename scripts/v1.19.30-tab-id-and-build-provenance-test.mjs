import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src=fs.readFileSync("background.js","utf8");
const a=src.indexOf("async function requireCollectorTab(");
const b=src.indexOf("\nfunction createSearchPageAPI(",a);
assert.ok(a>0&&b>a);
const code=src.slice(a,b);
const context=vm.createContext({
 Error,Promise,String,
 chrome:{tabs:{async get(tabId){
  if(tabId===1968442314)throw Error("No tab with id: 1968442314");
  return{id:tabId,url:"https://www.bing.com/search?bcid=test"};
 }}}
});
vm.runInContext(code,context);
await assert.rejects(context.requireCollectorTab(1968442314),/SEARCH_TAB_REMOVED/);
assert.equal((await context.requireCollectorTab(10)).id,10);
assert.match(src,/currentUrl:async tabId=>\(await requireCollectorTab\(tabId\)\)/);
assert.match(src,/navigate:async\(tabId,url\)=>\{await requireCollectorTab\(tabId\)/);
assert.match(src,/ready:async\(tabId\)=>\{await requireCollectorTab\(tabId\)/);
const build=fs.readFileSync("scripts/build-test-package.py","utf8");
const ci=fs.readFileSync(".github/workflows/v1.19.30-continuation.yml","utf8");
assert.match(build,/"source_commit": commit/);
assert.match(build,/"build_identity": version \+ "\+" \+ commit\[:12\]/);
assert.match(build,/manifest\["version_name"\] = version \+ "\+test\." \+ commit\[:12\]/);
assert.match(build,/bundle\.writestr\(info, json\.dumps\(build_id/);
assert.match(ci,/manifest\['version_name'\]==identity\['version_name'\]/);
assert.match(ci,/report\['source_commit'\]==__import__\('os'\).environ\['EXPECTED_SOURCE_SHA'\]/);
assert.match(ci,/github\.event\.pull_request\.head\.sha \|\| github\.sha/);
assert.match(ci,/ref: \$\{\{ github\.event_name == 'pull_request'/);
assert.match(ci,/run-\$\{\{ github\.run_number \}\}-\$\{\{ github\.event_name == 'pull_request' && github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
console.log("PASS No tab with id, source commit provenance and per-build unique artifact name");
