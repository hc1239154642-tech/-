'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../engines');require('../adapters/result-rules');require('../adapters/upload-rules');require('../adapters/visual-entry');require('../adapters/upload-confirmation');require('../search-engine-capabilities');
const Seeds=global.JingSouEngineRuleSeeds=require('../resource/engine-rule-seeds'),X=require('../resource/reverse-rule-extractor'),P=require('../search-continuation');
const lib=X.build(Seeds.current()),bg=fs.readFileSync('background.js','utf8');let pass=0,fail=0;
async function t(name,fn){try{await fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
// Actual dispatch function, with a capture-only Chrome injection stub.
const rules=global.JingSouResultRules, resolve=global.JingSouResolveResultRule;
const ctx=vm.createContext({JingSouResultRules:rules,JingSouResolveResultRule:resolve,executePageScript:async(_tab,_c,s)=>[{result:[{engineId:s.args[0],rule:s.args[2]}]}]});
vm.runInContext(bg.slice(bg.indexOf('async function collectImagesFromTab('),bg.indexOf('// P1/P0 diagnostic snapshot')),ctx);
async function dispatched(id){return (await ctx.collectImagesFromTab(1,{id,name:id},{primeScroll:false,expectedUrl:'https://example.org/search'}))[0];}
async function dynamic(total,visibleCount,atEnd,scrollOnly){
 const loc=new URL('https://www.bing.com/images/search?q=wood'),events={clicks:0,scrolls:0,count:1};
 const root={scrollTop:atEnd?600:0,scrollHeight:1000,clientHeight:400,dispatchEvent(){events.scrolls++}};
 const nodes=Array.from({length:total},(_,i)=>({getBoundingClientRect:()=>({width:i<visibleCount?20:0,height:10}),getAttribute:()=> 'show more results',closest:()=>null,click(){events.clicks++;events.count++}}));
 const document={body:{innerText:''},scrollingElement:root,documentElement:root,querySelectorAll:s=>s==='button,[role=button]'?nodes:s.startsWith('main,')?[]:Array(events.count).fill({})};
 const c=vm.createContext({URL,location:loc,document,innerHeight:400,getComputedStyle:()=>({display:'block',visibility:'visible',overflowY:'auto'}),Event:class{},setTimeout:fn=>fn(),requireCollectorTab:async()=>({url:loc.href}),executePageScript:async(_t,_c,s)=>[{result:await s.func(...s.args)}]});
 vm.runInContext(bg.slice(bg.indexOf('async function advanceSearchResultContent('),bg.indexOf('async function requireCollectorTab(')),c);
 const result=await c.advanceSearchResultContent(1,{id:'bing-images',category:'keyword',template:loc.href},{url:loc.href,continuationPolicy:scrollOnly?'scroll-only':'legacy-guarded'});
 return {result,...events};
}
(async()=>{
 const matrix=[];
 for(const row of lib.rows){const actual=await dispatched(row.id),expected=row.facets.result.value;matrix.push({engineId:row.id,category:row.category,facets:Object.fromEntries(X.FACETS.map(f=>[f,{state:row.facets[f].state,scope:row.facets[f].scope}])),dispatchParser:actual.rule?.parser||null,referenceParser:expected?.parser||null,liveVerified:false});await t('catalog rule dispatch '+row.id,()=>{A.equal(actual.engineId,row.id);A.equal(actual.rule?.parser||null,expected?.parser||null);A.equal(actual.rule?.itemSelector||null,expected?.itemSelector||null);A.equal(row.liveVerified,false);A.equal(row.deployable,false);});}
 for(const id of ['google-lens-fr','google-lens-ca','google-lens-au'])await t('family reference remains non-site-specific '+id,()=>{const r=lib.rows.find(x=>x.id===id);A.equal(r.result,null);A.equal(r.facets.result.scope,'adapter-family');A.equal(r.facets.result.value.runtimeEngineId,'google-lens')});
 for(const id of ['google-lens-evil','google-lens-frx','constructor','__proto__','toString',['google-lens-fr'],null])await t('unknown ID '+JSON.stringify(id),async()=>{const r=await dispatched(id);A.equal(Object.keys(r.rule).length,0);});
 for(const total of [0,1,2,3,4,8])for(let visible=0;visible<=Math.min(total,3);visible++)for(const atEnd of [false,true])for(const scrollOnly of [false,true])await t(`dynamic total=${total} visible=${visible} end=${atEnd} scrollOnly=${scrollOnly}`,async()=>{const x=await dynamic(total,visible,atEnd,scrollOnly);if(!scrollOnly&&visible>1){A.equal(x.result.reason,'AMBIGUOUS_DYNAMIC_CONTROL');A.equal(x.clicks,0);A.equal(x.scrolls,0);A.equal(P.isPartialStop(x.result.reason),true)}else if(!scrollOnly&&visible===1){A.equal(x.clicks,1);A.equal(x.result.mode,'load-more')}else{A.equal(x.clicks,0);A.equal(x.scrolls,1);if(atEnd)A.equal(x.result.reason,'SCROLL_AT_END');else A.equal(x.result.mode,'infinite-scroll')}});
 await t('bisect first ambiguous visible control count',async()=>{let lo=0,hi=32,trace=[];while(lo<hi){const m=(lo+hi)>>1,x=await dynamic(32,m,true,false),bad=x.result.reason==='AMBIGUOUS_DYNAMIC_CONTROL';trace.push([m,bad]);if(bad)hi=m;else lo=m+1}console.log('BISECT',JSON.stringify(trace));A.equal(lo,2)});
 if(process.env.RULE_MATRIX)fs.writeFileSync(process.env.RULE_MATRIX,JSON.stringify({facetOrder:X.FACETS,rows:matrix,liveVerified:0},null,2));
 console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
