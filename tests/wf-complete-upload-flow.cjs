'use strict';
const A=require('node:assert/strict'),C=require('../resource/collector');require('../engines');
const N=globalThis.jingsouNormalizeUploadFlow,url='https://example.test/search',raw={version:1,steps:[{kind:'open',selector:'#camera',expect:'#panel'},{kind:'select',selector:'#mode',index:1},{kind:'check',selector:'#exact',checked:true},{kind:'text',selector:'#q',value:'park'}],submitSelector:'#go',resultRule:{card:'.card',title:'h2',link:'a',cover:''}};
let n=0;const t=async(label,f)=>{await f();console.log('PASS',++n,label)};
function fixture(fault='',plan=raw){
 let phase=0,doc='doc1',reads=0,clock=0,allowed=true,actions=[],handoffs=0,after=0;const old=[{url:url+'/old'}];
 const chrome={tabs:{get:async()=>({id:7,url,status:'complete'})},permissions:{contains:async()=>allowed},scripting:{executeScript:async({target,func,args=[]})=>{
  if(target.documentIds&&target.documentIds[0]!==doc)throw Error('stale doc');let result;
  if(func.name==='uploadFlowStep'){actions.push(args[1].kind);phase++;if(fault==='step'&&phase===2)result=false;else result=true;if(fault==='permission'&&phase===2)allowed=false;if(fault==='doc'&&phase===2)doc='doc2';}
  else if(func.name==='customUploadInput'){A.deepEqual(args[5],plan.steps);handoffs++;if(fault==='handoff')result='PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件';else result='';}
  else if(func.name==='extract'){reads++;if(!handoffs)result=[...old,...(phase?[{url:url+'/filter'}]:[])];else{after++;result=[...old,{url:url+'/filter'},...(fault==='noresult'?[]:fault==='unstable'?[{url:url+'/a'+after},{url:url+'/b'+after}]:[{url:url+'/a'},{url:url+'/b'}])];if(plan.resultRule.cover){result=result.map(x=>({...x,cover:x.url+'.jpg'+(fault==='cover-drift'?'?w='+after:'')}));if(fault==='cover-missing')result=result.map(x=>({...x,cover:null}));if(fault==='cover-ambiguous')result.push({...result.at(-1),cover:url+'/other.jpg'});if(fault==='cover-invalid')result=result.map(x=>({...x,cover:'https://bad.test/a.jpg'}));}if(fault==='after-doc'&&after===2)doc='doc3';}}
  else result=url;
  if(func.name==='extract')result=result.map(x=>({title:x.url,...x}));
  return [{frameId:0,documentId:target.documentIds?.[0]||doc,result}];
 }}};
 return {chrome,run:()=>C.executeUploadFlow(chrome,7,url,'#file','data:image/png;base64,AA==',plan,{clock:()=>clock,sleep:async ms=>clock+=ms,timeoutMs:1000}),stats:()=>({actions,handoffs,reads,after})};
}
(async()=>{
 await t('normalized explicit plan round trip',()=>A.deepEqual(N(raw),raw));
 const malformed=[{...raw,version:2},{...raw,script:'x'},{...raw,steps:[{kind:'eval',selector:'#x'}]},{...raw,steps:[{kind:'open',selector:'#x',expect:'#x'}]},{...raw,steps:[raw.steps[0],raw.steps[0]]},{...raw,steps:[{kind:'select',selector:'#x',index:100}]},{...raw,steps:[{kind:'check',selector:'#x',checked:'true'}]},{...raw,steps:[{kind:'text',selector:'#x',value:'a'.repeat(121)}]},{...raw,steps:[],submitSelector:''},{...raw,resultRule:{...raw.resultRule,script:'x'}},{...raw,submitSelector:'#camera'}];
 for(let i=0;i<malformed.length;i++)await t('reject malformed '+i,()=>A.throws(()=>N(malformed[i])));
 await t('complete chain exactly once and exclude prior filter results',async()=>{const f=fixture();A.deepEqual(await f.run(),{documentId:'doc1',status:'new-results-observed',added:2,stableUrls:[url+'/a',url+'/b']});A.deepEqual(f.stats(),{actions:['open','select','check','text'],handoffs:1,reads:4,after:2});});
 for(const fault of ['step','permission','doc','handoff','noresult','unstable','after-doc'])await t('fault '+fault+' no repeat',async()=>{const f=fixture(fault);await A.rejects(f.run(),e=>!e.code);A.ok(f.stats().handoffs<2);if(['step','permission','doc'].includes(fault))A.equal(f.stats().handoffs,0);});
 const withCover={...raw,resultRule:{...raw.resultRule,cover:'img'}};
 await t('same-origin cover paired at upload',async()=>{const f=fixture('',withCover);const r=await f.run();A.deepEqual(r.stableCovers,[[url+'/a',url+'/a.jpg'],[url+'/b',url+'/b.jpg']]);});
 for(const fault of ['cover-drift','cover-missing','cover-ambiguous','cover-invalid'])await t('reject unstable or invalid '+fault,async()=>{const f=fixture(fault,withCover);await A.rejects(f.run());A.equal(f.stats().handoffs,1)});
 // Shared persistent intent: clean verified transaction releases exactly its token; uncertain keeps it.
 const data={},storage={get:async k=>({[k]:structuredClone(data[k])}),set:async x=>Object.assign(data,structuredClone(x))},locks={request:async(k,fn)=>fn()};
 await t('verified release',async()=>{const f=fixture();await C.withLearnerUploadIntent(storage,locks,'https://example.test',f.run,{releaseVerified:true});A.equal(await C.readUploadIntent(storage,'https://example.test'),null)});
 await t('uncertain persists and rejects re-entry',async()=>{const f=fixture('noresult');await A.rejects(C.withLearnerUploadIntent(storage,locks,'https://example.test',f.run,{releaseVerified:true}));A.ok(await C.readUploadIntent(storage,'https://example.test'));await A.rejects(C.withLearnerUploadIntent(storage,locks,'https://example.test',f.run,{releaseVerified:true}),/未核对/);A.equal(f.stats().handoffs,1);});
 const fs=require('node:fs'),vm=require('node:vm'),G=require('../group-settings-transfer');
 const reg={},store={get:async k=>({[k]:structuredClone(reg[k])}),set:async x=>Object.assign(reg,structuredClone(x))};
 const realm=vm.createContext({URL,console});vm.runInContext(fs.readFileSync(require.resolve('../engines'),'utf8'),realm);
 const def={name:'Flow',url,selector:'#file',id:'custom-flow',verify:async()=>true,uploadFlow:raw};
 await t('registry rejects unverified rule then saves exact contract',async()=>{await A.rejects(realm.jingsouRegisterLearnedUpload(store,locks,{...def,verify:async()=>false}));A.equal(reg.customEngines,undefined);await realm.jingsouRegisterLearnedUpload(store,locks,def);A.deepEqual(JSON.parse(JSON.stringify(reg.customEngines[0].uploadFlow)),raw);});
 await t('dispatcher uses saved contract rather than caller override',()=>{const result=realm.jingsouResolveDispatchEngines([{id:def.id,uploadFlow:{version:99}}],[],reg.customEngines,[]);A.deepEqual(JSON.parse(JSON.stringify(result[0].uploadFlow)),raw);A.throws(()=>realm.jingsouResolveDispatchEngines([def.id],[],[{...reg.customEngines[0],uploadFlow:{version:99}}],[]));});
 await t('group import cannot replace or downgrade locally verified workflow',()=>{const legacy={...reg.customEngines[0]};delete legacy.uploadFlow;A.throws(()=>G.mergeSettings(reg,{includesReverse:true,customEngines:[legacy]}),/复杂上传/);A.throws(()=>G.mergeSettings(reg,{includesReverse:true,customEngines:[]},{replace:true}),/复杂上传/);});
 await t('production background upload entry runs registered workflow and releases verified intent',async()=>{const f=fixture();f.chrome.storage={local:store};Object.assign(realm,{chrome:f.chrome,navigator:{locks},waitForTabReady:async()=>{},ResourceCollector:C});const bg=fs.readFileSync(require.resolve('../background'),'utf8'),start=bg.indexOf('async function fillCustomReverseUpload('),end=bg.indexOf('\n}',start)+2;vm.runInContext(bg.slice(start,end),realm);let clock=0;const r=await realm.fillCustomReverseUpload(7,reg.customEngines[0],'data:image/png;base64,AA==',url,{clock:()=>clock,sleep:async ms=>clock+=ms,timeoutMs:1000});A.equal(r.status,'new-results-observed');A.equal(f.stats().handoffs,1);A.equal(await C.readUploadIntent(store,'https://example.test'),null);});
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
