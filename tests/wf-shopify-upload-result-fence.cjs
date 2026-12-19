'use strict';
const A=require('node:assert/strict'),path=require('node:path');
const H=require(process.env.HD_RULES||'../gallery-hd-rules.js'),U=require(process.env.UPLOAD_SESSION||'../adapters/upload-result-session.js');
let pass=0,fail=0;
async function check(label,fn){try{await fn();console.log('PASS',label);pass++}catch(e){console.log('FAIL',label,e.message);fail++}}
const routes=['https://polinas-potent-potions.myshopify.com/cdn/shop/files/science-beakers-blue-light-new.jpg','https://cdn.shopify.com/s/files/1/1234/5678/files/photo.png'];
const expected=(url)=>[{url,rule:'shopify-public-single-axis-2400',status:'candidate'}];
const url='https://example.test/result',img={url:'https://img.test/1.jpg',engineId:'demo'};
function setup(state){let tab={id:7,url,status:'complete',...state},active=true;const s=U.make({taskId:'t',engineId:'demo',tabId:7,entryUrl:url,baseline:[],identity:x=>x.url,validImage:x=>!!x?.url,resultRoute:(_id,u)=>u===url,isCurrent:async()=>active,readTab:async()=>({...tab})});s.observe({status:'input-set',evidence:{handoffAttempted:true}});return {s,patch:x=>Object.assign(tab,x),cancel:()=>{active=false}};}
(async()=>{
for(const base of routes)for(const axis of ['width','height'])for(const size of [1,450,2399,2400,5760,0])for(const reverse of [false,true]){
 const q=reverse?`${axis}=${size}&v=1683744744`:`v=1683744744&${axis}=${size}`;
 await check(base+'?'+q,()=>A.deepEqual(H.candidates(base+'?'+q),size>0&&size<2400?expected(base+'?'+q.replace(`${axis}=${size}`,`${axis}=2400`)):[]));}
for(const q of ['width=450','v=123','v=123&width=450&height=450','v=123&width=450&crop=center','v=123&width=450&token=x','v=123&width=450&width=600','v=123&v=456&width=450','v=123&width=%34%35%30','v=123&width=0450','v=123&width=-1','v=123&width=1e3','v=123&width=450#hash','v=abc&width=450','v=123&format=jpg','v=123&width=450&','v=123&width=450&&'])await check('reject '+q,()=>A.deepEqual(H.candidates(routes[0]+'?'+q),[]));
for(const base of [routes[0].replace('https:','http:'),routes[0].replace('.myshopify.com','.myshopify.com.evil.test'),routes[0].replace('/files/','/assets/'),routes[0].replace('https://','https://user@'),routes[0].replace('.jpg','.svg'),routes[1].replace('cdn.shopify.com','evil.test'),routes[1].replace('/1/1234/5678/','/x/1234/5678/')])await check('reject '+base,()=>A.deepEqual(H.candidates(base+'?v=123&width=450'),[]));
await check('indexed candidate integration',()=>A.deepEqual(H.candidateIndex([]).forImage({url:routes[0]+'?v=123&width=450'}),expected(routes[0]+'?v=123&width=2400')));
for(const phase of ['accept','publish'])for(const pendingUrl of [undefined,url,'https://example.test/other'])for(const status of ['complete','loading',undefined])for(const changed of [false,true]){
 const {s,patch}=setup();if(phase==='publish')await s.accept([img],url);patch({status,pendingUrl,...(changed?{url:'https://example.test/other'}:{})});const fn=()=>phase==='publish'?s.assertPublish():s.accept([img],url);
 await check(`${phase} ${status} ${pendingUrl} ${changed}`,async()=>{if(changed||pendingUrl||status!=='complete')await A.rejects(fn,/RESULT_ROUTE_UNCONFIRMED|RESULT_CONTEXT_CHANGED/);else await fn();if(phase==='accept'&&(changed||pendingUrl||status!=='complete'))A.equal(s.snapshot().validUniqueImages,0);});}
await check('readiness may inspect loading without accepting',async()=>{const {s,patch}=setup({status:'loading'});A.equal(await s.current(),url);await A.rejects(s.accept([img],url),/RESULT_NAVIGATION_PENDING/);patch({status:'complete'});A.deepEqual(await s.accept([img],url),[img]);await s.assertPublish();});
await check('cancellation still blocks',async()=>{const {s,cancel}=setup();cancel();await A.rejects(s.accept([img],url),/TASK_CHANGED/)});
// Exercise the actual provider waiting functions, not a duplicate implementation.
const fs=require('node:fs'),vm=require('node:vm'),background=fs.readFileSync(process.env.BACKGROUND||path.join(__dirname,'../background.js'),'utf8');
for(const family of ['yandex','pinterest'])for(const when of ['stable','before','during'])await check('provider '+family+' '+when,async()=>{
 const engine={id:family==='yandex'?'yandex':'pinterest-lens',category:'reverse'},resultUrl=family==='yandex'?'https://yandex.ru/images/search?rpt=imageview':'https://www.pinterest.com/lens/';
 let clock=0,reads=0,waits=0,tab={id:7,url:resultUrl,status:when==='before'?'loading':'complete',...(when==='before'?{pendingUrl:resultUrl}:{})};
 const live=async()=>({...tab}),route=(_id,u)=>u===resultUrl;
 const session=U.make({taskId:'t',engineId:engine.id,tabId:7,entryUrl:resultUrl,baseline:[],identity:x=>x.url,validImage:x=>!!x?.url,resultRoute:route,isCurrent:async()=>true,readTab:live});session.observe({status:'input-set',evidence:{handoffAttempted:true}});
 const ctx={Date:{now:()=>clock},URL,chrome:{tabs:{get:live},scripting:{executeScript:async()=>[{result:{busy:false,blocked:false}}]}},requireCollectorTab:live,JingSouResultReadiness:{resultRoute:route},JingSouResultConfirmation:{validImage:x=>!!x.url,check:({images})=>({confirmed:images.length>0,count:images.length})},pinterestSiteErrorVisible:async()=>false,collectImagesFromTab:async()=>{reads++;if(when==='during'&&reads===1){tab.status='loading';tab.pendingUrl=resultUrl;}return [{url:'https://img.test/'+(waits?'fresh':'first')+'.jpg',engineId:engine.id}]},setTimeout:(fn,ms)=>{clock+=ms;waits++;tab.status='complete';delete tab.pendingUrl;fn();}};
 const start=background.indexOf('async function '+(family==='yandex'?'waitForYandexFirstResults':'waitForPinterestLensResults')+'('),end=family==='yandex'?background.indexOf('// R3.10:',start):background.indexOf('\n}',start)+2;
 A.ok(start>=0&&end>start);const helperStart=background.indexOf('function inspectPinterestPageState('),helperEnd=background.indexOf('\n}',helperStart)+2;A.ok(helperStart>=0&&helperEnd>helperStart,'Pinterest state helper is part of the production probe contract');vm.createContext(ctx);vm.runInContext(background.slice(helperStart,helperEnd)+'\n'+background.slice(start,end),ctx);
 const r=family==='yandex'?await ctx.waitForYandexFirstResults(7,engine,5000,{session}):await ctx.waitForPinterestLensResults(7,5000,engine,session);
 A.equal(r.parsed,1);A.equal(waits,when==='stable'?0:1);A.equal(reads,when==='during'?2:1);A.equal(session.snapshot().validUniqueImages,1);await session.assertPublish();
});
console.log('TOTAL',pass,'/',pass+fail);if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
