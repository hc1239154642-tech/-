'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../engines');require('../adapters/result-rules');require('../adapters/upload-rules');require('../adapters/visual-entry');require('../adapters/upload-confirmation');require('../search-result-readiness');require('../search-engine-capabilities');
const Seeds=global.JingSouEngineRuleSeeds=require('../resource/engine-rule-seeds');
const X=require('../resource/reverse-rule-extractor');
const R=global.JingSouResultReadiness,lib=X.build(Seeds.current()),byId=new Map(lib.rows.map(row=>[row.id,row]));
let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS',pass,name);}catch(e){fail++;console.log('FAIL',name,e.message);}}
(async()=>{
 for(const [id,parser,selector] of [['saucenao','saucenao','.resulttable'],['ascii2d','ascii2d','div.row.item-box'],['iqdb','iqdb','#pages > div > table,#more1 > div.pages > div > table']]){
  await test('R11 site-specific parser source '+id,()=>{const row=byId.get(id);A.equal(row.result.parser,parser);A.equal(row.result.itemSelector,selector);A.equal(row.facets.result.state,'source-reference');A.equal(row.facets.result.value.parserReferenceType,'community-parser-reference');A.equal(row.liveVerified,false);});
 }
 await test('R09 TinEye hard constraints and non-exclusive format evidence',()=>{const r=global.JingSouUploadRules.limits.tineye;A.equal(r.maxBytes,20000000);A.equal(r.minWidth,100);A.equal(r.minHeight,100);A.equal(r.recommendedMinSide,300);A.equal(r.formatPolicy,'non-exclusive');A.equal(byId.get('tineye').facets.limits.value.maxBytes,20000000);});
 await test('R09 Lenso web-product threshold and FAQ discrepancy retained',()=>{const r=global.JingSouUploadRules.limits.lenso;A.equal(r.maxBytes,10000000);A.equal(r.minWidth,200);A.deepEqual(r.sourceConflict.reportedMinimums,[100,200]);A.equal(r.sourceConflict.enforcedMinimum,200);A.equal(byId.get('lenso').facets.limits.value.minWidth,200);});
 await test('R09 SauceNAO numeric limit is recorded as unknown-with-evidence, not guessed',()=>{A.equal(byId.get('saucenao').facets.limits.value.status,'no-public-web-file-limit-found');A.equal(byId.get('saucenao').facets.limits.state,'source-reference');});
 await test('R09 Ascii2D numeric limit is recorded as unknown-with-evidence, not guessed',()=>{A.equal(byId.get('ascii2d').facets.limits.value.status,'no-public-web-file-limit-found');});
 await test('R09 Baidu community statement is advisory only',async()=>{A.equal(global.JingSouUploadRules.limits.baidu,undefined);A.equal(byId.get('baidu').facets.limits.value.status,'community-claim-unverified');A.deepEqual(await global.JingSouUploadRules.checkSource('baidu',{size:5000001}),{ok:true});});
 for(const [id,family] of [['google-lens-hk','google'],['bing-visual-us','bing'],['yandex-tr','yandex'],['pinterest-lens-jp','pinterest']])await test('R09 exact family advisory '+id,()=>{const facet=byId.get(id).facets.limits;A.equal(facet.value.source,global.JingSouUploadRules.limitEvidence[family].source);A.equal(facet.scope,'adapter-family');A.equal(facet.value.maxBytes,undefined);});
 await test('R09 keyword providers do not inherit upload advice',()=>{for(const r of lib.rows.filter(r=>r.category!=='reverse'))A.equal(r.facets.limits.value,null);});
 await test('R12 Lenso expand-only policy and official evidence',()=>{const r=byId.get('lenso');A.equal(r.facets.pagination.value.siteSpecificMechanism,'expand-only');A.ok(r.facets.pagination.value.evidence.includes('lenso.ai/en/faq'));});
 for(const id of ['saucenao','ascii2d','iqdb','tineye'])await test('R12 '+id+' explicit-link-only safe policy',()=>A.equal(byId.get(id).facets.pagination.value.siteSpecificMechanism,'explicit-link-only'));
 await test('105-engine learning seed matrix preserves full catalog count',()=>A.equal(lib.rows.length,105));
 await test('TinEye result route recognized on URL search and opaque result id',()=>{A.equal(R.resultRoute('tineye','https://tineye.com/search?url=https%3A%2F%2Fexample.com%2Fa.jpg'),true);A.equal(R.resultRoute('tineye','https://tineye.com/search/abc123'),true);A.equal(R.resultRoute('tineye','https://tineye.com/'),false);});
 await test('SauceNAO result route recognized only on search endpoint',()=>{A.equal(R.resultRoute('saucenao','https://saucenao.com/search.php?db=999'),true);A.equal(R.resultRoute('saucenao','https://saucenao.com/'),false);});
 await test('Ascii2D file/URL/color/feature result routes recognized',()=>{for(const path of ['/search/file/abc','/search/uri/abc','/search/color/abc','/search/bovw/abc'])A.equal(R.resultRoute('ascii2d','https://ascii2d.net'+path),true);A.equal(R.resultRoute('ascii2d','https://ascii2d.net/'),false);});
 await test('IQDB only result URL routes recognized',()=>{A.equal(R.resultRoute('iqdb','https://iqdb.org/?url=https%3A%2F%2Fexample.com%2Fa.jpg'),true);A.equal(R.resultRoute('iqdb','https://iqdb.org/'),false);});
 const bg=fs.readFileSync('background.js','utf8'),start=bg.indexOf('function isExistingEngineResultRoute('),end=bg.indexOf('const recoveryGuard',start),ctx=vm.createContext({URL,JingSouResultReadiness:R});
 vm.runInContext(bg.slice(start,end),ctx);
 for(const [id,url] of [['tineye','https://tineye.com/search?url=https%3A%2F%2Fexample.com%2Fa.jpg'],['saucenao','https://saucenao.com/search.php?db=999'],['ascii2d','https://ascii2d.net/search/color/abc'],['iqdb','https://iqdb.org/?url=https%3A%2F%2Fexample.com%2Fa.jpg']])await test('R15 existing-result handoff route '+id,()=>A.equal(ctx.isExistingEngineResultRoute(global.ENGINE_CATALOG.find(e=>e.id===id),url),true));
 console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
