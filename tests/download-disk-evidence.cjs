'use strict';
const A=require('node:assert/strict'),Disk=require('../download-disk-evidence.js');
const fs=require('node:fs');
const qualityManagerSource=fs.readFileSync('quality-manager.js','utf8');
A.ok(qualityManagerSource.includes('durableAudit=Object.fromEntries(latest.rows.map'),'quality cleanup must retain a raw durable snapshot separately from the live view');
A.ok(qualityManagerSource.includes('const latest=await JingSouDownloadLedger.snapshot()'),'quality manager must reread after disk probes');
A.ok(qualityManagerSource.includes('if(durableRefreshPromise){durableRefreshAgain=true;return durableRefreshPromise;}'),'storage change bursts must coalesce instead of spawning overlapping disk probes');
A.ok(qualityManagerSource.includes('}while(durableRefreshAgain);'),'a coalesced refresh must run once more after concurrent ledger changes settle');
A.ok(qualityManagerSource.includes('JingSouDownloadLedger.signature(ids,Object.values(durableAudit)'),'cleanup signature must use persisted rows, not transient view flags');
const nestedAttempt={id:899,status:'completed',taskId:'nested',taskCreatedAt:1,resultId:'nested-result',sourceEngine:'google',sourceEvidence:{original:{url:'https://img.example/original.jpg',sha256:'a'.repeat(64)},candidates:[{url:'https://img.example/preview.jpg',role:'preview'}]}};
A.equal(Disk.sameAttempt(nestedAttempt,JSON.parse(JSON.stringify(nestedAttempt))),true,'fresh storage readbacks with nested source evidence compare structurally');
A.equal(Disk.sameAttempt(nestedAttempt,{...nestedAttempt,sourceEvidence:{...nestedAttempt.sourceEvidence,original:{...nestedAttempt.sourceEvidence.original,sha256:'b'.repeat(64)}}}),false,'a nested original-byte evidence mutation invalidates the disk-probe CAS');
A.equal(Disk.sameAttempt(nestedAttempt,{...nestedAttempt,diskProbeId:'volatile',diskEvidenceFresh:true}),true,'probe lease and view freshness remain excluded from attempt identity');
require('../download-ledger.js');
const Ledger=globalThis.JingSouDownloadLedger;
const probeRecord={id:900,taskId:'task',taskCreatedAt:100,resultId:'probe-result',sourceEngine:'google',status:'completed',updatedAt:1,diskProbeId:'900:1000:1:abc'};
A.equal(Ledger.clean(probeRecord).diskProbeId,probeRecord.diskProbeId,'disk probe lease must survive the durable ledger allowlist');
A.throws(()=>Ledger.clean({...probeRecord,diskProbeId:'bad probe'}),/INVALID_DISK_PROBE_ID/);
A.equal(Ledger.publicRecord(probeRecord).diskProbeId,undefined,'public ledger rows must not expose internal probe leases');
A.equal(Ledger.publicRecord(probeRecord).taskId,probeRecord.taskId,'public ledger projection retains durable identity');
const stableSignature=Ledger.signature([900],[probeRecord],[]);
A.equal(Ledger.signature([900],[{...probeRecord,fileExists:true,diskCheckedAt:1000,diskProbeId:'new-probe'}],[]),stableSignature,
 'volatile disk evidence refreshes must not invalidate cleanup backup signatures');
A.notEqual(Ledger.signature([900],[{...probeRecord,status:'interrupted'}],[]),stableSignature,
 'real attempt state changes must still invalidate cleanup backup signatures');
const ledgerSource=fs.readFileSync('download-ledger.js','utf8');
A.ok(ledgerSource.includes('rows.map(publicRecord)'),'public list must strip internal probe tokens');
A.ok(ledgerSource.includes('a.result.map(publicRecord)'),'public snapshot must strip internal probe tokens');

