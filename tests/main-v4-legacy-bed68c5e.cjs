'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../gallery-quality.js'),D=require('../quality-core.js'),P=require('../gallery-hd-progress.js'),G=require('../gallery-cross-engine.js');
const byteProof=url=>({byteLength:12345,finalUrl:url,mimeType:"image/jpeg",method:"fetched-bytes-sha256-v1",sha256:"a".repeat(64)});
test('M03 only actual valid integral dimensions count as original-size proof',()=>{
 for(const [w,h] of [[Infinity,2000],[NaN,2000],[1600.5,1200],[-1,4000],[Number.MAX_SAFE_INTEGER,2],[0,9000]]){
  assert.equal(Q.verifiedDecision(w,h).status,'unverified');
 }
 assert.equal(Q.verifiedDecision(4000,2000).status,'verified-large');
 assert.equal(Q.verifiedDecision(1000,1000).status,'verified-below-threshold');
});
test('M03 download complete does not alone prove local file size',()=>{
 const record={status:'completed',fileExists:true,bytesReceived:1024,totalBytes:1024};
 assert.equal(D.transferProof(record,0).matched,false);
 assert.equal(D.transferProof(record,512).matched,false);
 assert.equal(D.transferProof({...record,status:'interrupted'},1024).matched,false);
 assert.equal(D.transferProof({...record,bytesReceived:Infinity},1024).matched,false);
 assert.equal(D.transferProof(record,1024).matched,true);
});
test('M03 progress never exceeds task total or claims partial completion as done',()=>{
 const partial=P.normalize({total:10,completed:3,phase:'done',large:20});
 assert.equal(partial.phase,'error');assert.equal(partial.percent,30);assert.ok(partial.large<=partial.completed);
 const full=P.normalize({total:10,completed:99,phase:'done'});
 assert.equal(full.percent,100);assert.equal(full.completed,10);
});
test('M03 to M05: only exact matching verified image identity wins representative',()=>{
 const candidate='https://assets.example.org/large.jpg';
 const preview='https://assets.example.org/thumb.jpg';
 const claimed={engineId:'bing',url:preview,originalCandidateUrl:candidate,originalVerified:true,
  verifiedOriginalUrl:candidate,originalByteEvidence:byteProof(candidate),originalWidth:4000,originalHeight:3000,width:300,height:200};
 const same={engineId:'yandex',url:preview,originalCandidateUrl:candidate,width:640,height:480};
 const spoof={...claimed,engineId:'other',verifiedOriginalUrl:'https://assets.example.org/unrelated.jpg',
  originalWidth:9000,originalHeight:9000};
 assert.equal(G.verified({...claimed,originalByteEvidence:null}),false);
 assert.equal(G.verified(claimed),true);assert.equal(G.verified(spoof),false);
 const groups=G.group([same,claimed,spoof]);
 assert.equal(groups.raw,3);assert.equal(groups.unique,1);assert.equal(groups.groups[0].representative,claimed);
});
