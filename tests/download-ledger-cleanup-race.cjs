'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const background=fs.readFileSync('background.js','utf8'),manager=fs.readFileSync('quality-manager.js','utf8');
const range=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const cache={downloadAudit:{'1':{id:1,status:'completed',taskId:'t'}},downloadQualityChecks:{}};
const rows=new Map([[1,{id:1,status:'completed',taskId:'t'}]]);
let release,started;
const paused=new Promise(resolve=>release=resolve),entered=new Promise(resolve=>started=resolve);
let lock=Promise.resolve(),once=true;
const ledger={
 withLock(fn){const next=lock.then(fn);lock=next.catch(()=>{});return next;},
 async migrate(){if(once){once=false;started();await paused;}},
 async get(id){return rows.get(id);},
 async put(row){rows.set(row.id,row);},
 async snapshot(){return {rows:[...rows.values()],checks:[]};},
 signature(ids,records,checks){return JSON.stringify(ids.map(id=>[id,records.find(r=>r.id===id),checks.find(r=>r.downloadId===id)]));},
 async remove(ids){for(const id of ids)rows.delete(id);return {deleted:ids.length,skipped:0};}
};
const storage={async get(keys){if(typeof keys==='string')keys=[keys];return Object.fromEntries(keys.map(k=>[k,cache[k]]));},async set(data){Object.assign(cache,data);}};
const c=vm.createContext({JingSouDownloadLedger:ledger,chrome:{storage:{local:storage}},Object,String,Date,Number,Promise,Set});
vm.runInContext(range(background,'let downloadAuditQueue=','function downloadFailureCategory('),c);
const cleanup=range(manager,'const result=await JingSouDownloadLedger.withLock(async()=>{','      await refreshDurableAudit();');
vm.runInContext('async function cleanup(ids,signature){'+cleanup+'return result;}',c);
(async()=>{
 const update=c.updateDownloadAudit(1,{status:'completed'});
 await entered;
 const signature=ledger.signature([1],[...rows.values()],[]);
 const remove=c.cleanup([1],signature);
 release();
 await update;
 await assert.rejects(remove,/重新备份/);
 assert.equal(rows.has(1),true);
 await c.cleanup([1],ledger.signature([1],[...rows.values()],[]));
 assert.equal(rows.has(1),false);
 assert.equal(cache.downloadAudit['1'],undefined);
 console.log('PASS background update and cleanup serialize without resurrecting deleted records');
})().catch(error=>{console.error(error);process.exitCode=1;});
