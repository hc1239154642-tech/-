const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const F=require('../gallery-fusion-v3'),S=require('../search-strategy-v3'),Q=require('../gallery-quality'),T=require('../page-text-index'),C=require('../gallery-cross-engine'),V=require('../visual-score'),G=require('../search-guide');let n=0;
function t(name,fn){fn();n++;console.log('PASS',name)}
const a={resultId:'a',engineId:'google',url:'https://a.example/a.jpg',originalCandidateUrl:'https://source.example/orig.jpg',width:200,height:200,title:'garden courtyard'};
const b={...a,resultId:'b',engineId:'bing',url:'https://b.example/b.jpg',title:'garden'};
const c={...a,resultId:'c',engineId:'yandex',url:'https://c.example/c.jpg',originalCandidateUrl:'https://source.example/different.jpg',title:'garden courtyard'};
const records=new Map([['a',{visual:80,taskId:'t',createdAt:123,url:a.url}],['b',{visual:95,taskId:'t',createdAt:123,url:b.url}]]);
const opts={query:'garden courtyard',records,taskId:'t',createdAt:123,weight:65,scoreText:T.score,quality:Q,fold:true,requireAll:true};
t('fold same original despite different preview; no unrelated originals',()=>{const v=F.view([a,b,c],opts);A.equal(v.unique,2);A.equal(v.images[0].resultId,'a');A.deepEqual(v.images[0]._sameSourceResultIds,['a','b']);A.equal(v.images[0]._sameSourceEngines,2);A.equal(v.images[0]._fusionEvidence.combined,87)});
t('fold off leaves all cards',()=>A.equal(F.view([a,b,c],{...opts,fold:false}).unique,3));
t('frozen source data not mutated',()=>{const rows=[Object.freeze({...a}),Object.freeze({...b})];const before=JSON.stringify(rows);F.view(rows,opts);A.equal(JSON.stringify(rows),before)});
t('selection remains folded, not lost',()=>A.deepEqual(C.selectionSummary(F.view([a,b],opts).images,new Set(['a','b'])),{total:2,visible:1,folded:1,otherHidden:0}));
for(const [name,x,y,same] of [ ['same preview',{url:a.url},{url:a.url},true],['different host',{url:a.url},{url:b.url},false],['signed query',{url:a.url+'?sig=1'},{url:a.url+'?sig=2'},false],['query ordering',{url:a.url+'?a=1&b=2'},{url:a.url+'?b=2&a=1'},false],['fragment',{url:a.url+'#1'},{url:a.url+'#2'},false],['tracking',{url:a.url+'?utm_source=a'},{url:a.url},false],['candidate conflict',a,{...a,originalUrl:c.originalCandidateUrl},false],['variant conflict',a,{...a,variants:[c.originalCandidateUrl]},false],['unsafe',{url:'javascript:foo'},{url:'javascript:foo'},false],['credential',{url:'https://u:p@a.example/x'},{url:'https://u:p@a.example/x'},false],['thumbnail vs original',{url:a.originalCandidateUrl},a,false]])t(name,()=>A.equal(F.view([x,y],opts).unique,same?1:2));
for(const visual of [null,0,80,100])for(const text of [null,'garden','garden courtyard'])for(const weight of [0,50,100])t(`matrix ${visual}/${text}/${weight}`,()=>{const item={...a,title:text??'',sourcePage:'https://x.example/garden'};const r=new Map([['a',{visual,url:a.url,taskId:'t',createdAt:123}]]);const e=F.measure(item,{...opts,records:r,weight});A.equal(e.visual,visual);const expected=text==='garden courtyard'?100:null;A.equal(e.text,expected);A.equal(e.combined,visual!==null&&expected!==null?Math.round((visual*weight+expected*(100-weight))/100):null)});
t('URL-only hit not text evidence',()=>A.equal(F.measure({...a,title:'',sourcePage:'https://example.org/garden/courtyard'},opts).text,null));
t('partial URL-only token cannot inflate score',()=>{const e=F.measure({...b,sourcePage:'https://x.example/courtyard'},{...opts,requireAll:false});A.equal(e.text,50)});
t('stale result URL',()=>A.equal(F.measure({...a,url:b.url},opts).visual,null));
t('stale task',()=>A.equal(F.measure(a,{...opts,taskId:'other'}).visual,null));
t('verified resolution stays on its own card',()=>{const v=F.view([a,{...b,originalVerified:true,verifiedOriginalUrl:b.originalCandidateUrl,originalWidth:3000,originalHeight:2000}],opts);A.equal(v.images[0].resultId,'a');A.equal(v.images[0]._fusionEvidence.verified,false);A.equal(v.images[0].originalVerified,undefined)});
t('large view preserves input count, order stable for ties',()=>{const rows=Array.from({length:10000},(_,i)=>({...a,resultId:'r'+i,url:a.url+'?i='+i,originalCandidateUrl:undefined,title:''}));const out=F.view(rows,{...opts,query:'',records:new Map()});A.equal(out.raw,10000);A.equal(out.unique,10000);A.equal(out.images[9999].resultId,'r9999')});
for(const q of ['庭院','道路 景观','courtyard garden','modern plaza'])t('intent '+q,()=>{const s=S.suggestions(q);A.equal(s.length,5);A.ok(s.every(x=>x.query.startsWith(q+' ')));for(const item of s){A.equal(S.choose(q,item.id),item.query);A.equal(G.compile({keywords:item.query}).query,item.query)}});
for(const q of ['','普通查询','庭院;公园','庭院\n道路','"庭院"','庭院 -酒店','庭院 OR 公园','site:example.com 庭院','庭院 | 公园','https://x.example/庭院','庭院'+('x'.repeat(301))])t('preserve '+q.slice(0,30),()=>A.deepEqual(S.suggestions(q),[]));
t('exact phrase protected',()=>A.equal(S.choose('庭院','reference',{exact:true}),null));
t('no duplicate intent',()=>A.equal(S.choose('庭院 设计案例','reference'),null));
t('unknown intent does not modify draft',()=>A.equal(S.choose('庭院','not-supported'),null));

