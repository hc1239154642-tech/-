import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src=fs.readFileSync("download-ledger.js","utf8");
const context=vm.createContext({globalThis:{},Object,Number,Error,String,Set,Promise,indexedDB:undefined});
vm.runInContext(src,context);
const api=context.globalThis.JingSouDownloadLedger;
assert.ok(api);
const clean=api.clean({
  id:19,taskId:"task1",resultId:"image:2",sourceEngine:"bing",
  originalLinkStatus:"candidate",status:"interrupted",updatedAt:123,
  originalUrl:"https://example.org/private.jpg?token=secret",
  filename:"C:\\Users\\Alice\\photo.png",
  errorCode:"NETWORK_FAILED"
});
assert.equal(clean.id,19);
assert.equal(clean.attemptId,"chrome-19");
assert.equal(clean.sourceEngine,"bing");
assert.equal(clean.originalLinkStatus,"candidate");
assert.equal(clean.originalUrl,undefined);
assert.equal(clean.filename,undefined);
assert.ok(!JSON.stringify(clean).includes("secret"));
const check=api.clean({downloadId:19,status:"verified-pass",width:3840,height:2160,bytes:100000,
  localPath:"C:\\Users\\Alice\\photo.png"},true);
assert.equal(check.downloadId,19);
assert.equal(check.localPath,undefined);
assert.throws(()=>api.clean({id:-1}));
assert.throws(()=>api.clean({id:"not-an-id"}));
assert.equal(api.clean({id:3,resultId:"https://example.com/img?token=abc"}).resultId,"[URL_REDACTED]");
assert.equal(api.clean({id:4,resultId:"C:\\Users\\Secret\\abc.png"}).resultId,"[PATH_REDACTED]");
console.log("PASS durable ledger whitelist, privacy redaction, ID and quality schemas");
