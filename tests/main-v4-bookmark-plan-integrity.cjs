'use strict';
const A=require('node:assert/strict');
const D=require(process.argv[2]||'../resource/bookmark-dispatch.js');
const rows=[{id:'a',title:'A',url:'https://a.example.com/search?q=tree',status:'ready',searchMode:'native'},{id:'b',title:'B',url:'https://www.google.com/search?q=site%3Ab.example.com+tree',status:'fallback',searchMode:'google-site'}];
const p=D.build(rows,'tree','selected-a-b','main-v4-bookmark-task-0001',1000);
const receipt=(t,plan)=>({searchTaskId:plan.searchTaskId,targetRunId:t.targetRunId,searchMode:t.searchMode,...(t.searchMode==='native'?{dispatchStatus:'verified',sample:{id:11,documentId:'doc-a',url:t.url,searchTaskId:plan.searchTaskId,targetRunId:t.targetRunId,items:[{url:'https://a.example.com/one'},{url:'https://a.example.com/two'}]}}:{dispatchStatus:'opened',tabId:12})});
let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
async function rejectPlan(plan){let calls=0;let err;try{await D.dispatch(plan,{admit:async(t,go)=>{calls++;return go()},execute:async(t,plan)=>receipt(t,plan)})}catch(e){err=e}A.equal(calls,0,'no side effects');A.match(String(err),/计划身份/);A.equal(D.validPlan(plan),false)}
(async()=>{
 await test('valid mixed native and fallback',async()=>{const out=await D.dispatch(p,{admit:async(t,go)=>go(),execute:async(t,plan)=>receipt(t,plan)});A.deepEqual([out.completed,out.opened,out.failed],[1,1,0]);A.equal(D.matches(p,rows,'tree','selected-a-b'),true)});
 for(const v of [null,undefined,'',1,false,{},'http://localhost/','javascript:alert(1)'])await test('invalid target URL '+String(v),()=>rejectPlan({...p,targets:[{...p.targets[0],url:v},p.targets[1]]}));
 await test('sparse plan rejected before first admission',()=>rejectPlan({...p,targets:[p.targets[0],,]}));
 await test('sparse first row rejected at build',()=>A.throws(()=>D.build([,rows[1]],'tree','selected-a-b','main-v4-bookmark-task-0001',1000),/身份/));
 await test('sparse selection cannot match',()=>A.equal(D.matches(p,[,rows[1]],'tree','selected-a-b'),false));
 await test('invalid timestamp cannot match',()=>A.equal(D.matches({...p,createdAt:0},rows,'tree','selected-a-b'),false));
 await test('invalid title cannot match',()=>A.equal(D.matches({...p,targets:[{...p.targets[0],title:''},p.targets[1]]},rows,'tree','selected-a-b'),false));
 await test('coercible URL object rejected',()=>A.equal(D.safeTargetUrl({toString:()=>rows[0].url}),null));
 for(const items of [[{url:'https://a.example.com/one'},,],[{url:'https://a.example.com/one'},{url:'https://a.example.com/two'},,]])await test('sparse sample '+items.length,async()=>{const out=await D.dispatch(p,{admit:async(t,go)=>go(),execute:async(t,plan)=>{const r=receipt(t,plan);return t.searchMode==='native'?{...r,sample:{...r.sample,items}}:r}});A.deepEqual([out.completed,out.opened,out.failed],[0,1,1])});
 await test('duplicate result remains rejected',async()=>{const out=await D.dispatch(p,{admit:async(t,go)=>go(),execute:async(t,plan)=>{const r=receipt(t,plan);return t.searchMode==='native'?{...r,sample:{...r.sample,items:[r.sample.items[0],r.sample.items[0]]}}:r}});A.deepEqual([out.completed,out.opened,out.failed],[0,1,1])});
 await test('changed keyword remains rejected',()=>A.equal(D.matches(p,rows,'different','selected-a-b'),false));
 await test('single target failure remains isolated',async()=>{const out=await D.dispatch(p,{admit:async(t,go)=>go(),execute:async(t,plan)=>{if(t.id==='a')throw Error('failed');return receipt(t,plan)}});A.deepEqual([out.completed,out.opened,out.failed],[0,1,1])});
 for(const mode of ['queued','native-return','native-error','fallback-return','fallback-error'])await test('stale '+mode+' cannot publish or continue',async()=>{
  let live=true,executed=0,admitted=0;
  const plan=mode.startsWith('fallback')?D.build([rows[1],rows[0]],'tree','selected-a-b','main-v4-bookmark-task-0001',1000):p;
  const out=await D.dispatch(plan,{isCurrent:()=>live,admit:async(t,go)=>{admitted++;if(mode==='queued')live=false;return go()},execute:async(t,plan)=>{executed++;live=false;if(mode.endsWith('error'))throw Error('late failure');return receipt(t,plan)}});
  A.equal(admitted,1);A.equal(executed,mode==='queued'?0:1);A.equal(out.stopped,true);A.deepEqual([out.completed,out.opened,out.failed],[0,0,0]);A.equal(out.results.length,1);A.equal(out.results[0].status,'stale');A.equal(Object.hasOwn(out.results[0],'value'),false);
 });
 await test('freshness callback exception before admission stops safely',async()=>{let calls=0;const out=await D.dispatch(p,{isCurrent:()=>{throw Error('storage read failed')},admit:async()=>{calls++},execute:async(t,plan)=>receipt(t,plan)});A.equal(calls,0);A.equal(out.stopped,true);A.equal(out.results.length,1);A.equal(out.results[0].status,'stale');A.equal(Object.hasOwn(out.results[0],'value'),false)});
 await test('freshness callback exception after receipt cannot publish success',async()=>{let checks=0,executed=0;const out=await D.dispatch(p,{isCurrent:()=>{checks++;if(checks===3)throw Error('storage read failed');return true},admit:async(t,go)=>go(),execute:async(t,plan)=>{executed++;return receipt(t,plan)}});A.equal(executed,1);A.equal(out.stopped,true);A.equal(out.completed,0);A.equal(out.results[0].status,'stale');A.equal(Object.hasOwn(out.results[0],'value'),false)});
 await test('freshness callback exception during failed execution is stale not failed',async()=>{let checks=0;const out=await D.dispatch(p,{isCurrent:()=>{checks++;if(checks===3)throw Error('storage read failed');return true},admit:async(t,go)=>go(),execute:async()=>{throw Error('late executor failure')}});A.equal(out.stopped,true);A.equal(out.failed,0);A.equal(out.results[0].status,'stale')});
 const urlPrefix='https://example.com/';
 const limitUrl=n=>urlPrefix+'x'.repeat(n-urlPrefix.length);
 for(const n of [8191,8192])await test('historical target URL bound accepts '+n,()=>A.equal(D.safeTargetUrl(limitUrl(n)),limitUrl(n)));
 for(const [label,url] of [['raw over limit',limitUrl(8193)],['normalized over limit',urlPrefix+'界'.repeat(1000)]])await test('historical target URL bound rejects '+label,async()=>{
  A.equal(D.safeTargetUrl(url),null);
  A.throws(()=>D.build([{...rows[0],url}],'tree','selected-a','main-v4-bookmark-task-0001',1000),/不安全/);
  await rejectPlan({...p,targets:[{...p.targets[0],url},p.targets[1]]});
 });
 for(const [label,query] of [['NUL','tree\u0000oak'],['control','tree\u001boak'],['DEL','tree\u007foak'],['unpaired surrogate','tree\ud800']])await test('historical query guard '+label,async()=>{
  A.throws(()=>D.build(rows,query,'selected-a-b','main-v4-bookmark-task-0001',1000),/关键词无效/);
  await rejectPlan({...p,query});
 });
 for(const query of ['tree 🌳','tree\toak','tree\noak','tree\roak'])await test('valid historical query '+JSON.stringify(query),()=>A.equal(D.validPlan(D.build(rows,query,'selected-a-b','main-v4-bookmark-task-0001',1000)),true));
 // Reconcile old createRequest selection admission with the current shared
 // dispatch path. The display helper still projects visible/openable rows.
 const Scope=require('../resource/search-scope.js'),fs=require('node:fs');
 const unavailable={id:'c',title:'C',status:'unconfigured',url:null};
 await test('historical strict selection admits only explicit available IDs in plan order',()=>{
  A.deepEqual(Scope.dispatchRows([...rows,unavailable],new Set(['b','a'])),rows);
  A.deepEqual(Scope.dispatchRows([...rows,unavailable],new Set(['b'])),[rows[1]]);
  A.deepEqual(Scope.selectedRows([...rows,unavailable],new Set(['c','a'])),[rows[0]]);
 });
 for(const [label,plan,ids] of [
  ['unknown',rows,['a','missing']],['unconfigured',[...rows,unavailable],['a','c']],
  ['duplicate-plan',[...rows,rows[0]],['a']],['duplicate-unselected',[...rows,rows[1]],['a']],
  ['wrong-mode',[{...rows[0],searchMode:'google-site'},rows[1]],['a']],['sparse',[rows[0],,rows[1]],['a']],
  ['empty',rows,[]],['non-string',rows,['a',1]],['no-url',[{...rows[0],url:null}],['a']]
 ])await test('historic invalid selection '+label+' rejected before dispatch',()=>A.throws(()=>Scope.dispatchRows(plan,new Set(ids))));
 // Exercise actual ordinary-search entry to show invalid selection does not
 // reach the history or permission/network admission, even with a valid row.
 const hub=fs.readFileSync(require.resolve('../resource/hub.js'),'utf8'),start=hub.indexOf('async function openSearches('),end=hub.indexOf(' if(aggregate)beginAggregate(dispatch);',start);
 await test('actual Hub preflight refuses stale selection before task creation',async()=>{
  A.ok(start>=0&&end>start);let messages=[],uuid=0;
  const env={busy:false,loaded:true,$:()=>({value:'tree'}),status:m=>{messages.push(m);return m},ResourceSearchScope:Scope,ResourceBookmarkDispatch:D,searchPlan:rows,searchTargets:new Set(['a','missing']),searchPlanQuery:'tree',searchPlanSelection:'tree-selection',searchSelectionKey:()=> 'tree-selection',crypto:{randomUUID(){uuid++;return 'main-v4-bookmark-task-0001'}},confirm:()=>true};
  const preflight=new Function(...Object.keys(env),hub.slice(start,end)+'\nreturn dispatch;}\nreturn openSearches;')(...Object.values(env));
  await preflight(false,{confirmed:true});A.equal(uuid,0);A.match(messages[0],/已失效/);
  env.searchTargets.delete('missing');const good=await preflight(false,{confirmed:true});A.equal(uuid,1);A.deepEqual(good.targets.map(x=>x.id),['a']);
 });
 console.log(`TOTAL ${pass}/${pass+fail} PASS (${process.version})`);process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
