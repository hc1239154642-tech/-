'use strict';
const A=require('node:assert/strict'),Disk=require('../download-disk-evidence.js');
(async()=>{
 const rows=Array.from({length:60},(_,i)=>({id:i+1,status:'completed',taskId:'task',taskCreatedAt:100,resultId:'r'+i,sourceEngine:'engine',bytesReceived:100,totalBytes:100,verifiedOriginalSha256:'a'.repeat(64),photoEvidenceId:'photo',updatedAt:i,fileExists:true}));
 const persisted=new Map(rows.map(r=>[r.id,{...r}]));let active=0,max=0,calls=0;
 const ledger={async withLock(fn){return fn();},async get(id){return persisted.get(id);},async put(row){persisted.set(row.id,{...row});}};
 const downloads={async search({id}){calls++;active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,1));active--;if(id===53)throw Error('temporary');return [{id,state:'complete',exists:id!==54}];}};
 persisted.set(56,{...persisted.get(56),taskCreatedAt:101});
 const out=await Disk.refresh(rows,{downloads,ledger,now:()=>999}),byId=new Map(out.map(r=>[r.id,r]));
 A.equal(calls,50);A.ok(max>1&&max<=6);A.equal(byId.get(60).fileExists,true);A.equal(byId.get(54).fileExists,false);
 A.equal(byId.get(53).fileExists,null);A.equal(byId.get(56).fileExists,null);A.equal(byId.get(10).fileExists,null);
 A.equal(persisted.get(54).fileExists,false);A.equal(persisted.get(56).taskCreatedAt,101);A.equal(persisted.get(53).fileExists,true);
 A.equal(byId.get(60).diskCheckedAt,999);
 A.equal(byId.get(60).diskEvidenceFresh,true);A.equal(byId.get(54).diskEvidenceFresh,true);
 A.equal(byId.get(53).diskEvidenceFresh,false);A.equal(byId.get(56).diskEvidenceFresh,false);A.equal(byId.get(10).diskEvidenceFresh,false);
 const activeRow={id:61,status:'downloading',taskId:'task',taskCreatedAt:100,resultId:'active',sourceEngine:'engine',bytesReceived:10,totalBytes:100,photoEvidenceId:'photo',fileExists:true,diskCheckedAt:1};
 const activeOut=await Disk.refresh([activeRow],{downloads,ledger,now:()=>1000});
 A.equal(activeOut[0].fileExists,null,'non-complete attempts must not retain stale disk existence');
 A.equal(activeOut[0].diskEvidenceFresh,false,'non-complete attempts cannot claim fresh disk evidence');

 console.log('PASS live quality disk evidence: bounded 50, concurrency <=6, unknown on failure, generation fence, durable readback');
})().catch(e=>{console.error(e);process.exitCode=1;});
