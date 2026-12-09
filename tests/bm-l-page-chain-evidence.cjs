'use strict';
const A=require('node:assert/strict'),C=require('../resource/collector');
(async()=>{
 let n=0;const t=(name,fn)=>{fn();console.log('PASS',++n,name);};
 const origin='https://design.example',at=1700000000000;
 const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';
 const h='a'.repeat(64),r1='b'.repeat(64),r2='c'.repeat(64);
 const rows=[
  {id:id1,at,tabId:7,origin,urlHash:h,revisionHash:r1,role:'home',features:['search'],nodeCount:20,truncated:false,from:null,transition:'start',transitionEvidenceVersion:1},
  {id:id2,at:at+1000,tabId:8,origin,urlHash:'d'.repeat(64),revisionHash:r2,role:'search',features:['results','pagination'],nodeCount:30,truncated:false,from:id1,transition:'search-submit-observed',transitionEvidenceVersion:1}
 ];
 t('exports only active same-origin nodes with predecessor relationship',()=>{
  const pack=C.pageChainEvidence(rows,origin,at+2000);
  A.equal(pack.format,'jingsou-page-chain-evidence');A.equal(pack.version,1);A.equal(pack.origin,origin);A.equal(pack.nodeCount,2);
  A.equal(pack.nodes[1].from,id1);A.equal(pack.nodes[1].transition,'search-submit-observed');A.equal(pack.nodes[1].sameUrlAsPrevious,false);
 });
 t('SPA relation is exported as a boolean, never as a URL hash',()=>{
  const spa=[rows[0],{...rows[1],tabId:rows[0].tabId,urlHash:rows[0].urlHash,transition:'spa-state-observed'}];
  const pack=C.pageChainEvidence(spa,origin,at+2000);
  A.equal(pack.nodes[1].sameUrlAsPrevious,true);A.equal(Object.hasOwn(pack.nodes[1],'urlHash'),false);
 });
 t('export omits tab IDs, raw URLs, selectors, text and input values',()=>{
  const pack=C.pageChainEvidence(rows,origin,at+2000),serialized=JSON.stringify(pack);
  for(const key of ['tabId','documentId','url','urlHash','selector','text','inputValue','html','href','src'])A.equal(serialized.includes('"'+key+'"'),false,key);
 });
 t('rejects noncanonical or non-http origins',()=>{
  A.throws(()=>C.pageChainEvidence(rows,'https://design.example/path',at+2000));
  A.throws(()=>C.pageChainEvidence(rows,'file:///tmp/page',at+2000));
 });
 t('rejects empty or expired evidence',()=>{
  A.throws(()=>C.pageChainEvidence([],origin,at+2000));
  A.throws(()=>C.pageChainEvidence(rows,origin,at+C.LEARN_PAGE_CHAIN_TTL+at));
 });
 t('rejects corrupted relation before export',()=>{
  const bad=structuredClone(rows);bad[1].from='33333333-3333-4333-8333-333333333333';
  A.throws(()=>C.pageChainEvidence(bad,origin,at+2000));
 });
 t('same-origin evidence remains bounded by the page-chain limit',()=>{
  const many=Array.from({length:C.LEARN_PAGE_CHAIN_LIMIT+1},(_,i)=>({...rows[0],id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,at:at+i,revisionHash:(i.toString(16).padStart(64,'0'))}));
  A.throws(()=>C.pageChainEvidence(many,origin,at+10000));
 });
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
