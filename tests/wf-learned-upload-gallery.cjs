'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.env.BACKGROUND_SOURCE||require.resolve('../background'),'utf8');
const entry='https://example.test/search',url=x=>'https://example.test/'+x,engine={id:'custom-learned',category:'reverse',mode:'assist',name:'Learned',home:entry,uploadSelector:'#file',uploadFlow:{resultRule:{card:'.card',title:'h2',link:'a',cover:'img'}}};
const a={url:url('a'),cover:url('a.jpg'),title:'A'},b={url:url('b'),cover:url('b.jpg'),title:'B'},old={url:url('old'),cover:url('old.jpg'),title:'Old'},receipt={status:'new-results-observed',documentId:'doc',stableUrls:[a.url,b.url],stableCovers:[[a.url,a.cover],[b.url,b.cover]],added:2};
let n=0;const test=async(label,f)=>{await f();console.log('PASS',++n,label)};
function fixture({first=[a,b,old],second=first,fault='',snapshot=[engine]}={}){
 let reads=0,allowed=true,current=true,nav=0,uploads=0,live,history,closed=false,finals=[];const galleryTabs=new Map(),groups=new Map(),windows=new Map(),map=new Map();
 const c={console,URL,crypto,structuredClone,navigator:{userAgent:'Chromium'},galleryTabs,collectorGroups:groups,collectorWindows:windows,recoveryGuard:{busy:()=>false},
  chrome:{permissions:{contains:async()=>allowed},tabs:{get:async()=>({url:entry,status:'complete'}),create:async()=>({id:1,windowId:1}),update:async()=>{}},runtime:{getURL:p=>'chrome-extension://fixture/'+p},storage:{local:{set:async()=>{},get:async()=>({diagnosticLogs:[]})}},tabGroups:{update:async()=>{}}},
  ResourceCollector:{extract:require("../resource/collector").extract,executeBound:async(ch,t,u,fn,args,o)=>{A.equal(t,2);A.equal(u,entry);A.equal(o.documentId,'doc');A.equal(await o.beforeAction(),true);reads++;if(fault==='revoke'&&reads===2)allowed=false;if(fault==='close'&&reads===2){current=false;galleryTabs.clear();}return {documentId:fault==='doc'&&reads===2?'doc2':'doc',result:reads%2===1?first:second};}},
  requireFeature:async()=>{},isCustomReverseEngine:e=>e.id.startsWith('custom-'),filterNewSearchEngines:async()=>snapshot,assertDispatchSnapshot:async es=>{if(fault==='registry'&&reads>=2)throw Error('registry changed');return es},customReverseDefinition:(m,h,x,s,f)=>({...engine,mode:m,home:h,uploadSelector:s,uploadFlow:f}),buildEngineUrl:e=>e.home,createCollectorTab:async()=>{nav++;return {tab:{id:2}}},waitForTabReady:async()=>{},runGuardedUpload:async(t,e,u,fn)=>fn(u),fillCustomReverseUpload:async()=>{uploads++;return receipt},readGalleryTask:async()=>live,bindSearchPage:async()=>{if(fault==='late-doc')throw Error('document changed');return 'doc'},
  asLocalUploadEngine:e=>e,saveSearchHistory:async(t,e)=>{history=e},safeRotationMetrics:()=>null,writeGalleryTask:async s=>{live=structuredClone(s)},
  publishLiveResults:async(base,collected,statuses,running)=>{finals.push({running,statuses:structuredClone(statuses),images:[...collected.values()]});live={...base,engineStatuses:statuses,images:[...collected.values()]};return true},
  JingSouAdaptiveSearch:{verifiedEvidence:()=>({directLimit:1,reports:[]}),order:x=>x,runProgressive:async()=>{}},runConcurrent:async()=>{},recordBugTraceBatch:async()=>{},appendUnmergedResult:(m,r,id,i)=>m.set(id+':'+i,r),rollbackPendingGallery:async()=>{},livePublishQueue:Promise.resolve()};
 vm.createContext(c);const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
 vm.runInContext(cut('async function collectLearnedUploadCards(', '// Legacy custom upload'),c);vm.runInContext(cut('async function runLiveSearch(', 'function isTrustedUploadEngine('),c);
 return {c,run:(r=receipt)=>c.collectLearnedUploadCards(2,engine,entry,r,async()=>current),live:()=>c.runLiveSearch([],'data:image/png;base64,AA==','test','',false,true,[engine.id],'data:image/png;base64,AA==',null,()=>{},null,snapshot),stats:()=>({reads,nav,uploads,finals,history})};
}
(async()=>{
 await test('stable receipt and two independent reads exclude old cards',async()=>{const f=fixture();const r=await f.run();A.deepEqual(Array.from(r,x=>x.url),[a.cover,b.cover]);A.ok(r.every(x=>x.originalVerified===false&&!x.originalUrl&&x.width===0));A.equal(f.stats().reads,2)});
 for(const fault of ['doc','revoke','close'])await test('reject '+fault,async()=>A.rejects(fixture({fault}).run()));
 for(const r of [null,{...receipt,status:'input-dispatched'},{...receipt,documentId:''},{...receipt,stableUrls:[a.url,a.url]},{...receipt,stableUrls:[a.url,'https://other.test/b']}])await test('invalid receipt '+n,async()=>A.rejects(fixture().run(r)));
 const variants=[['same source',b],['cover drift',{...b,cover:url('different.jpg')}],['no cover',{...b,cover:null}],['cross origin',{...b,cover:'https://other.test/b.jpg'}],['bad scheme',{...b,cover:'javascript:alert(1)'}],['credentials',{...b,cover:'https://u:p@example.test/b.jpg'}],['title missing',{...b,title:''}]];
 for(const [label,v] of variants)await test(label,async()=>{const r=await fixture({second:[a,v,old]}).run();A.equal(r.length,label==='same source'?2:1)});
 await test('missing same-origin cover receipt rejected',async()=>A.rejects(fixture().run({...receipt,stableCovers:undefined})));
 await test('same-origin stale cover receipt excluded',async()=>{const changed={...b,cover:url('changed.jpg')};const r=await fixture({first:[a,changed]}).run();A.deepEqual(Array.from(r,x=>x.url),[a.cover])});
 await test('ambiguous same link different covers excluded',async()=>{const r=await fixture({first:[a,b,{...b,cover:url('other.jpg')}]}).run();A.equal(r.length,1)});
 await test('custom-only actual live background functions publish once after upload',async()=>{const f=fixture();const r=await f.live();const s=f.stats();A.equal(r.count,2);A.equal(s.nav,1);A.equal(s.uploads,1);A.deepEqual(Array.from(s.history,e=>e.id),[engine.id]);A.ok(s.finals.slice(0,-1).every(x=>x.running));A.equal(s.finals.at(-1).running,false);A.equal(s.finals.at(-1).statuses[engine.id].count,2);A.equal(s.finals.at(-1).statuses[engine.id].status,'partial')});
 for(const fault of ['registry','late-doc','revoke'])await test('late failure does not publish cards '+fault,async()=>{const f=fixture({fault});const r=await f.live();A.equal(r.count,0);A.equal(f.stats().uploads,1);A.equal(f.stats().finals.at(-1).running,false)});
 await test('gallery close blocks final publication',async()=>{const f=fixture({fault:'close'});const r=await f.live();A.equal(r.stopped,true);A.ok(f.stats().finals.every(x=>x.running));A.equal(f.stats().uploads,1)});
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
