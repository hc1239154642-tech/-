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
 await A.rejects(H.create({...handoff,formalExecutorEligible:true},10,4000),/仅允许人工候选/);await A.rejects(H.create({...handoff,targetUrl:'javascript:alert(1)'},10,4000),/HTTPS/);
 console.log('TOTAL 10 PASS; one-time manual candidate handoff, tab binding, expiry, consumption, discard and fail-closed boundaries');
})().catch(e=>{console.error(e);process.exitCode=1;});
