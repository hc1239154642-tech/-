import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:26|2[7-9]|[3-9][0-9]+)$/);

const start=bg.indexOf("let downloadAuditQueue=");
const end=bg.indexOf("\nasync function ensureOffscreenDocument(",start);
assert.ok(start>=0 && end>start);
let onChanged=null;
let nextId=77;
let fastState="in_progress";
const db={downloadAudit:{}};
const chrome={
  storage:{local:{
    async get(key){return key==="downloadAudit"?{downloadAudit:db.downloadAudit}:
      {downloadFormat:"original",downloadConcurrency:1,downloadFolder:"镜搜图片",downloadNameTemplate:"{index}-{name}"};},
    async set(values){Object.assign(db,values);}
  }},
  downloads:{
    onChanged:{addListener(fn){onChanged=fn;}},
    async download(){return nextId;},
    async search(){return [{state:fastState,bytesReceived:2048,totalBytes:2048,mime:"image/jpeg"}];}
  }
};
const ctx=vm.createContext({chrome,Number,String,Math,Array,Object,Date,URL,Promise,console,
  setTimeout(fn){fn();}});
vm.runInContext(bg.slice(start,end),ctx);
assert.equal(typeof onChanged,"function");
onChanged({id:9999,state:{current:"complete"}});
await ctx.updateDownloadAudit(9999,{bytesReceived:5000});
assert.deepEqual(Object.keys(db.downloadAudit),[],"unrelated Chrome download must not create an audit record");
onChanged({id:9998,state:{current:"interrupted"},error:{current:"NETWORK_FAILED"}});
await ctx.updateDownloadAudit(9998,{bytesReceived:100});
assert.equal(db.downloadAudit["9998"],undefined);

const image={url:"https://example.test/preview.jpg",originalUrl:"https://images.test/original.jpg",
  resultId:"bing-visual:1",width:300,height:200,originalLinkStatus:"candidate"};
const queued=await ctx.downloadImages([image]);
assert.equal(queued.queued,1);
assert.equal(db.downloadAudit["77"].status,"queued");
assert.ok(!JSON.stringify(db.downloadAudit).includes("https://"));
onChanged({id:77,state:{current:"complete"}});
await ctx.updateDownloadAudit(77,{bytesReceived:2048});
assert.equal(db.downloadAudit["77"].status,"completed");
onChanged({id:77,state:{current:"in_progress"}});
await ctx.updateDownloadAudit(77,{status:"downloading"});
assert.equal(db.downloadAudit["77"].status,"completed");
console.log("PASS unknown browser download IDs are ignored; only JingSou ID events are tracked");

nextId=78;
fastState="complete";
await ctx.downloadImages([image]);
assert.equal(db.downloadAudit["78"].status,"completed");
assert.equal(db.downloadAudit["78"].reportedMime,"image/jpeg");
assert.equal(db.downloadAudit["78"].bytesReceived,2048);
assert.ok(!("filePath" in db.downloadAudit["78"]));
assert.ok(!("url" in db.downloadAudit["78"]));
console.log("PASS immediate completion and browser-reported MIME are retained without private URLs");

const ga=gallery.indexOf("function sniffImageFormat(");
const gb=gallery.indexOf("function summarizeDownloadAudit(",ga);
assert.ok(ga>=0&&gb>ga);
const formatContext=vm.createContext({Uint8Array,Array,String,Number});
vm.runInContext(gallery.slice(ga,gb),formatContext);
const sniff=x=>formatContext.sniffImageFormat(Uint8Array.from(x));
assert.equal(sniff([137,80,78,71,13,10,26,10]),"PNG");
assert.equal(sniff([255,216,255,224]),"JPEG");
assert.equal(sniff([...Buffer.from("GIF89a")]),"GIF");
assert.equal(sniff([...Buffer.from("RIFF"),0,0,0,0,...Buffer.from("WEBP")]),"WebP");
assert.equal(sniff([0,0,0,20,...Buffer.from("ftypavif")]),"AVIF");
assert.equal(sniff([66,77]),"BMP");
assert.equal(sniff([60,104,116,109,108,62]),"");
assert.match(gallery,/bitmap=await createImageBitmap\(file\)/);
assert.match(gallery,/new Uint8Array\(await file\.slice\(0,32\)\.arrayBuffer\(\)\)/);
assert.match(gallery,/file\.size\/1048576/);
assert.match(html,/id="verifySavedFile"/);
assert.match(html,/id="verifiedFileResult"/);
console.log("PASS user-selected saved image is locally decoded for real file type, pixel size, and bytes");
console.log("JINGSOU_1_19_26_SCOPED_AUDIT_OK");