// Same-source representative must agree with the current canonical proof.
t('M05 representative never trusts legacy or mismatched original byte evidence',()=>{
 const candidate=a.originalCandidateUrl,sha='a'.repeat(64),bytes={byteLength:1024,finalUrl:candidate,mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:sha};
 const proven={...a,originalVerified:true,originalWidth:3000,originalHeight:2000,verifiedOriginalUrl:candidate,originalByteEvidence:bytes,assetId:'asset:sha256:'+sha};
 const legacy={...b,originalVerified:true,originalWidth:9000,originalHeight:8000,verifiedOriginalUrl:candidate};
 const bad=[legacy,{...legacy,originalByteEvidence:bytes,assetId:'asset:sha256:'+'b'.repeat(64)},{...legacy,originalByteEvidence:{...bytes,finalUrl:legacy.url}},{...legacy,originalByteEvidence:{...bytes,mimeType:'text/html'}},{...legacy,originalByteEvidence:{...bytes,byteLength:0}},{...legacy,originalByteEvidence:bytes,verifiedOriginalUrl:c.originalCandidateUrl}];
 A.equal(C.verified(proven),true);
 for(const row of bad){A.equal(Q.verifiedOriginalMatches(row),false);A.equal(C.verified(row),false);const result=C.view([row,proven]);A.equal(result.unique,1);A.equal(result.images[0].resultId,'a');A.deepEqual(result.images[0]._sameSourceResultIds,['b','a']);A.equal(C.selectionSummary(result.images,new Set(['b'])).folded,1);}
 A.equal(C.verified({...proven,assetId:undefined}),true);
 const originalOnly={...proven,originalCandidateUrl:undefined,originalUrl:candidate};A.equal(Q.verifiedOriginalMatches(originalOnly),true);A.equal(C.verified(originalOnly),true);
 const low={...legacy,originalVerified:false,width:50,height:50};A.equal(C.view([low,a]).images[0].resultId,'a');
});

