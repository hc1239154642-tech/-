import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const code=fs.readFileSync("download-ledger.js","utf8");
const context=vm.createContext({globalThis:{},Set,Object,Date,Number,String,Math,Promise,Error,indexedDB:undefined});
vm.runInContext(code,context);
const ledger=context.globalThis.JingSouDownloadLedger;
const now=Date.UTC(2026,10,21);
const DAY=86400000;
const records=[
{id:1,status:"completed",updatedAt:now-91*DAY},
{id:2,status:"interrupted",updatedAt:now-16*DAY},
{id:3,status:"canceled",updatedAt:now-31*DAY},
{id:4,status:"downloading",updatedAt:now-200*DAY},
{id:5,status:"queued",updatedAt:now-400*DAY},
{id:6,status:"completed",updatedAt:now-DAY},
{id:7,status:"completed",updatedAt:0},
{id:8,status:"completed",updatedAt:now+DAY},
];
const ids=(opts)=>Array.from(ledger.eligibleForCleanup(records,{now,...opts})).sort((a,b)=>a-b);
assert.deepEqual(ids({days:30}),[1,3]);
assert.deepEqual(ids({days:15}),[1,2,3]);
assert.deepEqual(ids({days:90}),[1]);
assert.deepEqual(ids({days:7,statuses:["interrupted"]}),[2]);
assert.deepEqual(ids({days:7,statuses:["downloading","queued"]}),[]);
const manager=fs.readFileSync("quality-manager.js","utf8");
const html=fs.readFileSync("gallery.html","utf8");
assert.match(manager,/const PAGE_SIZE=40/);
assert.match(manager,/JingSouDownloadLedger\.remove\(ids\)/);
assert.match(manager,/qualityBackupAcknowledged/);
assert.match(manager,/refreshDurableAudit/);
assert.ok(!manager.includes("audit={...snapshot,...audit}"),"deleted legacy cache must not resurrect history");
for(const id of ["qualityCleanup","qualityExportCleanup","qualityCleanupDays","qualityBackupAcknowledged","qualityPrev","qualityNext","qualityPageInfo"])assert.ok(html.includes('id="'+id+'"'),id);
assert.match(code,/db\.transaction\(\[STORE,CHECKS\],"readwrite"\)/);
assert.ok(code.includes('!["completed","interrupted","canceled"].includes'));
console.log("PASS v1.19.28 retention eligibility, active-task protection, backup confirmation and 40-row UI pagination");
