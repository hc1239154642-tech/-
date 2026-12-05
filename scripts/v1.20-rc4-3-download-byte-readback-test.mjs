import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const core=require("../quality-core.js");
const file={format:"JPEG",width:4096,height:3072,size:483921};
const base={status:"completed",expectedWidth:4000,expectedHeight:3000,
 bytesReceived:file.size,totalBytes:file.size,reportedMime:"image/jpeg"};
const ok=core.checkFile(file,base);
assert.equal(ok.status,"verified-pass");
assert.equal(ok.reason,"PIXELS_AND_TRANSFER_BYTES_MATCH");
assert.equal(ok.originalAuthenticity,"not-established");
assert.equal(core.transferProof(base,file.size).matched,true);
const groups=core.summarize({"902":{id:902,taskId:"rc43",resultId:"bing:photo",
 status:"completed",bytesReceived:file.size,totalBytes:file.size,
 verifiedOriginalWidth:4000,verifiedOriginalHeight:3000,reportedMime:"image/jpeg",
 updatedAt:1}},{"902":ok});
assert.equal(groups[0].verified,true);
assert.equal(groups[0].attempts[0].verification.status,"verified-pass");
const cases=[
 [{...base,status:"queued"},"DOWNLOAD_NOT_COMPLETE"],
 [{...base,status:"interrupted"},"DOWNLOAD_NOT_COMPLETE"],
 [{...base,bytesReceived:0},"BROWSER_BYTES_MISSING"],
 [{...base,totalBytes:0},"PIXELS_AND_TRANSFER_BYTES_MATCH"],
 [{...base,bytesReceived:file.size-1},"BROWSER_TRANSFER_INCOMPLETE"],
 [{...base,totalBytes:file.size+1},"BROWSER_TRANSFER_INCOMPLETE"],
 [{...base,bytesReceived:file.size+1,totalBytes:file.size+1},"SELECTED_FILE_SIZE_MISMATCH"],
 [{...base,reportedMime:"image/png"},"MIME_HEADER_MISMATCH"],
 [{...base,expectedWidth:5000},"BELOW_DECLARED_DIMENSIONS"],
 [{...base,expectedWidth:0,expectedHeight:0,previewWidth:0,previewHeight:0},"NO_DIMENSION_BASELINE"]
];
for(const [record,expected] of cases)
 assert.equal(core.checkFile(file,record).reason,expected,expected);
assert.equal(core.checkFile({...file,format:""},base).status,"verified-fail");
assert.equal(core.checkFile({...file,size:0},base).status,"verified-fail");
const legacy=core.summarize({"1":{id:1,taskId:"legacy",resultId:"legacy:1",
 status:"completed",bytesReceived:0,totalBytes:0,updatedAt:2}},
 {"1":{status:"verified-pass",reason:"PIXEL_THRESHOLD_MET",width:4096,height:3072}});
assert.equal(legacy[0].verified,false,"old dimension-only checks must not inflate new complete-file verification");
const sanitized=core.json(groups);
assert.ok(!/https?:\/\//.test(sanitized));
assert.ok(sanitized.includes("PIXELS_AND_TRANSFER_BYTES_MATCH"));
const manager=readFileSync(new URL("../quality-manager.js",import.meta.url),"utf8");
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
assert.ok(manager.includes("JingSouDownloadLedger.putCheck"));
assert.ok(manager.includes("const f=input.files?.[0]"));
assert.ok(manager.includes("await createImageBitmap(f)"));
assert.ok(bg.includes("const [item]=await chrome.downloads.search({id:delta.id})"));
assert.ok(bg.includes("evidence.bytesReceived=Math.max(0,Number(item.bytesReceived)||0)"));
console.log("PASS RC4.3: browser completed + byte equality + MIME + decoded pixel evidence required");
console.log("PASS RC4.3: no URL leakage; legacy checks cannot claim verified complete-file");
