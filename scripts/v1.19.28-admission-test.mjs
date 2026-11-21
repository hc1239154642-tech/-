import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("background.js","utf8");
assert.ok(!source.includes("keys.slice(100)"),"audit must not silently truncate at 100");
const start=source.indexOf("let downloadAuditQueue=");
const end=source.indexOf("function downloadFailureCategory(",start);
assert.ok(start>=0&&end>start);
const store={downloadAudit:{}};
for(let i=0;i<500;i++)store.downloadAudit[i]={id:i,status:"completed",taskId:"task",resultId:"img"+i,updatedAt:i};
const persistent=new Map();
const JingSouDownloadLedger={
  async migrate(audit){for(const row of Object.values(audit||{}))if(!persistent.has(row.id))persistent.set(row.id,{...row});},
  async get(id){return persistent.get(id);},
  async put(row){persistent.set(row.id,{...row});}
};
const chrome={storage:{local:{
  async get(){return {downloadAudit:store.downloadAudit};},
  async set(v){Object.assign(store,v);}
}}};
const context=vm.createContext({chrome,JingSouDownloadLedger,Promise,Number,Object,Math,Date,console,String});
vm.runInContext(source.slice(start,end),context);
await context.updateDownloadAudit(500,{status:"queued",taskId:"task",resultId:"img500"});
assert.equal(persistent.size,501,"all records must remain in durable ledger");
assert.equal(Object.keys(store.downloadAudit).length,201,"compatibility snapshot remains bounded");
assert.equal(store.downloadAudit["500"].status,"queued");
await context.updateDownloadAudit(500,{status:"completed"});
await context.updateDownloadAudit(500,{status:"downloading"});
assert.equal(persistent.get(500).status,"completed","terminal state must not regress");
await context.updateDownloadAudit(3000,{status:"completed"});
assert.equal(store.downloadAudit["3000"],undefined,"foreign downloads must not enter audit");
const reservationStart=source.indexOf("const activeDownloadKeys=new Set()");
const reservationEnd=source.indexOf("async function downloadImages(",reservationStart);
assert.ok(reservationStart>=0&&reservationEnd>reservationStart);
vm.runInContext(source.slice(reservationStart,reservationEnd).replace("const activeDownloadKeys=","var activeDownloadKeys="),context);
const item={taskId:"test",resultId:"bing:1"};
const [first,second]=await Promise.all([context.reserveDownloadIdentity(item),context.reserveDownloadIdentity(item)]);
assert.equal(first!==null||second!==null,true);
assert.equal([first,second].filter(x=>x!==null).length,1,"only one concurrent reservation allowed");
const key=first||second;
vm.runInContext("activeDownloadKeys.delete("+JSON.stringify(key)+")",context);
store.downloadAudit["700"]={id:700,taskId:"test",resultId:"bing:1",status:"downloading"};
assert.equal(await context.reserveDownloadIdentity(item),null,"active Chrome download prevents duplicate");
store.downloadAudit["700"].status="interrupted";
assert.ok(await context.reserveDownloadIdentity(item),"interrupted attempt may be retried");
console.log("PASS v1.19.28 durable 500+ retention, bounded cache, terminal states and concurrency admission");
