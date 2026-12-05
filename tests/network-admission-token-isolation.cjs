'use strict';
const A=require('node:assert/strict');
const Q=require('../network-admission.js');
const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
(async()=>{
 const data={},held=new Set(),queues=new Map(),registered=deferred(),sleepGate=deferred();
 const locks={request:async(name,options,callback)=>{
  if(typeof options==='function'){callback=options;options=undefined;}
  if(name.startsWith('jingsou:recovery-network-slot:'))return callback(null);
  if(options?.ifAvailable){if(held.has(name))return callback(null);held.add(name);try{return await callback({name});}finally{held.delete(name);}}
  const previous=queues.get(name)||Promise.resolve();let release;const gate=new Promise(r=>release=r),tail=previous.then(()=>gate);queues.set(name,tail);await previous;held.add(name);
  try{return await callback({name});}finally{held.delete(name);release();if(queues.get(name)===tail)queues.delete(name);}
 }};
 const storage={get:async key=>Object.hasOwn(data,key)?{[key]:clone(data[key])}:{},set:async values=>{Object.assign(data,clone(values));if(values[Q.KEY]?.entries?.some(x=>x.owner==='owner-A'))registered.resolve();}};
 const common={wait:true,attempts:2,delay:1,sleep:()=>sleepGate.promise,clock:()=>1000,token:()=> 'shared-token',current:()=>true};
 const first=Q.run(storage,locks,'owner-A',async()=>{throw Error('slots must remain unavailable')},common);
 await registered.promise;
 await A.rejects(()=>Q.run(storage,locks,'owner-B',async()=>{}, {...common,attempts:1}),/网络凭证重复/);
 const waiting=data[Q.KEY]?.entries||[];
 A.equal(waiting.length,1,'collision must not remove another owner ticket');
 A.equal(waiting[0].owner,'owner-A');
 A.equal(waiting[0].id,'shared-token');
 sleepGate.resolve();
 await A.rejects(()=>first,/网络任务繁忙/);
 A.equal((data[Q.KEY]?.entries||[]).length,0,'owner A cleanup removes only its own ticket');
 const longOwner='resource:bookmark:'+'a'.repeat(90)+':'+'b'.repeat(512);
 const accepted=Q.validate({version:1,entries:[{id:'ticket-1',owner:longOwner,createdAt:1000,touchedAt:1000}]},1000);
 A.equal(accepted.entries.length,1,'maximum bookmark ID length must fit network owner contract');
 console.log('PASS long bookmark owner identity remains within bounded 1024-character limit');
 console.log('PASS duplicate token cannot delete another owner queue ticket');
 console.log('TOTAL 1/1 PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
