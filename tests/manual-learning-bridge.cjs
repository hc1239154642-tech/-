'use strict';
const A=require('node:assert/strict'),H=require('../visual-v4/manual-learning-bridge.js');
const locks={request:async(_key,fn)=>fn()};
function fixture(){let data={};const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async row=>{Object.assign(data,structuredClone(row));}};return {storage,get data(){return data;}};}
const handoff={schema:'jingsou-manual-handoff-2',handoffType:'manual-candidate',engineId:'v4-stocksy',engineName:'Stocksy',category:'design',action:'OPEN_OFFICIAL_PAGE',status:'USER_ACTION_REQUIRED',targetUrl:'https://www.stocksy.com/',evidenceUrl:'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search',instruction:'只允许人工上传；不是全网反搜。',limits:{formats:['jpg','png']},executionMode:'MANUAL_ONLY',formalExecutorEligible:false,automatedUpload:false,automatedSubmit:false,automatedCollection:false,requiresUserGesture:true};
(async()=>{
 const f=fixture(),row=H.create(handoff,7,1000);A.equal(row.candidateId,'v4-stocksy');A.equal(row.officialTabId,7);A.equal(row.formalExecutorEligible,false);
 A.equal(await H.put(f.storage,locks,row,1000),row.token);const read=await H.read(f.storage,row.token,7,2000);A.equal(read.engineId,'v4-stocksy');A.deepEqual(read.limits,{formats:['jpg','png']});
 await A.rejects(H.read(f.storage,row.token,8,2000),/标签身份不匹配/);await A.rejects(H.read(f.storage,row.token,7,row.expiresAt),/已过期/);
 const consumed=await H.consume(f.storage,locks,row.token,7,2000);A.equal(consumed.token,row.token);await A.rejects(H.read(f.storage,row.token,7,2000),/不存在/);
 const next=H.create(handoff,9,3000);await H.put(f.storage,locks,next,3000);A.equal(await H.discard(f.storage,locks,next.token),true);
 A.throws(()=>H.create({...handoff,formalExecutorEligible:true},10,4000),/仅允许人工候选/);A.throws(()=>H.create({...handoff,targetUrl:'javascript:alert(1)'},10,4000),/HTTPS/);

 // Storage faults must never acknowledge a changed or partially lost queue.
 for(const mode of ['put-changed','put-lost-other','consume-lost-other','discard-lost-other','duplicate-read','duplicate-discard','snapshot']){
  const f=fixture(),a=H.create(handoff,7,1000),b=H.create(handoff,8,1000);
  await H.put(f.storage,locks,a,1000);
  if(mode==='snapshot'){
   let release,entered;const wait=new Promise(r=>release=r),reached=new Promise(r=>entered=r);
   const row={...b,limits:{formats:['jpg','png']}};
   const pending=H.put(f.storage,{request:async(_key,fn)=>{entered();await wait;return fn()}},row,1000);
   await reached;row.limits.formats[0]='gif';release();await pending;
   A.deepEqual((await H.read(f.storage,b.token,8,1000)).limits.formats,['jpg','png']);continue;
  }
  if(mode.startsWith('duplicate')){
   f.data[H.KEY].push(structuredClone(a));
   if(mode==='duplicate-read')await A.rejects(()=>H.read(f.storage,a.token,7,1000),/队列/);
   else {await A.rejects(()=>H.discard(f.storage,locks,a.token),/队列/);A.equal(f.data[H.KEY].length,2);}
   continue;
  }
  if(mode.startsWith('consume')||mode.startsWith('discard'))await H.put(f.storage,locks,b,1000);
  const set=f.storage.set;f.storage.set=async obj=>{
   const q=structuredClone(obj);if(mode==='put-changed')q[H.KEY].at(-1).instruction='changed';
   else if(mode==='put-lost-other')q[H.KEY].shift();
   else q[H.KEY]=[];
   await set(q);
  };
  if(mode.startsWith('put'))await A.rejects(()=>H.put(f.storage,locks,b,1000),/回读/);
  else if(mode.startsWith('consume'))await A.rejects(()=>H.consume(f.storage,locks,a.token,7,1000),/未确认/);
  else await A.rejects(()=>H.discard(f.storage,locks,a.token),/未确认/);
 }
 console.log('TOTAL 17 PASS; one-time manual candidate handoff, tab binding, expiry, consumption, discard and fail-closed boundaries');
})().catch(e=>{console.error(e);process.exitCode=1;});
