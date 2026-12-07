'use strict';
// Navigation uncertainty must retain earlier proof without replaying upload.
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../background'),'utf8');
const start=source.indexOf('async function collectLearnedUploadCards('),end=source.indexOf('async function openCustomReverseSearches(',start);
async function run(nextUrl,{failNavigation=false}={}){
 const entry='https://example.test/search',rows=[{url:'https://example.test/a',cover:'https://example.test/a.jpg',title:'A'},{url:'https://example.test/b',cover:'https://example.test/b.jpg',title:'B'}];
 let navigations=0,reads=0,bound;
 const collector={extract:function extract(){},executeBound:async(c,t,u,fn,args,o)=>{A.ok(await o.beforeAction());if(args.length===1)return {documentId:o.documentId,result:nextUrl};reads++;return {documentId:o.documentId,result:u===entry?rows:[...rows,{url:'https://example.test/c',cover:'https://example.test/c.jpg',title:'C'}]};},navigateBound:async()=>{navigations++;},waitNavigationBound:async()=>({documentId:'doc2'})};
 // Cover validation uses the actual production URL validator.
 const actual=require('../resource/collector');collector.extract=actual.extract;
 if(failNavigation)collector.navigateBound=async()=>{navigations++;throw Error('navigation timeout');};
 const ctx=vm.createContext({URL,structuredClone,ResourceCollector:collector,chrome:{permissions:{contains:async()=>true}}});vm.runInContext(source.slice(start,end),ctx);
 const cards=await ctx.collectLearnedUploadCards(1,{name:'test',uploadFlow:{resultRule:{card:'.card',link:'a',title:'h2',cover:'img'},continuation:{version:1,mode:'observed-next-link',maxPages:2,nextSelector:'a.next'}}},entry,{status:'new-results-observed',documentId:'doc1',stableUrls:rows.map(r=>r.url),stableCovers:rows.map(r=>[r.url,r.cover])},async()=>true,{onPageBound:r=>bound=r});
 return {cards,navigations,reads,bound};
}
run('https://example.test/search?page=2',{failNavigation:true}).then(()=>{throw Error('expected interrupted navigation');},error=>{A.equal(error.code,'LEARNED_PAGINATION_INTERRUPTED');A.equal(error.partialCards.length,2);A.equal(error.lastPage.documentId,'doc1');console.log('PASS uncertain navigation retains earlier page proof');}).catch(error=>{console.error(error);process.exitCode=1;});
(async()=>{const r=await run('https://example.test/search?page=2');A.equal(r.cards.length,3);A.equal(r.navigations,1);A.equal(r.reads,4);A.equal(r.bound.documentId,'doc2');A.ok(r.cards.every(x=>x.originalVerified===false));for(const url of ['https://foreign.test/page','https://u:p@example.test/page','https://example.test/search',null]){const x=await run(url);A.equal(x.navigations,0);A.equal(x.cards.length,2);}console.log('PASS learned pagination navigation, double reads, deduplication and 4 refusal cases');})().catch(e=>{console.error(e);process.exitCode=1;});
