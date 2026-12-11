'use strict';
const A=require('node:assert/strict');
require('../engines');
require('../adapters/result-rules');
require('../adapters/upload-rules');
require('../adapters/visual-entry');
require('../adapters/upload-confirmation');
require('../search-engine-capabilities');
const B=require('../bookmark-import');
const H=require('../resource/core');
const C=require('../resource/collector');
const S=global.JingSouEngineRuleSeeds=require('../resource/engine-rule-seeds');
const X=require('../resource/reverse-rule-extractor');
(async()=>{
 let n=0;const t=async(name,fn)=>{await fn();console.log('PASS',++n,name);};
 const namespace='11111111-1111-4111-8111-111111111111';
 const native=H.normalize(B.browserTree([{id:'root',title:'Root',children:[{id:'42',title:'Design',url:'https://design.example/'}]}]));
 const library=X.build(S.current());
 await t('A: all 105 engine references expose exactly 16 non-deployable facets',()=>{
  const coverage=X.coverage(library);A.equal(coverage.engines,105);A.equal(coverage.facets.length,16);A.equal(coverage.liveVerified,0);A.equal(coverage.deployable,0);
  for(const facet of coverage.facets)A.equal(facet.sourceReference+facet.unknown,105);
 });
 await t('B: page observation is data-only and links only same-origin explicit predecessors',()=>{
  const hash=n=>String(n).padStart(64,'0'),uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const a=C.pageObservation({id:uuid(1),at:1000,tabId:1,origin:'https://design.example',urlHash:hash(1),revisionHash:hash(2),role:'search',features:['search','results'],nodeCount:20,truncated:false,from:null,transition:'start'},1000);
  const b=C.pageObservation({id:uuid(2),at:1001,tabId:2,origin:'https://design.example',urlHash:hash(3),revisionHash:hash(4),role:'detail',features:['image','detail'],nodeCount:24,truncated:false,from:a.id,transition:'detail-opened'},1001);
  A.equal(b.from,a.id);A.equal(b.tabId,2);A.throws(()=>C.pageChainList([a,{...b,origin:'https://other.example'}],1001));
  A.ok(!JSON.stringify([a,b]).includes('private-query'));
 });
 await t('C: only same-origin GET templates can enter the executable keyword registry',()=>{
  const template=B.formEntry('https://design.example/search?q={query}','https://design.example').template;
  A.equal(B.executableSearchTemplate({source:'learned-form-get',template}),template);
  const post=B.contextRequest({method:'POST',template:'https://design.example/search',params:[{name:'q',value:'{searchTerms}'},{name:'lang',value:'en'}]});
  A.deepEqual(post,{method:'POST',url:'https://design.example/search',parameterNames:['q','lang']});
  A.throws(()=>B.executableSearchTemplate({source:'contextsearch-post-preview',method:'POST',template:''}));
 });
 await t('C: PSE exclusion/BOOST/DEMOTE remain source evidence, never downgraded to ordinary GET',()=>{
  const entry={source:'google-pse-filter',scope:'design.example',scopeBlocked:true,template:'https://www.google.com/search?q=site%3Adesign.example%2F%20%7Bquery%7D'};
  A.throws(()=>B.executableSearchTemplate(entry));
  A.throws(()=>B.executableSearchTemplate({source:'google-pse-boost',template:'https://www.google.com/search?q={query}'}));
 });
 await t('D: browser namespace remains stable through normalized resource and evidence links',()=>{
  const imported=H.browserDelta([],native,{namespace});A.equal(imported.tree[0].sourceNamespace,namespace);
  const site=H.flatten(imported.tree)[0];
  const linked=H.browserEvidence(imported.tree,namespace,'42',{rules:{[site.id]:'https://design.example/?q={query}'},collectRules:{[site.id]:{card:'.card'}},collection:{batches:[{siteId:site.id,items:[{title:'one'}]}]},pending:{plan:[{id:site.id}]}});
  A.equal(linked.matches,1);A.equal(linked.sites[0].collectionItems,1);A.equal(linked.sites[0].pendingPlan,1);
  A.throws(()=>H.browserDelta(imported.tree,native));
 });
 await t('D: same browser native ID in a second profile cannot inherit first profile rules',()=>{
  const first=H.browserDelta([],native,{namespace}),other='22222222-2222-4222-8222-222222222222';
  const second=H.browserDelta(first.tree,H.normalize(B.browserTree([{id:'root',title:'Root',children:[{id:'42',title:'Other',url:'https://other.example/'}]}])),{namespace:other});
  A.equal(second.changed,0);A.equal(second.added,1);A.equal(H.browserEvidence(second.tree,other,'42').matches,1);A.equal(H.browserEvidence(second.tree,namespace,'42').matches,1);
 });
 console.log('TOTAL',n,'PASS; cross-branch contracts only, no live site execution');
})().catch(e=>{console.error(e);process.exitCode=1;});
