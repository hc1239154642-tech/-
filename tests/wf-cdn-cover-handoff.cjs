'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../resource/collector'),H=require('../gallery-hd-rules');require('../engines');
const N=globalThis.jingsouNormalizeUploadFlow,entry='https://example.test/search',cdn='https://cdn.example.test',other='https://other.example.test';
const raw={version:1,steps:[],submitSelector:'#go',resultRule:{card:'.card',title:'h2',link:'a',cover:'img',coverOrigins:[cdn]}};
const a={url:'https://example.test/a',title:'A',cover:cdn+'/a.jpg'},b={url:'https://example.test/b',title:'B',cover:cdn+'/b.jpg'};
const receipt={documentId:'doc',status:'new-results-observed',added:2,stableUrls:[a.url,b.url],stableCovers:[[a.url,a.cover],[b.url,b.cover]]};
let pass=0,fail=0;async function t(label,f){try{await f();console.log('PASS',label);pass++}catch(e){console.error('FAIL',label,e.message);fail++}}
function harness({rows=[a,b],second=rows,revokeAt=0,allowed=true,doc='doc',current=true}={}){
 const src=fs.readFileSync(process.env.BACKGROUND_SOURCE||require.resolve('../background'),'utf8');let reads=0;const checks=[];
 const c={URL,chrome:{permissions:{contains:async({origins})=>{checks.push(origins);return allowed&&(!revokeAt||reads<revokeAt)&&origins.includes(cdn+'/*')&&origins.includes('https://example.test/*')}}},ResourceCollector:{extract:require("../resource/collector").extract,executeBound:async(ch,tab,url,fn,args,o)=>{A.equal(await o.beforeAction(),true);reads++;return {documentId:doc,result:reads===1?rows:second}}}};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('async function collectLearnedUploadCards('),src.indexOf('async function openCustomReverseSearches')),c);
 return {run:(r=receipt)=>c.collectLearnedUploadCards(1,{name:'Test',uploadFlow:raw},entry,r,async()=>current),checks};
}
function execute(fault=''){
 let handed=0,reads=0,clock=0,perms=0;
 const chrome={tabs:{get:async()=>({id:7,url:entry,status:'complete'})},permissions:{contains:async({origins})=>{perms++;return origins.includes(cdn+'/*')||(!origins.includes(cdn+'/*')&&origins.length===1&&handed===0&&false)}},scripting:{executeScript:async({target,func,args})=>{let result;
 if(func.name==='extract'){reads++;result=handed?[a,{...b,cover:fault==='drift'?cdn+'/b'+reads+'.jpg':b.cover},...(fault==='ambiguous'?[{...b,cover:cdn+'/c.jpg'}]:[])]:[];}
 else if(func.name==='customUploadInput'){handed++;result='';}else result=entry;
 return [{frameId:0,documentId:'doc',result}]}}};
 // executeUploadBound also checks the entry independently; leave that narrow permission intact.
 chrome.permissions.contains=async({origins})=>{perms++;return origins.includes('https://example.test/*')&&(origins.length===1||fault!=='denied'&&origins.includes(cdn+'/*'))};
 return {run:()=>C.executeUploadFlow(chrome,7,entry,'#file','data:image/png;base64,AA==',raw,{clock:()=>clock,sleep:async ms=>clock+=ms,timeoutMs:1000}),handed:()=>handed};
}
(async()=>{
 await t('valid CDN declaration',()=>A.deepEqual(N(raw),raw));
 await t('canonical order',()=>A.deepEqual(N({...raw,resultRule:{...raw.resultRule,coverOrigins:[other,cdn]}}).resultRule.coverOrigins,[cdn,other]));
 for(const origins of [null,[],[cdn,cdn],[cdn,other,'https://a.example.test','https://b.example.test','https://c.example.test'],[cdn+'/'],[cdn+'/path'],[cdn+':443'],[cdn+':8443'],['http://cdn.example.test'],['https://u:p@cdn.example.test'],['https://*.example.test'],['https://127.0.0.1'],['https://[::1]'],['https://nas.local'],['https://host.internal'],['https://localhost'],['https://cdn.example.test?x=1'],['https://CDN.example.test'],[3]])await t('reject origins '+JSON.stringify(origins),()=>A.throws(()=>N({...raw,resultRule:{...raw.resultRule,coverOrigins:origins}})));
 await t('no cover selector cannot declare CDN',()=>A.throws(()=>N({...raw,resultRule:{...raw.resultRule,cover:''}})));
 await t('complete flow binds stable URL and cover pairs',async()=>{const f=execute();A.deepEqual(await f.run(),receipt);A.equal(f.handed(),1)});
 for(const fault of ['drift','ambiguous','denied'])await t('flow '+fault,async()=>{const f=execute(fault);await A.rejects(f.run());A.equal(f.handed(),fault==='denied'?0:1)});
 await t('gallery exact authorized pairs remain unverified previews',async()=>{const f=harness();const rows=await f.run();A.equal(rows.length,2);A.ok(rows.every(x=>!x.originalVerified&&x.width===0));A.ok(f.checks.every(x=>x.includes(cdn+'/*')))});
 for(const opt of [{allowed:false},{revokeAt:2},{doc:'other-doc'},{current:false}])await t('gallery fault '+JSON.stringify(opt),async()=>A.rejects(harness(opt).run()));
 for(const bad of [undefined,[],[[a.url,a.cover],[a.url,b.cover]],[[a.url,a.cover],[b.url,other+'/b.jpg']],[[a.url,a.cover],[b.url,cdn+'/b.jpg?sig=abc']],[[a.url,a.cover],[b.url,cdn+'/b.jpg?']],[[a.url,a.cover],[b.url,cdn+'/b.jpg#']],[[a.url,a.cover],[b.url,'https://u:p@cdn.example.test/b.jpg']],[[a.url,a.cover],[b.url,cdn+'/b.html']]])await t('bad pair '+JSON.stringify(bad),async()=>A.rejects(harness().run({...receipt,stableCovers:bad})));
 await t('stable replacement after receipt excluded',async()=>{const rows=[a,{...b,cover:cdn+'/replacement.jpg'}];A.equal((await harness({rows}).run()).length,1)});
 await t('second read drift excluded',async()=>A.equal((await harness({second:[a,{...b,cover:cdn+'/replacement.jpg'}]}).run()).length,1));
 const base='https://images.unsplash.com/photo-1461988320302-91bde64fc8e4?';
 for(const w of [1,200,400,999,1080,1999,2000,2399])for(const tail of ['', '&fm=jpg&fit=max&q=80','&auto=format&ixlib=rb-4.0.3'])await t('Unsplash '+w+tail,()=>{const u=base+'ixid=2yJhcHBfaWQiOjEyMDd9&w='+w+tail;A.deepEqual(H.candidates(u),[{url:u.replace('&w='+w,'&w=2400'),rule:'unsplash-public-width-2400',status:'candidate'}])});
 for(const q of ['w=400','ixid=abc&w=0','ixid=abc&w=2400','ixid=abc&w=2401','ixid=abc&w=0400','ixid=abc&w=400&w=800','ixid=abc&w=400&fit=crop','ixid=abc&w=400&h=200','ixid=abc&w=400&token=x','ixid=abc&w=400&sig=x','ixid=abc&w=400&dpr=2','ixid=abc&w=400&q=0','ixid=abc&w=400&fm=svg','ixid=abc&w=400&auto=compress','ixid=abc&w=400#x','ixid=a%2Fb&w=400'])await t('Unsplash reject '+q,()=>A.deepEqual(H.candidates(base+q),[]));
 await t('Unsplash exact host',()=>A.deepEqual(H.candidates(base.replace('images.unsplash.com','images.unsplash.com.evil.test')+'ixid=abc&w=400'),[]));
 await t('Unsplash candidate index',()=>A.ok(H.candidateIndex([]).forImage({url:base+'ixid=abc&w=400'}).some(x=>x.url===base+'ixid=abc&w=2400'&&x.status==='candidate')));
 console.log('TOTAL',pass,'/',pass+fail);if(fail)process.exitCode=1;
})();
