'use strict';
const A=require('node:assert/strict'),R=require('../resource/adaptive');
const site='https://example.org',at=Date.now()-100,id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),node=(i,role,features,from,transition)=>({id:id(i),at:at+i,revisionHash:String(i).repeat(64),role,features:features.sort(),nodeCount:10,truncated:false,from,transition,sameUrlAsPrevious:false,transitionEvidenceVersion:1});
const template=site+'/search?q={query}',rule={card:'.card',title:'h2',link:'a',cover:''},pack={format:R.WORKFLOW_FORMAT,version:1,site,mode:'keyword',template,rule,previousRule:null,evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:[node(1,'home',['search'],null,'start'),node(2,'search',['results'],id(1),'search-submit-observed')]},terminal:id(2),notes:Object.fromEntries(R.WORKFLOW_STAGES.map(k=>[k,'']))},text=JSON.stringify(pack),plan=R.workflowTrialPlan(text,[{id:'0',url:site}],{'0':template},{},undefined,'PRIVATE-KEYWORD','other'),opts={text,plan,source:null,scroll:false};
const K=R.WORKFLOW_TRIAL_KEY;
function fixture(){let data={},held=false,writes=0;return {get data(){return data},get writes(){return writes},storage:{get:async k=>({[k]:structuredClone(data[k])}),set:async x=>{writes++;Object.assign(data,structuredClone(x));}},locks:{request:async(k,o,f)=>{A.equal(k,K);A.equal(o.ifAvailable,true);if(held)return f(null);held=true;try{return await f({name:k});}finally{held=false;}}}};}
const run=(f,over={},action=async step=>{await step('pages',2);await step('recheck',2);return 'ok'})=>R.withWorkflowTrialCheckpoint(f.storage,f.locks,{...opts,...over},action),read=f=>R.readWorkflowTrialCheckpoint(f.storage);let n=0;const t=async(label,fn)=>{await fn();console.log('PASS',++n,label)};
(async()=>{
 await t('durable intent precedes action; terminal receipt contains only bounded metadata',async()=>{const f=fixture();A.equal(await run(f,{},async step=>{A.equal((await read(f)).state,'running');await step('pages',2);await step('recheck',2);return 'ok'}),'ok');const row=await read(f);A.equal(row.state,'verified');A.equal(row.phase,'done');A.equal(row.completed,2);A.doesNotMatch(JSON.stringify(row),/PRIVATE-KEYWORD|\/search|\.card|documentId|tabId/);});
 await t('failure preserves progress and blocks fresh replay',async()=>{const f=fixture();await A.rejects(run(f,{},async step=>{await step('pages',1);throw Error('secret failure')}));const row=await read(f);A.equal(row.state,'failed');A.equal(row.completed,1);A.doesNotMatch(JSON.stringify(row),/secret failure/);let called=false;await A.rejects(run(f,{},async()=>{called=true}),/待核对|未确认/);A.equal(called,false);A.deepEqual(await read(f),row);});
 await t('crash-like running record is not automatically resumed; exact recovery is explicit',async()=>{const f=fixture();await run(f);f.data[K].state='running';f.data[K].phase='recheck';await A.rejects(run(f),/未确认/);await run(f,{recover:true});A.equal((await read(f)).recovered,true);});
 await t('different keyword, revision, scroll or pack cannot recover a pending record',async()=>{const f=fixture();await A.rejects(run(f,{},async()=>{throw Error('interrupted')}));const old=await read(f);for(const change of [{plan:{...plan,pages:[site+'/search?q=different',plan.pages[1]]}},{source:{rev:1,sha256:'a'.repeat(64)}},{scroll:true},{text:JSON.stringify({...pack,notes:{...pack.notes,entry:'edited'}})}])await A.rejects(run(f,{...change,recover:true}),/恢复需要/);A.deepEqual(await read(f),old);});
 await t('concurrent owner and acknowledgement blocked while trial lock held',async()=>{const f=fixture();await run(f,{},async step=>{const row=await read(f);await A.rejects(run(f),/正在执行/);await A.rejects(R.acknowledgeWorkflowTrial(f.storage,f.locks,row),/执行锁/);await step('pages',2);await step('recheck',2);});});
 await t('explicit acknowledgement is compare-and-swap; allows fresh trial without success claim',async()=>{const f=fixture();await A.rejects(run(f,{},async()=>{throw Error('failed')}));const row=await read(f);await A.rejects(R.acknowledgeWorkflowTrial(f.storage,f.locks,{...row,at:row.at-1}),/已变化/);A.equal((await R.acknowledgeWorkflowTrial(f.storage,f.locks,row)).state,'acknowledged');await run(f);A.equal((await read(f)).state,'verified');});
 await t('initial storage write/readback failure prevents any action',async()=>{const f=fixture();f.storage.set=async()=>{};let called=false;await A.rejects(run(f,{},async()=>{called=true}),/写入未确认/);A.equal(called,false);});
 await t('mid-execution readback failure stops and retains last confirmed checkpoint',async()=>{const f=fixture();const set=f.storage.set;let count=0;f.storage.set=async x=>{if(++count===1)await set(x)};let later=false;await A.rejects(run(f,{},async step=>{await step('pages',1);later=true;}),/写入未确认/);A.equal(later,false);A.equal((await read(f)).state,'running');A.equal((await read(f)).completed,0);});
 await t('foreign writer mutation is not overwritten',async()=>{const f=fixture();await A.rejects(run(f,{},async step=>{f.data[K].at--;await step('pages',1);}),/已变化/);A.equal((await read(f)).completed,0);});
 await t('corrupt checkpoint fails closed; no overwrite or action',async()=>{const f=fixture();f.data[K]={version:2};await A.rejects(run(f));A.equal(f.writes,0);A.deepEqual(f.data[K],{version:2});});
 await t('partial action cannot certify; scroll requires explicit scroll phase',async()=>{const f=fixture();await A.rejects(run(f,{},async step=>step('pages',1)),/未完成/);await R.acknowledgeWorkflowTrial(f.storage,f.locks,await read(f));await A.rejects(run(f,{scroll:true}),/未完成/);});
 await t('scroll recovery records GET only; no scroll step allowed',async()=>{const f=fixture();await A.rejects(run(f,{scroll:true},async step=>{await step('pages',2);await step('recheck',2);await step('scroll',2);throw Error('interrupted')}));await run(f,{scroll:true,recover:true});const row=await read(f);A.equal(row.recovered,true);A.equal(row.scroll,true);A.equal(row.state,'verified');});
 await t('formal checkpoints isolate two sites and the trial lane',async()=>{
  const f=fixture(),locks={request:async(key,options,callback)=>callback({name:key})};
  const refs=[{feature:'search',selector:'body > input:nth-of-type(1)'},{feature:'results',selector:'body > main:nth-of-type(1)'}];
  const snap=i=>({node:id(i+1),at:at+i+1,refs:[refs[i]],receipt:{modal:false,busy:false,alert:false,controls:[{feature:refs[i].feature,state:'structural-match'}]}});
  const settings=domain=>{
   const v4={...pack,version:4,site:domain,template:domain+'/search?q={query}',evidence:{...pack.evidence,origin:domain},bindings:refs.map((ref,i)=>({node:id(i+1),...ref})),observations:[{before:snap(0),after:snap(1),verdict:'expected'}],formReplay:{entryUrl:domain+'/',node:id(1)}};
   return {text:JSON.stringify(v4),plan:{row:{site:domain},pages:[domain+'/search?q=wood']},source:{rev:1,sha256:'a'.repeat(64)},scroll:false,formalGet:true,isolateFormal:true};
  };
  const launch=(cfg,action)=>R.withWorkflowTrialCheckpoint(f.storage,locks,cfg,action);
  const first=settings(site),other=settings('https://other.example'),binding={tabId:7,documentId:'original'};
  await A.rejects(launch(first,async step=>{await step('pages',0,binding);throw Error('interrupted');}),/interrupted/);
  const firstKey=R.formalWorkflowCheckpointKey(site),prior=await R.readWorkflowTrialCheckpoint(f.storage,firstKey);
  await launch(other,async step=>{await step('pages',0,{tabId:8,documentId:'other'});await step('pages',1);await step('recheck',1);});
  await run(f);
  A.deepEqual(await R.readWorkflowTrialCheckpoint(f.storage,firstKey),prior);
  await launch({...first,recover:true},async(step,original)=>{A.deepEqual(original,binding);await step('pages',1);await step('recheck',1);});
  A.equal((await R.readWorkflowTrialCheckpoint(f.storage,firstKey)).recovered,true);
  A.equal((await read(f)).total,2);
 });
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
