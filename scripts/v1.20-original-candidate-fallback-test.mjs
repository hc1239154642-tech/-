import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const quality=require("../gallery-quality.js");
const image={
 url:"https://cdn.example/preview.jpg",width:640,height:480,
 originalCandidateUrl:"https://cdn.example/original-a.jpg",
 originalCandidateUrls:["https://cdn.example/original-b.jpg","https://cdn.example/original-c.jpg"]
};
const failures=[];
const verify=quality.verifyCandidates;
const patch=quality.verificationPatch;
let requests=[];
const firstFailed=await verify(image,async url=>{
 requests.push(url);
 if(url.endsWith("original-a.jpg"))throw Error("404");
 return {width:4096,height:3072};
});
assert.equal(firstFailed.status,"verified-large");
assert.equal(firstFailed.attempted,2);
assert.equal(firstFailed.failed,1);
assert.equal(firstFailed.url,"https://cdn.example/original-b.jpg");
assert.equal(requests.length,2);
const updated={...image,...patch(image,firstFailed)};
assert.equal(updated.originalCandidateUrl,firstFailed.url);
assert.equal(updated.verifiedOriginalUrl,firstFailed.url);
assert.equal(quality.verifiedOriginalMatches(updated),true);
assert.equal(quality.classify(updated).status,"verified-large");
assert.equal(quality.chooseOriginalCandidate(updated).url,firstFailed.url);
assert.deepEqual(updated.originalCandidateUrls,[
 "https://cdn.example/original-b.jpg","https://cdn.example/original-a.jpg","https://cdn.example/original-c.jpg"
]);
console.log("PASS fallback: expired first URL, next image passes and becomes current preferred original");

requests=[];
const nextHigher=await verify(image,async url=>{
 requests.push(url);
 return url.endsWith("original-a.jpg")?{width:1024,height:768}:{width:4500,height:3000};
});
assert.equal(nextHigher.status,"verified-large");
assert.equal(nextHigher.url,"https://cdn.example/original-b.jpg");
assert.equal(nextHigher.attempted,2);
assert.equal(nextHigher.failed,0);
assert.deepEqual(requests,["https://cdn.example/original-a.jpg","https://cdn.example/original-b.jpg"]);
console.log("PASS fallback: valid small original is not final until later larger candidate is checked");

const allSmall=await verify(image,async url=>{
 return url.endsWith("original-a.jpg")?{width:1600,height:900}:
 url.endsWith("original-b.jpg")?{width:1800,height:1000}:{width:1200,height:800};
});
assert.equal(allSmall.status,"verified-below-threshold");
assert.equal(allSmall.width,1800);
assert.equal(allSmall.height,1000);
assert.equal(allSmall.attempted,3);
assert.equal(quality.classify({...image,...patch(image,allSmall)}).status,"unverified-candidate");
// The preview is smaller than 4MP; actual verified original can be below threshold,
// but other untested original URLs remain candidates: never call it verified-large.
assert.equal(quality.effectiveDimensions({...image,...patch(image,allSmall)}).source,"verified-original");
console.log("PASS fallback: largest verified below-4MP candidate retained as evidence, not marked large");

requests=[];
const allFail=await verify(image,async url=>{requests.push(url);throw Error("network outage");});
assert.equal(allFail.status,"unverified");
assert.equal(allFail.attempted,3);
assert.equal(allFail.failed,3);
assert.equal(requests.length,3);
const cleared=patch({...updated},allFail);
assert.equal(cleared.originalVerified,false);
assert.equal(cleared.verifiedOriginalUrl,"");
assert.ok(!("originalWidth" in cleared));
assert.equal(quality.verifiedOriginalMatches({...updated,...cleared}),false);
console.log("PASS fallback: all URLs fail without fabricating a 4MP result");

requests=[];
const cap=await verify({...image,originalCandidateUrls:[
 ...image.originalCandidateUrls,"https://cdn.example/original-d.jpg"
]},async url=>{requests.push(url);throw Error("404");},{maxCandidates:99});
assert.equal(cap.attempted,3);
assert.equal(requests.length,3);
const tinyCap=await verify(image,async url=>{requests.push(url);throw Error("404");},{maxCandidates:1});
assert.equal(tinyCap.attempted,1);
const none=await verify({url:"https://cdn.example/preview.jpg"},async()=>{throw Error("unexpected loader");});
assert.equal(none.status,"no-original");
assert.equal(none.attempted,0);
console.log("PASS fallback: strict 1-3 candidate bound and no candidate case");

let cancelled=false,loaded=0;
const stopped=await verify(image,async()=>{loaded++;cancelled=true;return {width:4500,height:3000};},{
 isCancelled:()=>cancelled
});
assert.equal(stopped.status,"cancelled");
assert.equal(loaded,1);
assert.deepEqual(patch(image,stopped),{});
const invalid=await verify(image,async()=>({width:0,height:0}),{maxCandidates:2});
assert.equal(invalid.attempted,2);
assert.equal(invalid.failed,2);
assert.equal(invalid.status,"unverified");
console.log("PASS fallback: cancellation prevents writes and invalid dimensions do not count");

const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
assert.ok(gallery.includes("JingSouGalleryQuality.verifyCandidates(image,"));
assert.ok(gallery.includes("JingSouGalleryQuality.verifyCandidates(\n       shot.image,"));
assert.ok(gallery.includes("JingSouGalleryQuality.verificationPatch(current,checked)"));
assert.ok(gallery.includes("JingSouGalleryQuality.verificationPatch(image,checked)"));
assert.ok(gallery.includes("JingSouGalleryQuality.mapLimit(snapshots,3"));
assert.ok(gallery.includes("const latest=(await chrome.storage.local.get(key))[key]"));
assert.ok(gallery.includes("if(JingSouGalleryQuality.chooseOriginalCandidate(image).url!==shot.candidate.url)return image;"));
console.log("PASS fallback: single and bulk gallery wiring preserve re-read and 3-image limit");
console.log("PASS v1.20 original candidate fallback suite: 7 test scenarios.");
