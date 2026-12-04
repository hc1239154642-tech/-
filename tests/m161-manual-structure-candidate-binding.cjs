'use strict';
const A=require('node:assert/strict');
const Snapshot=require('../visual-v4/manual-result-snapshot.js');
const H=require('../visual-v4/image-candidate-handoff.js');
const NOW=1796271000000,engineId='v4-stocksy',handoffId='423e4567-e89b-42d3-a456-426614174000';
const snapshotId='523e4567-e89b-42d3-a456-426614174000',authorizedAt=NOW-60000,expiresAt=NOW+240000,capturedAt=NOW-30000;
const grant={engineId,handoffId,origin:'https://www.stocksy.com',pageUrl:'https://www.stocksy.com/search',
 authorizedAt,expiresAt,snapshotId,capturedAt};
const snapshot={schema:'jingsou-manual-page-structure-1',status:'UNVERIFIED_STRUCTURE_ONLY',
 engineId,handoffId,origin:grant.origin,pagePath:grant.pageUrl,capturedAt,snapshotId,
 counts:{images:5,loadedImages:4,laidOutImages:4,imageScanCount:5,links:8,videos:0,sources:0,
  pictures:3,articles:0,figures:2,listItems:0,buttons:1,fileInputs:0,scannedNodes:12},
 signatures:[{tag:'div',classes:['photo-card'],count:3,samples:[{childCount:4,imageDescendants:1,linkDescendants:1}]}],
 truncated:false,readOnly:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false};
A.deepEqual(Snapshot.validateStoredSnapshot(snapshot,grant,NOW),{snapshotId,capturedAt});
for(const invalid of [
 {...snapshot,snapshotId:'bad'},
 {...snapshot,handoffId:'other'},
 {...snapshot,origin:'https://evil.example'},
 {...snapshot,pagePath:'https://www.stocksy.com/other'},
 {...snapshot,capturedAt:expiresAt},
 {...snapshot,counts:{...snapshot.counts,images:-1}},
 {...snapshot,counts:{...snapshot.counts,imageScanCount:4000}},
 {...snapshot,counts:{...snapshot.counts,loadedImages:6}},
 {...snapshot,counts:{...snapshot.counts,scannedNodes:2501}},
 {...snapshot,counts:{...snapshot.counts,extra:1}},
 {...snapshot,signatures:[{...snapshot.signatures[0],classes:['bad class']}]},
 {...snapshot,signatures:[{...snapshot.signatures[0],samples:[{childCount:1,imageDescendants:0,linkDescendants:0,privateText:'x'}]}]},
 {...snapshot,privateText:'page contents'},
 {...snapshot,automatedSubmit:true}
])A.equal(Snapshot.validateStoredSnapshot(invalid,grant,NOW),null);
A.equal(Snapshot.validateStoredSnapshot(snapshot,{...grant,snapshotId:'other'},NOW),null);
A.equal(Snapshot.validateStoredSnapshot(snapshot,grant,expiresAt),null);
console.log('PASS stored structure snapshot is exact, bounded, non-content, read-only and grant-bound');

const manualContext={engineId,handoffId,grantExpiresAt:expiresAt,structureSnapshotId:snapshotId,structureCapturedAt:capturedAt};
const cardStructure={schema:'jingsou-image-card-structure-1',candidates:[{
 selector:'div.photo-card',tag:'div',classes:['photo-card'],matchCount:12,childCount:4,imageCount:1,linkCount:1
}]};
const row=H.make({sourceTabId:7,sourceDocumentId:'doc-1',sourcePage:grant.pageUrl,
 imageUrl:'https://images.stocksy.com/photo-1.jpg',width:640,height:480,detailCandidateUrl:'https://www.stocksy.com/detail/1',
 cardStructure,manualContext},NOW);
