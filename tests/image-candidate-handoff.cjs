'use strict';
const A=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const H=require('../visual-v4/image-candidate-handoff.js');

function memory(){
 const data=new Map(),queues=new Map();
 const storage={
  get:async key=>({[key]:data.get(key)}),
  set:async value=>{for(const [key,row] of Object.entries(value))data.set(key,structuredClone(row));}
 };
 const locks={request:(name,fn)=>{
  const previous=queues.get(name)||Promise.resolve();
  const next=previous.catch(()=>{}).then(fn);
  queues.set(name,next);
  return next;
 }};
 return {storage,locks,data};
}
function candidate(overrides={}){
 return H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'https://www.stocksy.com/search?private-query=secret',
  imageUrl:'https://images.stocksy.com/assets/photo-123.jpg',width:2400,height:1600,...overrides});
}
(async()=>{
 const session=memory(),local=memory();
 let row=candidate();
 A.equal(row.sourcePage,'https://www.stocksy.com/search','query parameters must not be retained in source page');
 A.equal(row.verification,'UNVERIFIED');A.equal(row.license,'UNKNOWN');
 A.equal(row.originalVerified,false);A.equal(row.status,'pending-handoff');
 A.ok(!JSON.stringify(row).includes('private-query'));
 const token=await H.put(session.storage,session.locks,row);
 A.equal((await H.receive(session.storage,token)).candidateId,row.candidateId);
 await A.rejects(()=>H.put(session.storage,session.locks,row),/交接令牌重复/);
 console.log('PASS bounded one-time candidate queue preserves sanitized source identity and unverified status');

 const accepted=await H.accept(session.storage,local.storage,local.locks,token);
 A.equal(accepted.candidateId,row.candidateId);
 A.equal(accepted.status,'received-unverified');
 A.equal(accepted.verification,'UNVERIFIED');
 A.equal(accepted.originalVerified,false);
 A.equal(accepted.license,'UNKNOWN');
 A.equal((await H.list(local.storage)).length,1);
 await A.rejects(()=>H.receive(session.storage,token),/不存在、已过期/);
 console.log('PASS explicit acceptance writes only to independent unverified learner ledger and consumes one-time token');

 const duplicate={...row,token:crypto.randomUUID()};
 await H.put(session.storage,session.locks,duplicate);
 const same=await H.accept(session.storage,local.storage,local.locks,duplicate.token);
 A.equal(same.candidateId,row.candidateId);
 A.equal((await H.list(local.storage)).length,1,'duplicate candidate must not create a second saved row');
 A.equal((await session.storage.get(H.SESSION_KEY))[H.SESSION_KEY].length,0);
 console.log('PASS duplicate candidate acceptance is idempotent and consumes the second token');

 await A.rejects(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'http://www.stocksy.com/search',
  imageUrl:'https://images.stocksy.com/a.jpg',width:100,height:100}),/来源页面地址/);
 await A.rejects(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'https://www.stocksy.com/search',
  imageUrl:'https://images.stocksy.com/a.jpg?token=secret',width:100,height:100}),/非公开参数/);
 await A.rejects(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'https://www.stocksy.com/search',
  imageUrl:'https://images.stocksy.com/a.jpg',width:0,height:100}),/自然尺寸无效/);
 console.log('PASS insecure schemes, credential-bearing image parameters and missing natural dimensions are rejected');

 row=candidate();
 const changed={...row,sourceDocumentId:'doc-2'};
 A.equal(H.validPending(changed),true,'schema validates shape only; live document identity must be checked by caller before creation');
 const bad={...row,verification:'ORIGINAL_VERIFIED'};
 A.equal(H.validPending(bad),false,'unverified candidate cannot self-promote');
 const extra={...row,originalUrl:'https://images.stocksy.com/original.jpg'};
 A.equal(H.validPending(extra),false,'unknown provenance fields are rejected');
 console.log('PASS candidate schema prevents self-promotion and unapproved fields');

 const expired={...row,expiresAt:row.createdAt+H.TTL};
 A.equal(H.validPending(expired,row.createdAt+H.TTL),false);
 console.log('PASS expired handoff cannot be received');

 const exported=H.exportRecord(accepted);
 A.equal(exported.productionImport,false);
 A.equal(exported.candidate.status,'received-unverified');
 A.equal(exported.candidate.originalVerified,false);
 console.log('PASS export explicitly marks productionImport=false and retains unverified boundary');

 console.log('TOTAL 7 PASS; isolated Node storage/lock harness, not browser or production integration acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});
