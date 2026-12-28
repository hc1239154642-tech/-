'use strict';
const A=require('node:assert/strict');
require('../adapters/result-rules.js');
const S=require('../search-continuation.js');
let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS',pass,name);}catch(e){fail++;console.log('FAIL',name,e.message);}}
async function run(engine,url,candidates){let advanced=0,navigated=0,policySeen=null;const api={currentUrl:async()=>url,collect:async()=>[{url:'https://img.example/result.jpg',originalUrl:'https://img.example/result.jpg',engineId:engine.id}],pagination:async()=>candidates,advanceDynamic:async(_tab,_engine,context)=>{advanced++;policySeen=context.continuationPolicy;return {advanced:false,reason:'SCROLL_AT_END'};},navigate:async()=>{navigated++;},ready:async()=>true};const result=await S.collect(1,engine,api,{maxPages:3});return {result,advanced,navigated,policySeen};}
(async()=>{
 await test('Lenso is explicitly expand-only, not generic click policy',()=>A.equal(S.continuationPolicy({id:'lenso'}),'expand-only'));
 await test('Lenso dynamic dispatch carries its site policy to the adapter callback',async()=>{const x=await run({id:'lenso',category:'reverse'},'https://lenso.ai/zh/results/abc',[]);A.equal(x.advanced,1);A.equal(x.policySeen,'expand-only');A.equal(x.navigated,0);});
 await test('Lenso never follows an unverified explicit next link as a page number',async()=>{const x=await run({id:'lenso',category:'reverse'},'https://lenso.ai/zh/results/abc?page=1',[{href:'https://lenso.ai/zh/results/abc?page=2',next:true}]);A.equal(x.advanced,0);A.equal(x.navigated,0);A.equal(x.result.stoppedReason,'SITE_POLICY_DYNAMIC_ONLY');});
 for(const id of ['saucenao','ascii2d','iqdb','tineye'])await test(id+' never guesses a dynamic page/scroll action',async()=>{const url=id==='saucenao'?'https://saucenao.com/search.php?db=999':id==='ascii2d'?'https://ascii2d.net/search/color/abc':id==='iqdb'?'https://iqdb.org/?url=https%3A%2F%2Fexample.com%2Fa.jpg':'https://tineye.com/search/abc';const x=await run({id,category:'reverse'},url,[]);A.equal(x.advanced,0);A.equal(x.result.stoppedReason,'PAGINATION_POLICY_REVIEW');});
 await test('Ascii2D color-to-bovw mode link is rejected as pagination',()=>{const url='https://ascii2d.net/search/color/abc';const modeSwitchLink={href:'https://ascii2d.net/search/bovw/abc',label:'Feature search',next:false};A.equal(S.nextPage(url,[modeSwitchLink]),null);});
 // Exhaustive explicit-link boundary cases: one unambiguous next link only.
 const base='https://site.example/search?q=tree&page=1';
 const next='https://site.example/search?q=tree&page=2';
 const accepted=entry=>S.nextPage(base,[entry]);
 await test('one visible same-origin next link advances exactly one numeric page',()=>A.equal(accepted({href:next,next:true}),next));
 await test('duplicate copies of the same next link collapse to one destination',()=>A.equal(S.nextPage(base,[{href:next,next:true},{href:next+'#top',next:true}]),next));
 await test('ambiguous multiple next destinations fail closed',()=>A.equal(S.nextPage(base,[{href:next,next:true},{href:'https://site.example/search?q=tree&page=3',next:true}]),null));
 await test('ordinary publisher link is never treated as pagination',()=>A.equal(accepted({href:next,next:false}),null));
 await test('cross-origin next link is rejected',()=>A.equal(accepted({href:'https://other.example/search?q=tree&page=2',next:true}),null));
 await test('HTTP downgrade is rejected from HTTPS result page',()=>A.equal(accepted({href:'http://site.example/search?q=tree&page=2',next:true}),null));
 await test('path-changing link is rejected even when it says next',()=>A.equal(accepted({href:'https://site.example/search/2?q=tree&page=2',next:true}),null));
 await test('unreviewed query parameter mutation is rejected',()=>A.equal(accepted({href:'https://site.example/search?q=tree&sort=new&page=2',next:true}),null));
 await test('duplicate page parameters are rejected',()=>A.equal(accepted({href:'https://site.example/search?q=tree&page=1&page=2',next:true}),null));
 await test('non-numeric cursor is rejected rather than guessed',()=>A.equal(accepted({href:'https://site.example/search?q=tree&page=next',next:true}),null));
 await test('backward page movement is rejected',()=>A.equal(S.nextPage('https://site.example/search?q=tree&page=2',[{href:'https://site.example/search?q=tree&page=1',next:true}]),null));
 await test('visited destination is rejected to prevent loops',()=>A.equal(S.nextPage(base,[{href:next,next:true}],[next]),null));
 await test('URL fragment is stripped before duplicate identity comparison',()=>A.equal(S.nextPage(base,[{href:next+'#page',next:true}]),next));
 await test('credential-bearing next link is rejected',()=>A.equal(accepted({href:'https://user:pass@site.example/search?q=tree&page=2',next:true}),null));
 await test('rotating CDN signatures do not split the same image identity',()=>{
  const oldUrl='https://cdn.example/a.jpg?X-Amz-Signature=old&X-Amz-Date=1&width=1200';
  const newUrl='https://cdn.example/a.jpg?X-Amz-Signature=new&X-Amz-Date=2&width=1200';
  A.equal(S.identity({originalCandidateUrl:oldUrl}),S.identity({originalCandidateUrl:newUrl}));
 });
 await test('non-auth image transforms remain distinct in identity',()=>{
  A.notEqual(S.identity({url:'https://cdn.example/a.jpg?width=800&sig=old'}),
   S.identity({url:'https://cdn.example/a.jpg?width=1200&sig=new'}));
 });
 await test('credential-bearing image identities fail closed',()=>A.equal(S.identity({url:'https://user:pass@cdn.example/a.jpg'}),''));

 await test('fresh signed primary candidate refreshes even when normalized candidate history is unchanged',()=>{
  const oldUrl='https://cdn.example/a.jpg?X-Amz-Signature=old&width=1200';
  const freshUrl='https://cdn.example/a.jpg?X-Amz-Signature=fresh&width=1200';
  const seed=S.mergePageResults([],[{url:'https://cdn.example/thumb.jpg',originalCandidateUrl:oldUrl,
   originalCandidateUrls:[oldUrl,freshUrl],sourcePage:'https://site.example/page1'}],1,'google');
  const update=S.mergePageResults(seed.items,[{url:'https://cdn.example/thumb.jpg',originalCandidateUrl:freshUrl,
   originalCandidateUrls:[oldUrl,freshUrl],sourcePage:'https://site.example/page1'}],2,'google');
  A.equal(update.items.length,1);
  A.equal(update.items[0].originalCandidateUrl,freshUrl);
  A.deepEqual(update.items[0].originalCandidateUrls,[freshUrl]);
 });
 await test('preview-only pagination updates cannot pollute an explicit original candidate pool',()=>{
  const thumb='https://cdn.example/thumb.jpg',original='https://cdn.example/original.jpg';
  const first=S.mergePageResults([],[{url:thumb,originalCandidateUrls:[original],sourcePage:'https://site.example/page1'}],1,'google');
  const second=S.mergePageResults(first.items,[{url:thumb,originalCandidateUrls:[],sourcePage:'https://site.example/page2'}],2,'google');
  A.equal(second.items.length,1);A.deepEqual(second.items[0].originalCandidateUrls,[original]);
 });
 await test('malformed and non-http resource URLs never become replay identities',()=>{
  A.equal(S.identity({url:'javascript:alert(1)'}),'');
  A.equal(S.identity({url:'not a URL'}),'');
  A.equal(S.identity({url:'https://user:pass@cdn.example/a.jpg'}),'');
 });
 await test('pagination merge deduplicates signed candidate URLs and keeps the freshest fetch URL',()=>{
  const oldUrl='https://cdn.example/a.jpg?X-Amz-Signature=old&width=1200';
  const newUrl='https://cdn.example/a.jpg?X-Amz-Signature=new&width=1200';
  const first=S.mergePageResults([],[{url:'https://cdn.example/thumb.jpg',originalCandidateUrl:oldUrl,originalCandidateUrls:[oldUrl],sourcePage:'https://site.example/page1'}],1,'google');
  const second=S.mergePageResults(first.items,[{url:'https://cdn.example/thumb.jpg',originalCandidateUrl:newUrl,originalCandidateUrls:[newUrl],sourcePage:'https://site.example/page2'}],2,'google');
  A.equal(second.items.length,1);A.equal(second.items[0].originalCandidateUrl,newUrl);
  A.ok(second.items[0].originalCandidateUrls.includes(newUrl));A.equal(second.items[0].originalCandidateUrls.includes(oldUrl),false);
  A.deepEqual(second.items[0].sourcePages,['https://site.example/page1','https://site.example/page2']);
 });

 console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