(async()=>{
 const rows=Array.from({length:60},(_,i)=>({id:i+1,status:'completed',taskId:'task',taskCreatedAt:100,resultId:'r'+i,sourceEngine:'engine',bytesReceived:100,totalBytes:100,verifiedOriginalSha256:'a'.repeat(64),photoEvidenceId:'photo',updatedAt:i,fileExists:true}));
 const persisted=new Map(rows.map(r=>[r.id,{...r}]));let active=0,max=0,calls=0;
 const ledger={async withLock(fn){return fn();},async get(id){return persisted.get(id);},async put(row){persisted.set(row.id,{...row});}};
 const downloads={async search({id}){calls++;active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,1));active--;if(id===53)throw Error('temporary');return [{id,state:'complete',exists:id!==54}];}};
 persisted.set(56,{...persisted.get(56),taskCreatedAt:101});
 const out=await Disk.refresh(rows,{downloads,ledger,now:()=>999}),byId=new Map(out.map(r=>[r.id,r]));
 A.equal(calls,49,'stale generation is rejected by the probe reservation before browser lookup');A.ok(max>1&&max<=6);A.equal(byId.get(60).fileExists,true);A.equal(byId.get(54).fileExists,false);
 A.equal(byId.get(53).fileExists,null);A.equal(byId.get(56).fileExists,null);A.equal(byId.get(10).fileExists,null);
 A.equal(persisted.get(54).fileExists,false);A.equal(persisted.get(56).taskCreatedAt,101);A.equal(persisted.get(53).fileExists,true);
 A.equal(byId.get(60).diskCheckedAt,999);
 A.equal(byId.get(60).diskEvidenceFresh,true);A.equal(byId.get(54).diskEvidenceFresh,true);
 A.equal(byId.get(53).diskEvidenceFresh,false);A.equal(byId.get(56).diskEvidenceFresh,false);A.equal(byId.get(10).diskEvidenceFresh,false);
 const activeRow={id:61,status:'downloading',taskId:'task',taskCreatedAt:100,resultId:'active',sourceEngine:'engine',bytesReceived:10,totalBytes:100,photoEvidenceId:'photo',fileExists:true,diskCheckedAt:1,diskProbeId:'stale-active-token'};
 const activeOut=await Disk.refresh([activeRow],{downloads,ledger,now:()=>1000});
 A.equal(activeOut[0].fileExists,null,'non-complete attempts must not retain stale disk existence');
 A.equal(activeOut[0].diskProbeId,undefined,'non-complete rows must not expose in-flight probe tokens');
 A.equal(activeOut[0].diskEvidenceFresh,false,'non-complete attempts cannot claim fresh disk evidence');
 const casFields=[
  ['id',999],['taskId','other-task'],['taskCreatedAt',101],['resultId','other-result'],
  ['sourceEngine','other-engine'],['status','interrupted'],['bytesReceived',99],['totalBytes',99],
  ['verifiedOriginalSha256','b'.repeat(64)],['photoEvidenceId','other-photo'],
  ['verifiedOriginalByteLength',999],['verifiedOriginalWidth',999],['verifiedOriginalHeight',999],
  ['quality','preview-only'],['reportedMime','image/jpeg'],['identityHash','other-identity'],
  ['retryMode','other-retry'],['reconciliationPending',true],
  ['updatedAt',999],['fileExists',false],['diskCheckedAt',999]
 ];
 for(const [field,value] of casFields){
  const original=rows[0],current={...original,[field]:value},store=new Map([[original.id,current]]);
  const guardedLedger={async withLock(fn){return fn();},async get(id){return store.get(id);},async put(row){store.set(row.id,{...row});}};
  const checked=await Disk.refresh([original],{downloads:{async search({id}){return [{id,state:'complete',exists:false}];}},ledger:guardedLedger,now:()=>1001});
  A.equal(checked[0].diskEvidenceFresh,false,'CAS must reject '+field+' drift');
  A.equal(store.get(original.id)[field],value,'CAS must not overwrite concurrent '+field+' change');
 }


 // An older query resolving after a newer query must not overwrite it.
 const raceRow={id:70,status:'completed',taskId:'race',taskCreatedAt:100,resultId:'race-result',sourceEngine:'google',bytesReceived:20,totalBytes:20,updatedAt:1,fileExists:true,diskCheckedAt:1,diskProbeId:'stale-view-token'};
 const raceStore=new Map([[70,{...raceRow,fileExists:true,diskCheckedAt:1}]]);
 let lockTail=Promise.resolve(),searchCount=0,releaseOld,signalOld;const oldGate=new Promise(r=>releaseOld=r),oldStarted=new Promise(r=>signalOld=r);
 const raceLedger={withLock(fn){const run=lockTail.then(fn);lockTail=run.catch(()=>{});return run;},async get(id){return raceStore.get(id);},async put(value){raceStore.set(value.id,{...value});}};
 const raceDownloads={async search({id}){searchCount++;if(searchCount===1){signalOld();await oldGate;return [{id,state:'complete',exists:true}];}return [{id,state:'complete',exists:false}];}};
 const older=Disk.refresh([raceRow],{downloads:raceDownloads,ledger:raceLedger,now:()=>1000});await oldStarted;
 const newer=Disk.refresh([raceRow],{downloads:raceDownloads,ledger:raceLedger,now:()=>2000}),newerResult=await newer;releaseOld();const olderResult=await older;
 A.equal(newerResult[0].diskEvidenceFresh,true);A.equal(newerResult[0].fileExists,false);
 A.equal(olderResult[0].diskEvidenceFresh,false);A.equal(raceStore.get(70).fileExists,false);
 A.equal(raceStore.get(70).diskCheckedAt,2000);
 A.equal(olderResult[0].diskProbeId,undefined,'internal probe token must not leak into completed task snapshots');A.equal(raceStore.get(70).diskProbeId,undefined);
 const changingRow={id:71,status:'completed',taskId:'race',taskCreatedAt:100,resultId:'changing-result',sourceEngine:'google',bytesReceived:20,totalBytes:20,updatedAt:1,fileExists:true,diskCheckedAt:1};
 const changingStore=new Map([[71,{...changingRow}]]);let releaseSearch,searchStarted;
 const waitSearch=new Promise(r=>releaseSearch=r),startedSearch=new Promise(r=>searchStarted=r);
 const changingLedger={withLock(fn){const run=lockTail.then(fn);lockTail=run.catch(()=>{});return run;},async get(id){return changingStore.get(id);},async put(value){changingStore.set(value.id,{...value});}};
 const changingProbe=Disk.refresh([changingRow],{downloads:{async search({id}){searchStarted();await waitSearch;return [{id,state:'complete',exists:false}];}},ledger:changingLedger,now:()=>3000});
 await startedSearch;
 await changingLedger.withLock(async()=>{const current=await changingLedger.get(71);await changingLedger.put({...current,status:'interrupted',updatedAt:2});});
 releaseSearch();const changingResult=await changingProbe;
 A.equal(changingResult[0].diskEvidenceFresh,false,'a concurrent status update invalidates an older disk probe');
 A.equal(changingStore.get(71).status,'interrupted','the older probe must not restore completed status');
 A.equal(changingStore.get(71).diskProbeId,undefined,'the superseded probe lease must be released after identity drift');

 const timeoutRow={id:88,status:'completed',taskId:'timeout',taskCreatedAt:100,resultId:'timeout-result',sourceEngine:'google',bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1};
 const timeoutStore=new Map([[88,{...timeoutRow}]]);
 const timeoutLedger={async withLock(fn){return fn();},async get(id){return timeoutStore.get(id);},async put(row){timeoutStore.set(row.id,{...row});}};
 const timeoutView=await Disk.refresh([timeoutRow],{downloads:{search(){return new Promise(()=>{});}},ledger:timeoutLedger,now:()=>4000,timeoutMs:5});
 A.equal(timeoutView[0].fileExists,null,'a hung browser query must not leave stale disk existence visible');
 A.equal(timeoutView[0].diskEvidenceFresh,false,'a timed-out query cannot claim fresh evidence');
 A.equal(timeoutStore.get(88).diskProbeId,undefined,'timeout must release the in-flight disk probe lease');

 // Two independent extension pages share the same six Web Lock slots.
 function createProbeLocks(){
  const slots=new Map();
  return {async request(name,options,callback){
   const opts=typeof options==="function"?{}:(options||{}),run=typeof options==="function"?options:callback;
   let slot=slots.get(name);if(!slot){slot={busy:false,queue:[]};slots.set(name,slot);}
   if(opts.ifAvailable){if(slot.busy)return run(null);}
   else if(slot.busy)await new Promise(resolve=>slot.queue.push(resolve));
   slot.busy=true;
   try{return await run({name});}
   finally{const next=slot.queue.shift();if(next)next();else slot.busy=false;}
  }};
 }
 const probeLocks=createProbeLocks();
 const pageRowsA=Array.from({length:6},(_,i)=>({id:1000+i,status:"completed",taskId:"page-a",taskCreatedAt:1,resultId:"a"+i,updatedAt:i}));
 const pageRowsB=Array.from({length:6},(_,i)=>({id:2000+i,status:"completed",taskId:"page-b",taskCreatedAt:1,resultId:"b"+i,updatedAt:i}));
 const makePageLedger=rows=>{const store=new Map(rows.map(row=>[row.id,{...row}]));return {
  async withLock(fn){return fn();},async get(id){return store.get(id);},async put(row){store.set(row.id,{...row});}
 };};
 let crossPageActive=0,crossPageMax=0;
 const crossPageDownloads={async search({id}){crossPageActive++;crossPageMax=Math.max(crossPageMax,crossPageActive);await new Promise(resolve=>setTimeout(resolve,2));crossPageActive--;return [{id,state:"complete",exists:true}];}};
 await Promise.all([
  Disk.refresh(pageRowsA,{downloads:crossPageDownloads,ledger:makePageLedger(pageRowsA),now:()=>5000,probeLocks}),
  Disk.refresh(pageRowsB,{downloads:crossPageDownloads,ledger:makePageLedger(pageRowsB),now:()=>5000,probeLocks})
 ]);
 A.ok(crossPageMax>1&&crossPageMax<=6,"task-center and quality-page probes share one six-slot cross-context query budget");

 // Two pages refreshing the same download must share one per-download
 // lease, not overwrite each other's diskProbeId and issue duplicate searches.
 const duplicateLocks=createProbeLocks(),duplicateRow={id:2500,status:'completed',taskId:'same-task',taskCreatedAt:1,resultId:'same-result',sourceEngine:'google',updatedAt:1};
 const duplicateLedger=makePageLedger([duplicateRow]);let duplicateCalls=0;
 const duplicateDownloads={async search({id}){duplicateCalls++;await new Promise(resolve=>setTimeout(resolve,4));return [{id,state:'complete',exists:true}];}};
 const duplicateResults=await Promise.all([
  Disk.refresh([duplicateRow],{downloads:duplicateDownloads,ledger:duplicateLedger,now:()=>7000,probeLocks:duplicateLocks}),
  Disk.refresh([duplicateRow],{downloads:duplicateDownloads,ledger:duplicateLedger,now:()=>7001,probeLocks:duplicateLocks})
 ]);
 A.equal(duplicateCalls,1,'concurrent pages must not launch duplicate disk probes for the same download');
 A.equal(duplicateResults.filter(result=>result[0].diskEvidenceFresh).length,1,'only the page holding the per-download lease may publish fresh evidence');
 A.equal((await duplicateLedger.get(2500)).diskProbeId,undefined,'the winning probe must clear its durable lease');

 // A timed-out caller must still retain the per-download lock while the
 // underlying Chrome promise is pending; another page cannot duplicate it.
 const sameStuckLocks=createProbeLocks(),sameStuckResolvers=[];
 const sameStuckRow={id:3500,status:'completed',taskId:'same-stuck',taskCreatedAt:1,resultId:'same-stuck-result',updatedAt:1};
 let sameStuckCallsA=0,sameStuckCallsB=0;
 const sameStuckA={search(){sameStuckCallsA++;return new Promise(resolve=>sameStuckResolvers.push(()=>resolve([{id:3500,state:'complete',exists:true}])));}};
 const sameStuckB={async search(){sameStuckCallsB++;return [{id:3500,state:'complete',exists:true}];}};
 const sameStuckLedger=makePageLedger([sameStuckRow]);
 await Disk.refresh([sameStuckRow],{downloads:sameStuckA,ledger:sameStuckLedger,now:()=>8000,timeoutMs:5,probeLocks:sameStuckLocks});
 A.equal(sameStuckCallsA,1,'the first same-download query starts once');
 await Disk.refresh([sameStuckRow],{downloads:sameStuckB,ledger:sameStuckLedger,now:()=>8001,timeoutMs:5,probeLocks:sameStuckLocks});
 A.equal(sameStuckCallsB,0,'a timed-out but still-running Chrome query retains the per-download lock');
 for(const release of sameStuckResolvers)release();
 await new Promise(resolve=>setTimeout(resolve,0));

 // A caller timeout must not free a global slot while Chrome's underlying
 // downloads.search promise is still pending in another extension page.
 const stuckLocks=createProbeLocks(),stuckResolvers=[];
 let stuckActive=0,stuckMax=0,stuckCallsA=0,stuckCallsB=0;
 const stuckDownloadsA={search({id}){stuckCallsA++;stuckActive++;stuckMax=Math.max(stuckMax,stuckActive);return new Promise(resolve=>stuckResolvers.push(()=>{stuckActive--;resolve([{id,state:"complete",exists:true}]);}));}};
 const stuckDownloadsB={async search({id}){stuckCallsB++;return [{id,state:"complete",exists:true}];}};
 const stuckRowsA=Array.from({length:6},(_,i)=>({id:3000+i,status:"completed",taskId:"stuck-a",taskCreatedAt:1,resultId:"a"+i,updatedAt:i}));
 const stuckRowsB=Array.from({length:6},(_,i)=>({id:4000+i,status:"completed",taskId:"stuck-b",taskCreatedAt:1,resultId:"b"+i,updatedAt:i}));
 const firstStuck=Disk.refresh(stuckRowsA,{downloads:stuckDownloadsA,ledger:makePageLedger(stuckRowsA),now:()=>6000,timeoutMs:5,probeLocks:stuckLocks});
 while(stuckCallsA<6)await new Promise(resolve=>setTimeout(resolve,0));
 await firstStuck;
 A.equal(stuckActive,6,"timed-out browser promises remain in flight and retain all six cross-page slots");
 await Disk.refresh(stuckRowsB,{downloads:stuckDownloadsB,ledger:makePageLedger(stuckRowsB),now:()=>6001,timeoutMs:5,probeLocks:stuckLocks});
 A.equal(stuckCallsB,0,"a queued page must not start browser queries after its own caller timeout");
 A.equal(stuckMax,6,"orphaned timed-out Chrome queries cannot cause the global in-flight cap to be exceeded");
 for(const release of stuckResolvers)release();
 await new Promise(resolve=>setTimeout(resolve,0));
 A.equal(stuckCallsB,0,"expired queued probes must not start late when a global slot is eventually released");
 console.log('PASS live quality disk evidence: bounded 50, concurrency <=6, unknown on failure/timeout, generation fence, durable readback, stale-probe CAS, cross-page in-flight timeout fence');
})().catch(e=>{console.error(e);process.exitCode=1;});
