import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const quality=require("../gallery-quality.js");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");

const begin=gallery.indexOf("function chooseQualityDownload(image, preferOriginal) {");
const end=gallery.indexOf("\nasync function downloadSingleImage(",begin);
assert.ok(begin>=0&&end>begin,"production download choice function changed");
const choose=vm.runInNewContext(gallery.slice(begin,end)+"\nchooseQualityDownload",{
  JingSouGalleryQuality:quality,Boolean,Number,String
});

const image={
 resultId:"bing:42",engineId:"bing-visual",
 url:"https://thumbs.example/300.jpg",
 originalUrl:"https://cdn.example/stale-full.jpg",
 originalCandidateUrl:"https://cdn.example/current-8000.jpg",
 originalCandidateUrls:["https://cdn.example/current-8000.jpg"],
 width:300,height:200,originalWidth:4000,originalHeight:3000,
 originalVerified:true,verifiedOriginalUrl:"https://cdn.example/stale-full.jpg"
};
const current=choose(image,true);
assert.equal(current.url,image.originalCandidateUrl,
 "re-search and download must not reuse previous originalUrl");
assert.equal(current.quality,"original-candidate-unverified",
 "old verification of a different candidate cannot qualify this original");
assert.equal(current.confirmed,false);
assert.equal(choose(image,false).url,image.url);

const checked={...image,verifiedOriginalUrl:image.originalCandidateUrl};
assert.equal(choose(checked,true).quality,"verified-original");
assert.equal(choose(checked,true).confirmed,true);
const verifiedSmall={...checked,originalWidth:120,originalHeight:100,
 width:400,height:300};
assert.equal(choose(verifiedSmall,true).url,verifiedSmall.url);
assert.equal(choose(verifiedSmall,true).quality,"original-smaller-than-preview");

const selectedSection=gallery.slice(gallery.indexOf("async function searchSelected() {"),
 gallery.indexOf("\nasync function ",gallery.indexOf("async function searchSelected() {")+20));
assert.ok(selectedSection.includes('const chosen=chooseQualityDownload(image,$("#preferOriginal").checked);'));
assert.ok(selectedSection.includes('const value=chosen.url;'));
assert.ok(!selectedSection.includes('image.originalUrl || image.url'));
assert.ok(gallery.includes("const selected=chooseQualityDownload(image,preferOriginal);"));
console.log("PASS v1.20 RC: selected-image re-search, single download and batch download share current quality decision");
