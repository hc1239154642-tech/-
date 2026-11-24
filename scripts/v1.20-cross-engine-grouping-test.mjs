import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const dedup=require("../gallery-cross-engine.js");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../gallery.css",import.meta.url),"utf8");

const base=(id,engine,url,original=url,extra={})=>({
 resultId:id,engineId:engine,url,originalUrl:original,width:640,height:480,...extra
});
const original="https://img.example.net/content/master.jpg";
const cross=[
 base("bing:0","bing-visual","https://www.bing.com/th?id=A",original,
    {originalCandidateUrl:original,width:640,height:480}),
 base("google:0","google-lens","https://encrypted.googleusercontent.com/thumb1",original,
    {originalCandidateUrl:original,width:500,height:300}),
 base("yandex:0","yandex","https://yandex.com/thumb2",original,
    {originalCandidateUrl:original,width:700,height:500})
];
const grouped=dedup.view(cross);
assert.equal(grouped.raw,3);
assert.equal(grouped.unique,1);
assert.equal(grouped.collapsed,2);
assert.equal(grouped.images[0]._sameSourceCount,3);
assert.equal(grouped.images[0]._sameSourceEngines,3);
assert.equal(grouped.images[0].resultId,"yandex:0");
assert.deepEqual(grouped.images[0]._sameSourceResultIds,
  ["bing:0","google:0","yandex:0"]);
assert.equal(cross[0]._sameSourceCount,undefined);
assert.deepEqual(cross.map(x=>x.resultId),["bing:0","google:0","yandex:0"]);
console.log("PASS P1.01: identical direct-original URLs collapse in view only; engine cards persist");

const verifiedCross=[
 cross[0],
 {...cross[1],originalWidth:4000,originalHeight:3000,originalVerified:true,
   verifiedOriginalUrl:original},
 cross[2]
];
assert.equal(dedup.view(verifiedCross).images[0].resultId,"google:0");
const stale={...verifiedCross[1],originalCandidateUrl:"https://img.example.net/changed.jpg"};
assert.equal(dedup.verified(stale),false);
assert.equal(dedup.group([cross[0],stale]).unique,2);
console.log("PASS P1.02: real URL-bound pixel proof wins; stale proof cannot elevate an unrelated URL");

const preview="https://thumb.example.net/placeholder.jpg";
const sharedPreview=[
 base("a:0","a",preview,"https://cdn-a.example.net/photo-A.jpg",
   {originalCandidateUrl:"https://cdn-a.example.net/photo-A.jpg"}),
 base("b:0","b",preview,"https://cdn-b.example.net/photo-B.jpg",
   {originalCandidateUrl:"https://cdn-b.example.net/photo-B.jpg"})
];
assert.equal(dedup.group(sharedPreview).unique,2,
 "same thumbnail is NOT proof that two distinct original URLs are identical");
assert.equal(dedup.group([
 base("a:0","a","https://a.example.net/imgs/flower.jpg"),
 base("b:0","b","https://b.example.net/imgs/flower.jpg")
]).unique,2,"same filename from unrelated hosts may never collapse");
console.log("PASS P1.03: different originals and unrelated hosts remain independent");

const signedA="https://cdn.example.net/img.jpg?width=800&token=abc&X-Amz-Signature=one";
const signedB="https://cdn.example.net/img.jpg?width=800&token=abc&X-Amz-Signature=two";
assert.equal(dedup.group([base("a:1","a",signedA),base("b:1","b",signedB)]).unique,2);
const cropA="https://cdn.example.net/img.jpg?crop=top";
const cropB="https://cdn.example.net/img.jpg?crop=bottom";
assert.equal(dedup.group([base("a:2","a",cropA),base("b:2","b",cropB)]).unique,2);
assert.equal(dedup.group([
 base("a:3","a","https://cdn.example.net/img.jpg?utm_source=bing#preview"),
 base("b:3","b","https://cdn.example.net/img.jpg?utm_medium=site")
]).unique,1);
console.log("PASS P1.04: signed URLs and crop params stay distinct; harmless tracking removed");

const dataImages=[
 base("a:5","a","data:image/png;base64,AAAA"),
 base("b:5","b","data:image/png;base64,AAAA")
];
assert.equal(dedup.group(dataImages).unique,2,
  "untrusted data URIs should not be used as shared image fingerprints");
assert.equal(dedup.group([
 base("a:6","a","invalid://image"),base("b:6","b","invalid://image")
]).unique,2);
assert.equal(dedup.group([
 base("a:7","a","https://site.test/pic.png#one"),
 base("b:7","b","https://site.test/pic.png#two")
]).unique,1);
assert.equal(dedup.group([
 base("a:8","a","https://name:pass@site.test/pic.png"),
 base("b:8","b","https://name:pass@site.test/pic.png")
]).unique,2);
console.log("PASS P1.05: invalid/data/credentialed URLs excluded; fragments ignored");

const sameEngine=[
 base("a:0","a","https://imgs.test/a.png"),
 base("a:1","a","https://imgs.test/a.png"),
 base("b:0","b","https://imgs.test/b.png")
];
assert.equal(dedup.group(sameEngine).unique,2);
assert.equal(dedup.view(sameEngine).images[0]._sameSourceEngines,1);
assert.equal(dedup.view(sameEngine).images[0]._sameSourceCount,2);
const big=Array.from({length:1000},(_,i)=>base("e:"+i,"engine"+i,
 "https://images.test/sources/"+(i%41)+".png"));
assert.equal(dedup.group(big).unique,41);
assert.equal(dedup.group(big).raw,1000);
assert.equal(dedup.group(big).collapsed,959);
console.log("PASS P1.06: per-engine duplicates handled without destructively altering 1000 result records");

// UI integration must not repurpose the 8-button source-sidebar grid.
assert.ok(html.includes('id="sameSourceView"'));
assert.ok(html.includes('id="sameSourceStatus"'));
assert.ok(html.includes('<script src="gallery-cross-engine.js"></script>'));
assert.ok(gallery.includes('state.sameSourceView?JingSouCrossEngine.view(state.visible):null'));
assert.ok(gallery.includes("state.sameSourceView=event.target.checked"));
assert.ok(gallery.includes("const groupStatus=$(\"#sameSourceStatus\")"));
assert.ok(gallery.includes('hint.className="same-source-badge"'));
assert.ok(gallery.includes('state.selected.has(resultSelectionId(image))'));
assert.ok(css.includes(".source-view-toggle"));
assert.ok(css.includes(".same-source-status"));
assert.ok(!html.includes('id="sameSourceView" class="source-actions"'));
console.log("PASS P1.07: view controls wired outside sidebar and selection IDs unchanged");

console.log("PASS v1.20 same-source grouping: 7 offline regression groups.");