// Execute the actual gallery render function with a controlled mock DOM.
const code=fs.readFileSync(require.resolve('../gallery.js'),'utf8');const render=code.slice(code.indexOf('function gallerySourceMatches('),code.indexOf('function bindEngineTileGestures('))+code.slice(code.indexOf('function syncGalleryQuickFilterButtons()'),code.indexOf('async function exportCurrentBugChain()'));
const inputs={'#orientation':{value:'all'},'#resultSort':{value:'evidence'},'#keywordFilter':{value:'garden courtyard'},'#keywordAllTerms':{checked:true},'#visualRanking':{checked:true},'#visualWeight':{value:'65'}};
const nodes=new Proxy(inputs,{get:(o,k)=>o[k]??(o[k]={value:'',textContent:'',classList:{toggle(){},contains(){return false}},b:{},span:{}})});
const ctx={document:{querySelectorAll:()=>[]},JingSouEvidencePopover:{refresh(){}},JingSouRenderBudget:require('../gallery-render-budget.js'),budgetEnabled:false,budgetPage:0,virtualEnabled:false,virtualStamp:"",state:{images:[a,b,c],visible:[],sameSourceView:true,selected:new Set(['b']),quickFilter:'all',engineStatuses:{},taskId:'t',taskCreatedAt:123},$:s=>nodes[s],visualRecords:records,JingSouFusionV3:F,JingSouGalleryQuality:Q,JingSouPageTextIndex:T,JingSouCrossEngine:C,JingSouVisualScore:V,JingSouGridReconcile:{render(_grid,images){ctx.rendered=images}},hideSourceHoverTip(){},closeAssociatedLinks(){},isResultDecoration(){return false},makeCard(){},resultSelectionId:x=>x.resultId,updateSelectionBar(){}};vm.createContext(ctx);vm.runInContext(render,ctx);
t('actual render fusion then restore original cards',()=>{ctx.render();A.equal(ctx.rendered.length,2);A.equal(ctx.rendered[0].resultId,'a');A.equal(ctx.state.selected.has('b'),true);ctx.state.sameSourceView=false;nodes['#resultSort'].value='resolution-desc';ctx.render();A.equal(ctx.rendered.length,3);A.equal(ctx.state.images[1],b)});
t('actual render engine filter before grouping',()=>{ctx.state.sameSourceView=true;ctx.state.activeEngineId='bing';ctx.state.engineCatalog=[{id:'bing'}];nodes['#resultSort'].value='evidence';ctx.render();A.equal(ctx.rendered.length,1);A.equal(ctx.rendered[0].resultId,'b')});
// Execute actual intent UI refresh and verify draft remains unchanged.
const pop=fs.readFileSync(require.resolve('../popup.js'),'utf8');const rf=pop.slice(pop.indexOf('function refreshGuideIntents(){'),pop.indexOf('function refreshGuide(){'));
const ui={'#guideIntent':{value:'reference',options:[],replaceChildren(){this.options=[]},append(x){this.options.push(x)}},'#guideKeywords':{value:'庭院'},'#guideIntentApply':{},'#guideIntentStatus':{}};
const pc={$:s=>ui[s],document:{createElement:()=>({})},guideOptions:()=>({mode:'basic'}),JingSouStrategyV3:S};vm.createContext(pc);vm.runInContext(rf,pc);
t('actual guide refresh leaves original draft',()=>{pc.refreshGuideIntents();A.equal(ui['#guideKeywords'].value,'庭院');A.equal(ui['#guideIntent'].options.length,6);A.equal(ui['#guideIntentApply'].disabled,false);ui['#guideKeywords'].value='庭院;公园';pc.refreshGuideIntents();A.equal(ui['#guideIntent'].value,'');A.equal(ui['#guideIntentApply'].disabled,true)});
console.log(`TOTAL ${n}/${n} PASS (Node and actual-source mocked DOM; not native)`);