A.equal(H.validPending(row,NOW),true);
A.deepEqual(row.manualContext,manualContext);
A.equal(H.validPending({...row,manualContext:{...manualContext,structureSnapshotId:'bad'}},NOW),false);
A.equal(H.validPending({...row,manualContext:{...manualContext,structureCapturedAt:NOW+1}},NOW),false);
A.equal(H.validPending({...row,manualContext:{engineId,handoffId,grantExpiresAt:expiresAt,structureSnapshotId:snapshotId}},NOW),false);
A.equal(H.validPending({...row,cardStructure:{...cardStructure,candidates:[{...cardStructure.candidates[0],selector:'div[data-private]'}]}},NOW),false);
A.equal(H.validPending({...row,cardStructure:{schema:'jingsou-image-card-structure-1',candidates:[]}},NOW),false);
const legacy=H.make({sourceTabId:7,sourceDocumentId:'doc-2',sourcePage:grant.pageUrl,
 imageUrl:'https://images.stocksy.com/photo-2.jpg',width:320,height:240,
 manualContext:{engineId,handoffId,grantExpiresAt:expiresAt}},NOW);
A.equal(H.validPending(legacy,NOW),true,'legacy grant-only candidate context remains compatible');
const saved={candidateId:row.candidateId,createdAt:row.createdAt,acceptedAt:NOW,sourceOrigin:row.sourceOrigin,
 sourcePage:row.sourcePage,sourceTabId:row.sourceTabId,sourceDocumentId:row.sourceDocumentId,
 imageUrl:row.imageUrl,imageHost:row.imageHost,width:row.width,height:row.height,
 detailCandidateUrl:row.detailCandidateUrl,cardStructure:row.cardStructure,manualContext:{...row.manualContext},
 verification:'UNVERIFIED',license:'UNKNOWN',originalVerified:false,status:'received-unverified'};
A.equal(H.validSaved(saved),true);
A.equal(H.exportRecord(saved).candidate.manualContext.structureSnapshotId,snapshotId);
A.equal(H.exportRecord(saved).candidate.cardStructure.candidates[0].selector,'div.photo-card');
console.log('PASS image candidate ledger preserves the structure snapshot ID without persisting the grant token');
const second={...saved,candidateId:'623e4567-e89b-42d3-a456-426614174000',sourceDocumentId:'doc-2',
 imageUrl:'https://images.stocksy.com/photo-2.jpg',detailCandidateUrl:grant.origin+'/detail/2',
 manualContext:{...saved.manualContext,handoffId:'723e4567-e89b-42d3-a456-426614174000',structureSnapshotId:'823e4567-e89b-42d3-a456-426614174000'}};
const review=H.reviewCardPair(saved,second);
A.equal(review.cardSelector,'div.photo-card');A.equal(review.productionImport,false);A.equal(review.status,'REVIEW_ONLY');
for(const bad of [saved,{...second,sourceDocumentId:saved.sourceDocumentId},{...second,imageUrl:saved.imageUrl},
 {...second,detailCandidateUrl:saved.detailCandidateUrl},{...second,manualContext:saved.manualContext},
 {...second,cardStructure:undefined}]){
 A.throws(()=>H.reviewCardPair(saved,bad));
}
const extra={...cardStructure.candidates[0],selector:'article.item',tag:'article',classes:['item']};
A.throws(()=>H.reviewCardPair({...saved,cardStructure:{...cardStructure,candidates:[...cardStructure.candidates,extra]}},
 {...second,cardStructure:{...cardStructure,candidates:[...cardStructure.candidates,extra]}}),/多个共同/);
console.log('PASS independent pair review rejects duplicate documents, images, details, grants and ambiguous selectors');

(async()=>{
 const local={get:async key=>({[key]:[saved,second]})};
 const text=JSON.stringify(review);
 A.deepEqual(await H.readCardPairReview(local,text,grant.origin+'/'),review);
 for(const invalid of [
  {...review,cardSelector:'div.other'},
  {...review,productionImport:true},
  {...review,samples:[review.samples[0],review.samples[0]]},
  {...review,missing:[]}
 ])await A.rejects(()=>H.readCardPairReview(local,JSON.stringify(invalid),grant.origin+'/'));
 await A.rejects(()=>H.readCardPairReview(local,text,'https://evil.example/'));
 await A.rejects(()=>H.readCardPairReview({get:async()=>({})},text,grant.origin+'/'));
 await A.rejects(()=>H.readCardPairReview(local,' '.repeat(65537),grant.origin+'/'));
 console.log('PASS pair review rederived locally; altered, foreign, duplicate and missing evidence rejected');
})().catch(e=>{console.error(e);process.exitCode=1;});

