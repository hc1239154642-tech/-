import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
const readme=fs.readFileSync("README.md","utf8");
const engines=fs.readFileSync("engines.js","utf8");
const background=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
assert.equal(manifest.version,"1.19.30");
assert.match(readme,/version-v1\.19\.30-blue/);
assert.doesNotMatch(readme,/version-v1\.19\.5-blue/);
const ctx=vm.createContext({globalThis:{},URL,encodeURIComponent});
vm.runInContext(engines,ctx);
const defaults=ctx.globalThis.DEFAULT_ENABLED.reverse;
for(const id of ["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de",
 "yandex-ru","yandex-tr","yandex-kz","yandex-by","yandex-uz","yandex-az","yandex-md","yandex-am"]){
 assert.ok(defaults.includes(id),id+" should be in fresh-install default");
}
assert.ok(!defaults.includes("yandex-ge"),"known unreachable Yandex.ge is opt-in");
assert.match(background,/SITE_REQUIRES_VERIFICATION: TinEye/);
assert.match(background,/status:retained\?"partial":needsHuman\?"verification-required":unreachable\?"site-unreachable"/);
assert.match(gallery,/status\.status === "site-unreachable"/);
assert.match(gallery,/status\.status === "verification-required"/);
const gate=background.match(/if\(rule\.parser==="tineye"\)\{[\s\S]*?\n     \}/)?.[0];
assert.ok(gate);
function runChallenge(text){
 const sandbox=vm.createContext({rule:{parser:"tineye"},document:{body:{innerText:text}}});
 return vm.runInContext("(()=>{"+gate+";return true})()",sandbox);
}
assert.throws(()=>runChallenge("Please verify you are human — captcha"),/SITE_REQUIRES_VERIFICATION/);
assert.equal(runChallenge("TinEye reverse image search results"),true);
console.log("PASS audit README regions Yandex.ge opt-in TinEye verification status UI");
