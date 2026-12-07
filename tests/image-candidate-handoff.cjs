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
 const byteObservation={method:'independent-double-read-sha256-v1',previewSha256:'a'.repeat(64),candidateSha256:'b'.repeat(64)};
 const byteRow=candidate({byteObservation});
 const fullProof={...byteObservation,byteLength:1024,mimeType:'image/png',finalUrl:'https://images.stocksy.com/assets/photo-123.jpg',width:2400,height:1600};
 const fullRow=candidate({byteObservation:fullProof});
 A.deepEqual(fullRow.byteObservation,fullProof);
 for(const delta of [{byteLength:0},{mimeType:'text/html'},{width:0},{finalUrl:'javascript:bad'}])A.throws(()=>candidate({byteObservation:{...fullProof,...delta}}));
 const byteSession=memory();
 const byteToken=await H.put(byteSession.storage,byteSession.locks,byteRow);
 A.deepEqual((await H.receive(byteSession.storage,byteToken)).byteObservation,byteObservation);
 A.equal(byteRow.originalVerified,false);
 for(const change of [{candidateSha256:'bad'},{method:'claimed'},{unexpected:true}])A.throws(()=>candidate({byteObservation:{...byteObservation,...change}}));
 console.log('PASS independent byte observation survives handoff, rejects malformed proof, preserves unverified status');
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

 A.throws(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'http://www.stocksy.com/search',
  imageUrl:'https://images.stocksy.com/a.jpg',width:100,height:100}),/公开 HTTPS 来源页面/);
 A.throws(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'https://www.stocksy.com/search',
  imageUrl:'https://images.stocksy.com/a.jpg?token=secret',width:100,height:100}),/非公开参数/);
 A.throws(()=>H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:'https://www.stocksy.com/search',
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

 const fresh=memory(),archive=memory(),locks=fresh.locks;
 let r=candidate();
 await H.put(fresh.storage,locks,r);
 A.equal((await H.reject(fresh.storage,archive.storage,locks,r.token)).status,'rejected');
 await A.rejects(()=>H.accept(fresh.storage,archive.storage,locks,r.token),/不存在/);
 A.equal((await H.list(archive.storage)).length,0);
 console.log('PASS rejection consumes token without creating or deleting saved evidence');

 r=candidate();await H.put(fresh.storage,locks,r);
 const race=await Promise.allSettled([H.reject(fresh.storage,archive.storage,locks,r.token),H.accept(fresh.storage,archive.storage,locks,r.token)]);
 A.equal(race.filter(x=>x.status==='fulfilled').length,1);
 A.equal((await H.list(archive.storage)).length,0);
 r=candidate();await H.put(fresh.storage,locks,r);
 const race2=await Promise.allSettled([H.accept(fresh.storage,archive.storage,locks,r.token),H.reject(fresh.storage,archive.storage,locks,r.token)]);
 A.equal(race2.filter(x=>x.status==='fulfilled').length,1);
 A.equal((await H.list(archive.storage)).length,1);
 console.log('PASS accept/reject races serialize with exactly one terminal outcome in either order');

 const forged={...r,token:crypto.randomUUID(),width:r.width+1};
 await H.put(fresh.storage,locks,forged);
 await A.rejects(()=>H.accept(fresh.storage,archive.storage,locks,forged.token),/身份冲突/);
 A.equal((await H.list(archive.storage))[0].width,r.width);
 await A.rejects(()=>H.reject(fresh.storage,archive.storage,locks,forged.token),/已归档/);
 console.log('PASS candidate ID collision cannot overwrite or delete archived observation');

 const full=memory(),pending=[];
 for(let i=0;i<8;i++){const x=candidate();pending.push(x);await H.put(full.storage,full.locks,x);}
 await A.rejects(()=>H.put(full.storage,full.locks,candidate()),/队列已满/);
 for(const x of pending)A.equal((await H.receive(full.storage,x.token)).candidateId,x.candidateId);
 console.log('PASS full queue never silently evicts unresolved candidates');

 const another=candidate({sourcePage:'https://www.stocksy.com/detail/42',sourceDocumentId:'doc-2',width:1200,height:800});
 await H.put(session.storage,session.locks,another);await H.accept(session.storage,local.storage,local.locks,another.token);
 const grouped=H.groupCandidates(await H.list(local.storage));
 A.equal(grouped.length,1);A.equal(grouped[0].sourcePages.length,2);
 A.equal(grouped[0].observations.length,2);A.equal(grouped[0].dimensionConflict,true);
 A.equal(grouped[0].originalVerified,false);A.equal(grouped[0].verification,'UNVERIFIED');
 console.log('PASS exact URL grouping retains all source and dimension observations, flags conflicts, makes no byte identity claim');

 const corrupt=memory();corrupt.data.set(H.SESSION_KEY,[{token:'invalid'}]);
 await A.rejects(()=>H.put(corrupt.storage,corrupt.locks,candidate()),/队列损坏/);
 A.deepEqual(corrupt.data.get(H.SESSION_KEY),[{token:'invalid'}]);
 console.log('PASS corrupt queue is protected from silent replacement');

 const relSession=memory(),relLocal=memory();
 const rel=candidate({detailCandidateUrl:'https://www.stocksy.com/detail/42'});
 await H.put(relSession.storage,relSession.locks,rel);
 const received=await H.accept(relSession.storage,relLocal.storage,relSession.locks,rel.token);
 A.equal(received.sourcePage,'https://www.stocksy.com/search');
 A.equal(received.detailCandidateUrl,'https://www.stocksy.com/detail/42');
 A.equal(H.exportRecord(received).candidate.detailCandidateUrl,received.detailCandidateUrl);
 A.equal(received.originalVerified,false);
 A.equal(H.validSaved({...received,detailCandidateUrl:'https://other.example/detail/42'}),false);
 for(const detailCandidateUrl of ['https://www.stocksy.com/search','https://www.stocksy.com/',
  'https://www.stocksy.com/detail/42?token=secret','https://www.stocksy.com/detail/42#foo',
  'https://www.stocksy.com/%6Cogin','https://user:pass@www.stocksy.com/detail/42','https://other.example/detail/42'])
  A.throws(()=>candidate({detailCandidateUrl}),/关联详情链接候选无效/);
 console.log('PASS optional detail-link evidence survives the existing ledger and export; sensitive, cross-origin and ambiguous links fail closed');

 const retrySession=memory(),retryLocal=memory(),retryLocks=retrySession.locks;
 const retryRow=candidate();await H.put(retrySession.storage,retryLocks,retryRow);
 const realSet=retrySession.storage.set;let failCleanup=true;
 retrySession.storage.set=async value=>{
  if(failCleanup&&value[H.SESSION_KEY]?.length===0){failCleanup=false;throw Error('injected session cleanup failure');}
  return realSet(value);
 };
 await A.rejects(()=>H.accept(retrySession.storage,retryLocal.storage,retryLocks,retryRow.token),/injected session cleanup failure/);
 A.equal((await H.list(retryLocal.storage)).length,1);
 A.equal((await H.receive(retrySession.storage,retryRow.token)).candidateId,retryRow.candidateId);
 await A.rejects(()=>H.reject(retrySession.storage,retryLocal.storage,retryLocks,retryRow.token),/已归档/);
 const retried=await H.accept(retrySession.storage,retryLocal.storage,retryLocks,retryRow.token);
 A.equal(retried.candidateId,retryRow.candidateId);A.equal((await H.list(retryLocal.storage)).length,1);
 await A.rejects(()=>H.receive(retrySession.storage,retryRow.token),/不存在/);
 console.log('PASS injected cleanup failure leaves a retryable token without duplicate archive or false rejection');

 const manualContext={engineId:'v4-stocksy',handoffId:crypto.randomUUID(),grantExpiresAt:Date.now()+120000};
 const manualSession=memory(),manualLocal=memory(),manualRow=candidate({manualContext});
 A.equal(H.validPending(manualRow),true);
 const manualToken=await H.put(manualSession.storage,manualSession.locks,manualRow);
 const manualAccepted=await H.accept(manualSession.storage,manualLocal.storage,manualLocal.locks,manualToken);
 A.deepEqual(manualAccepted.manualContext,manualContext);
 A.deepEqual(H.exportRecord(manualAccepted).candidate.manualContext,manualContext);
 A.equal(H.validSaved({...manualAccepted,manualContext:{...manualContext,grantToken:'not-persistable'}}),false);
 A.throws(()=>candidate({manualContext:{...manualContext,unexpected:'field'}}),/人工结果页授权上下文无效/);
 console.log('PASS manual result-page context is strict, survives archive/export, and never stores the grant token');
 console.log('TOTAL 16 PASS; isolated Node storage/lock harness, not browser or production integration acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});
