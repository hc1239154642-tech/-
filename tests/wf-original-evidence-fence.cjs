'use strict';
const A=require('node:assert/strict'),Q=require(process.env.WF_QUALITY_MODULE||'../gallery-quality');
const row={resultId:'R1',engineId:'bing',url:'https://img.example/preview.png',sourcePage:'https://example.com/a',sourcePages:['https://example.com/b'],originalUrl:'https://img.example/full.png',width:500,height:300};
const checked={status:'verified-large',url:row.originalUrl,width:2500,height:1600,reason:'measured fixture',byteEvidence:{sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:row.originalUrl,method:'fetched-bytes-sha256-v1'}};
const fail={status:'unverified',reason:'failed fixture'};
// Baseline adapter reproduces the actual old gallery.js pre-commit fence.
const snapshot=Q.originalAuditIdentity||(r=>JSON.stringify([r.resultId||r.url,r.url||'',Q.candidateKey(r)])),guard=Q.guardedVerificationPatch||((r,k,c)=>snapshot(r)===k?Q.verificationPatch(r,c):{});
let n=0,bad=0;async function t(name,f){try{await f();console.log('PASS',++n,name)}catch(e){bad++;console.error('FAIL',++n,name,e.message)}}
(async()=>{
const changes=[{resultId:'R2'},{engineId:'yandex'},{url:'https://img.example/other.png'},{sourcePage:'https://example.com/z'},{sourcePages:['https://example.com/z']},{originalCandidateUrls:['https://img.example/variant.png']},{originalVerificationStatus:'unverified'}];
for(let mask=0;mask<128;mask++){let now={...row};changes.forEach((change,i)=>{if(mask&(1<<i))Object.assign(now,change)});await t('identity combination '+mask,()=>{const p=guard(now,snapshot(row),checked);A.equal(p.originalVerified===true,mask===0);});}
await t('unrelated source text enrichment allowed',()=>A.equal(guard({...row,sourceText:'metadata'},snapshot(row),checked).originalVerified,true));
await t('failed old probe does not erase newly verified same candidate',()=>{const latest={...row,...Q.verificationPatch(row,checked)};A.deepEqual(guard(latest,snapshot(row),fail),{});});
await t('positive probe cannot overwrite intervening negative audit',()=>{const latest={...row,...Q.verificationPatch(row,fail)};A.deepEqual(guard(latest,snapshot(row),checked),{});});
await t('changed source page cannot inherit positive audit',()=>{const old={...row,...Q.verificationPatch(row,checked)};A.notEqual(Q.retainAudit({...row,sourcePage:'https://example.com/other'},old).originalVerified,true);});
await t('changed source membership cannot inherit negative audit',()=>{const old={...row,...Q.verificationPatch(row,fail)};A.equal(Q.retainAudit({...row,sourcePages:[]},old).originalVerificationStatus,undefined);});
await t('saved positive audit remains authoritative over progressive snapshot',()=>{const old={...row,...Q.verificationPatch(row,checked)};const fresh={...row,...Q.verificationPatch(row,{...checked,width:3000})};A.equal(Q.retainAudit(fresh,old).originalWidth,2500);});
await t('same source and candidate retain verified fallback on refresh',()=>{const alternate='https://img.example/fallback.png',initial={...row,originalCandidateUrls:[alternate]};const old={...initial,...Q.verificationPatch(initial,{...checked,url:alternate})};A.equal(Q.retainAudit(initial,old).verifiedOriginalUrl,alternate);});
await t('false positive dimensions rejected',()=>A.deepEqual(Q.verificationPatch(row,{...checked,width:100}),{}));
await t('false negative dimensions rejected',()=>A.deepEqual(Q.verificationPatch(row,{...checked,status:'verified-below-threshold'}),{}));
await t('unknown or missing receipt does not erase proof',()=>{for(const x of [null,{}, {status:'garbage'},{status:'cancelled'}])A.deepEqual(Q.verificationPatch(row,x),{});});
await t('late failure after successful storage commit cannot overwrite',async()=>{const key='galleryTask:T';let data={[key]:{taskId:'T',createdAt:1,images:[row]}},writes=0;let tail=Promise.resolve();const storage={get:async k=>({[k]:structuredClone(data[k])}),set:async o=>{writes++;Object.assign(data,structuredClone(o))}},locks={request:(k,f)=>{const j=tail.then(f);tail=j.catch(()=>{});return j}};const identity=snapshot(row),commit=c=>Q.commitGalleryEvidence(storage,locks,{taskId:'T',createdAt:1,current:()=>true,transform:rows=>rows.map(r=>({...r,...guard(r,identity,c)}))});await Promise.all([commit(checked),commit(fail)]);A.equal(writes,1);A.equal(data[key].images[0].originalVerified,true);});
await t('cancel after alias read avoids writes',async()=>{const key='galleryTask:T';let active=true,writes=0;const storage={get:async k=>{if(k==='extractedImages')active=false;return {[k]:{taskId:'T',createdAt:1,images:[row]}}},set:async()=>{writes++}};const result=await Q.commitGalleryEvidence(storage,{request:(k,f)=>f()},{taskId:'T',createdAt:1,current:()=>active,transform:rows=>rows.map(r=>({...r,...guard(r,snapshot(row),checked)}))});A.equal(result,null);A.equal(writes,0);});
console.log('TOTAL',n-bad,'/',n,'PASS');process.exitCode=bad?1:0;
})();