const covers=(base='https://www.stocksy.com')=>[1,2].map(i=>({url:base+'/detail/'+i,cover:base+'/photo/'+i+'.jpg'}));
A.equal(H.verifyCardPairCovers([covers(),covers()]),true);
for(const invalid of [
 [covers()], [covers(),[]], [covers(),covers().map(x=>({...x,cover:null}))],
 [covers(),covers().map(x=>({...x,cover:'https://www.stocksy.com/same.jpg'}))],
 [covers(),covers().map(x=>({...x,url:'https://www.stocksy.com/same'}))],
 [covers(),covers().map(x=>({...x,cover:'javascript:alert(1)'}))]
])A.throws(()=>H.verifyCardPairCovers(invalid));
console.log('PASS pair review requires independently usable distinct covers in both live samples');

const fs=require('node:fs'),vm=require('node:vm');
const hub=fs.readFileSync('resource/hub.js','utf8'),html=fs.readFileSync('resource/hub.html','utf8');
const scripts=[...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]);
A.equal(new Set(scripts).size,scripts.length);
A.ok(scripts.indexOf('../visual-v4/image-candidate-handoff.js')<scripts.indexOf('hub.js'));
A.match(hub,/const liveSamples=await recheckRulePages\(receipt\.documents,v\);if\(pairReview\)JingSouImageCandidateHandoff\.verifyCardPairCovers/);
A.match(hub,/const liveSamples=await recheckRulePages\(documents,r\);if\(pairReview\)JingSouImageCandidateHandoff\.verifyCardPairCovers/);
A.match(hub,/draftNextSelector=undefined;draftPublisherImages=undefined;draftSearchReceipt=undefined;/);
const start=hub.indexOf('async function recheckRulePages('),end=hub.indexOf('\nfunction renderCollector(',start);
A.ok(start>=0&&end>start);
(async()=>{
 const docs=[{id:1,url:'https://www.stocksy.com/search?q=a'},{id:2,url:'https://www.stocksy.com/search?q=b'}];
 let calls=0;
 const recheck=vm.runInNewContext(hub.slice(start,end)+';recheckRulePages',{
  captureRuleSample:async(url,rule,prior,id)=>{A.equal(url,prior.url);A.equal(id,prior.id);calls++;return {items:covers()};}
 });
 const rows=await recheck(docs,{card:'div.photo-card'},()=>true);
 A.equal(calls,2);A.equal(H.verifyCardPairCovers(rows),true);
 await A.rejects(()=>recheck(docs,{},()=>false),/核验规则或授权已变化/);
 console.log('PASS actual hub recheck returns samples to the shared cover gate without a second execution path');
})().catch(e=>{console.error(e);process.exitCode=1;});

const livePages=[grant.pageUrl+'?q=landscape',grant.pageUrl+'?q=garden'];
A.equal(H.verifyCardPairPages(review,livePages),true);
for(const invalid of [
 [livePages[0],livePages[0]],
 [livePages[0],grant.origin+'/other?q=garden'],
 [grant.origin+'/other?q=a',grant.origin+'/other?q=b'],
 [grant.origin+'/search/a',grant.origin+'/search/b'],
 [livePages[0],'https://evil.example/search?q=b'],
 [livePages[0],livePages[1]+'#changed'],
 [livePages[0]]
])A.throws(()=>H.verifyCardPairPages(review,invalid));
A.throws(()=>H.verifyCardPairPages({...review,productionImport:true},livePages));
A.match(hub,/verifyCardPairPages\(pair,\['card-review-validation','card-review-validation-2'\]/);
A.match(hub,/verifyCardPairPages\(pairReview,urls\)/);
A.match(hub,/双样本草稿尚未正式保存/);
console.log('PASS same-path template, live verification and no unbound draft export');
