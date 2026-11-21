import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {Aria2Provider,validateUrl,normalizeSettings,parseStatus}=require("../providers/aria2-provider.js");
for(const url of [
  "http://example.com/a.jpg","http://localhost/x","https://localhost/x",
  "https://192.168.1.1/a","https://127.0.0.1/x",
  "https://example.local/a","https://user:pass@example.com/x",
  "https://[::1]/x","file:///tmp/a.jpg","data:image/png;base64,AAA",
  "https://example.com/x#fragment"])assert.throws(()=>validateUrl(url));
assert.equal(validateUrl("https://images.example.com/photo.jpg"),"https://images.example.com/photo.jpg");
assert.deepEqual(normalizeSettings({concurrency:99,connections:0,retries:99}),{concurrency:12,connections:1,retries:5});
const gid="0123456789abcdef";const calls=[];
const bridge=async req=>{
  calls.push(req);
  if(req.op==="capabilities")return {ok:true,data:{provider:"aria2",available:true}};
  if(req.op==="enqueue")return {ok:true,data:{gid}};
  if(req.op==="status")return {ok:true,data:{gid,status:"complete",completedLength:"1000",totalLength:"1000",downloadSpeed:"0"}};
  return {ok:true,data:{gid}};
};
const provider=new Aria2Provider(bridge);
const job=await provider.enqueue({taskId:"t1",resultId:"bing:11",url:"https://images.example.com/original.png"});
assert.equal(job.status,"queued");
assert.equal(calls[0].op,"enqueue");
assert.equal(calls[0].args.settings.connections,4);
assert.equal(job.providerJobId,gid);
const done=await provider.getStatus(job);
assert.equal(done.status,"completed");
assert.equal(done.verification,"unverified");
assert.equal(done.bytesReceived,1000);
await provider.pause(job);await provider.resume(job);await provider.cancel(job);
assert.deepEqual(calls.slice(-3).map(x=>x.op),["pause","resume","cancel"]);
assert.equal(parseStatus({gid,status:"error",errorCode:"3"},job).status,"interrupted");
assert.equal(parseStatus({gid,status:"paused"},job).status,"paused");
await assert.rejects(()=>provider.enqueue({taskId:"t1",resultId:"r",url:"http://example.com"}));
await assert.rejects(()=>provider.getStatus({providerJobId:"bad"}));
const payload=JSON.stringify(calls);
assert.ok(!payload.includes("Cookie"));
assert.ok(!payload.includes("Authorization"));
console.log("PASS aria2 transport contract, states, safety validation, manual controls");
