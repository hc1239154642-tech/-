import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const q=require("../gallery-quality.js");
const img={url:"https://preview.cdn.test/card.jpg",width:800,height:600,
 originalCandidateUrl:"https://a.cdn.test/full.jpg?token=private",
 originalCandidateUrls:["https://b.cdn.test/full.jpg","https://c.cdn.test/full.jpg"]};
const visited=[];
const fallback=await q.verifyCandidates(img,async url=>{
 visited.push(url);
 if(url.startsWith("https://a."))throw Error("IMAGE_LOAD_FAILED_OR_BLOCKED https://secret.test/personal");
 if(url.startsWith("https://b."))return {width:400,height:300};
 return {width:4100,height:2800};
});
assert.equal(fallback.status,"verified-large");
assert.equal(fallback.attempted,3);assert.equal(fallback.failed,1);
assert.equal(fallback.failureCategories.IMAGE_UNAVAILABLE,1);
assert.equal(fallback.url,"https://c.cdn.test/full.jpg");
const patched={...img,...q.verificationPatch(img,fallback)};
assert.equal(q.classify(patched).status,"verified-large");
assert.equal(patched.originalVerificationFailure,"IMAGE_UNAVAILABLE");
assert.equal(patched.originalCandidateUrl,"https://c.cdn.test/full.jpg");
assert.equal(patched.originalWidth,4100);
assert.equal(patched.originalHeight,2800);
assert.ok(!JSON.stringify(fallback.failureCategories).includes("secret.test"));
console.log("PASS RC4.2: blocked CDN first link => measured smaller => 4MP third candidate; preserve anonymous cause");

const invalid=await q.verifyCandidates(img,async url=>{
 if(url.startsWith("https://a."))throw Error("HTTP_404");
 if(url.startsWith("https://b."))throw Error("TIMEOUT_OR_UNAVAILABLE");
 return {width:0,height:500};
});
assert.equal(invalid.status,"unverified");assert.equal(invalid.failed,3);
assert.deepEqual(invalid.failureCategories,{
 EXPIRED_CDN:1,TIMEOUT:1,INVALID_PIXELS:1
});
assert.equal(q.classify({...img,...q.verificationPatch(img,invalid)}).status,"unverified-candidate");
assert.equal(q.probeFailureCategory(Error("IMAGE_LOAD_FAILED_OR_BLOCKED")),"IMAGE_UNAVAILABLE");
assert.equal(q.probeFailureCategory(Error("HTTP_403")),"ACCESS_DENIED");
assert.equal(q.probeFailureCategory(Error("TIMEOUT_OR_UNAVAILABLE")),"TIMEOUT");
assert.equal(q.probeFailureCategory(Error("internal/private?token=SECRET")),"UNCLASSIFIED_FAILURE");
console.log("PASS RC4.2: distinct 404/403/timeout/invalid pixels, no false low-resolution inference");

let cancelled=false;
const aborted=await q.verifyCandidates(img,async()=>{cancelled=true;return {width:8000,height:8000}},
 {isCancelled:()=>cancelled});
assert.equal(aborted.status,"cancelled");assert.deepEqual(q.verificationPatch(img,aborted),{});
const untrusted=q.chooseOriginalCandidate({url:"https://preview.test/a.jpg",
 originalCandidateUrls:["http://localhost:5678/debug.jpg","file:///etc/passwd","https://foo:bar@host.test/a.jpg"]});
assert.notEqual(untrusted.status,"candidate");
assert.equal(q.verifyCandidates.length>=2,true);
const previewLarge={...img,width:4000,height:3000,
 originalCandidateUrls:[],originalCandidateUrl:"",originalUrl:""};
assert.equal(q.classify(previewLarge).status,"preview-large");
assert.notEqual(q.classify(previewLarge).status,"verified-large");
console.log("PASS RC4.2: cancellation and unsafe URL rejection; large preview is not verified original");

const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
assert.ok(gallery.includes("sample.naturalWidth"));
assert.ok(gallery.includes("sample.naturalHeight"));
assert.ok(gallery.includes("measureOriginalImage(url,8000)"));
assert.ok(gallery.includes("maxCandidates:3"));
console.log("PASS RC4.2: production gallery measures decoded image pixels, not srcset size declarations");
