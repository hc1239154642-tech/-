'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Identity=require('../resource/identity.js');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('function normalizeBookmarkHistoryTargets(');
const end=source.indexOf('\nasync function updateBookmarkSearchHistory',start);
A.ok(start>=0&&end>start,'bookmark history admission functions must exist');
const task='bookmark-search-task-153';
const site='bookmark-site-a';
const targetRunId=Identity.bookmarkTargetRunId(task,site);
function fixture(options={}){
 const store={historyEnabled:options.enabled!==false,searchHistory:options.initial||[]};
 let writes=0,reads=0;
 const chrome={storage:{local:{
  get:async key=>{reads++;if(key==='searchHistory'&&writes>0){if(options.badReadback)return {searchHistory:[{corrupt:true}]};if(options.readbackError)throw Error('storage read failed');if(options.reorderedKeys)return {searchHistory:JSON.parse(JSON.stringify(store.searchHistory,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).reverse()):v))};if(options.reorderedRows)return {searchHistory:[...store.searchHistory].reverse()};if(options.changedTarget)return {searchHistory:store.searchHistory.map(row=>({...row,bookmarkTargets:row.bookmarkTargets.map(x=>({...x,targetRunId:'wrong'}))}))};}return {[key]:store[key]};},
  set:async value=>{writes++;Object.assign(store,value);}
 }}};
 const context={chrome,URL,JingSouIdentity:Identity,searchHistoryQueue:Promise.resolve(),createHistoryThumbnail:async()=>''};
 vm.createContext(context);
 vm.runInContext(source.slice(start,end)+';globalThis.saveSearchHistory=saveSearchHistory;',context);
 return {store,save:context.saveSearchHistory,get writes(){return writes;},get reads(){return reads;}};
}
function targets(){return [{id:site,targetRunId,title:'Site A',url:'https://site-a.example/search',searchMode:'native'}];}
(async()=>{
 let f=fixture();
 A.equal(await f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),true);
 A.equal(f.store.searchHistory.length,1);
 A.equal(f.store.searchHistory[0].taskId,task);
 A.equal(f.store.searchHistory[0].bookmarkTargets[0].targetRunId,targetRunId);
 A.equal(f.reads>=3,true,'history preference, existing rows and post-write readback must all be read');
 console.log('PASS initial bookmark search history is acknowledged only after readback');
 f=fixture({badReadback:true});
 A.equal(await f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),false);
 A.equal(f.writes,1);
 console.log('PASS mismatched post-write readback is not acknowledged');
 f=fixture({enabled:false});
 A.equal(await f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),false);
 A.equal(f.writes,0);
 console.log('PASS disabled history performs no history write');
 f=fixture({initial:[{id:task,taskId:task}]});
 A.equal(await f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),false);
 A.equal(f.writes,0);
 console.log('PASS duplicate task identity is rejected without overwrite');
 f=fixture();
 const results=await Promise.all([
  f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),
  f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()})
 ]);
 A.equal(results.filter(Boolean).length,1);
 A.equal(f.store.searchHistory.length,1);
 console.log('PASS concurrent duplicate task starts serialize to one durable history row');
 f=fixture();
 await A.rejects(()=>f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:[{...targets()[0],targetRunId:'forged'}]}),/TARGET_RUN_ID_MISMATCH/);
 A.equal(f.writes,0);
 console.log('PASS forged target-run identity rejected before history write');
 // Exercise the actual message branch, not just the history storage helper.
 const hub=fs.readFileSync('resource/hub.js','utf8');
 const startHandler=source.indexOf("  if(message?.type==='bookmarkSearchHistoryStart'");
 const endHandler=source.indexOf('  if(message?.type==="removeSearchHistory")',startHandler);
 A.ok(startHandler>=0&&endHandler>startHandler);
 async function dispatchStart(enabled,recorded,rows=targets()){
  let writes=0;
  const chrome={runtime:{getURL:p=>'chrome-extension://test/'+p},storage:{local:{get:async()=>({historyEnabled:enabled})}}};
  const context={chrome,URL,JingSouIdentity:Identity,normalizeBookmarkHistoryTargets:undefined,
   saveSearchHistory:async()=>{writes++;return recorded;},message:{type:'bookmarkSearchHistoryStart',searchTaskId:task,query:'landscape',targets:rows},
   _sender:{url:chrome.runtime.getURL('resource/hub.html')}};
  const normalizer=source.slice(start,source.indexOf('async function saveSearchHistory',start));
  const response=await new Promise(resolve=>{context.sendResponse=resolve;vm.runInNewContext(normalizer+'\n(function(){'+source.slice(startHandler,endHandler)+'})()',context);});
  return {response,writes};
 }
 let result=await dispatchStart(false,true);
 A.equal(result.response.historyDisabled,true);A.equal(result.response.recorded,false);A.equal(result.writes,0);
 result=await dispatchStart(false,true,[{...targets()[0],targetRunId:'forged'}]);
 A.equal(result.response.ok,false);A.equal(result.writes,0);
 result=await dispatchStart(true,false);A.equal(result.response.recorded,false);A.equal(result.response.historyDisabled,undefined);A.equal(result.writes,1);
 result=await dispatchStart(true,true);A.equal(result.response.recorded,true);A.equal(result.writes,1);
 A.match(hub,/historyStarted\?context:\{searchTaskId:dispatch\.searchTaskId,targets:\[\],historyDisabled:true\}/);
 console.log('PASS disabled history explicitly permits search without a history or keyword handoff write; invalid targets still rejected');
 for(const rows of [Array(1),[targets()[0],,],[,targets()[0]],[{...targets()[0],url:'https://localhost./'}],[{...targets()[0],url:'https://printer.local./'}],[{...targets()[0],url:{toString:()=>targets()[0].url}}],[{...targets()[0],id:' bad'}]]){
  f=fixture();await A.rejects(()=>f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:rows}),/BOOKMARK_HISTORY_/);A.equal(f.writes,0);
 }
 f=fixture({initial:[{id:'other',taskId:'other',searchTaskId:task}]});A.equal(await f.save(task,[],'landscape','keyword',{bookmarkSearch:true,bookmarkTargets:targets()}),false);A.equal(f.writes,0);
 console.log('PASS sparse targets, noncanonical local URLs, coercible URL and alias conflicts rejected before history write');
 const admission={bookmarkSearch:true,bookmarkTargets:targets(),reportAdmissionFailure:true};
 f=fixture({reorderedKeys:true});A.equal(await f.save(task,[],'landscape','keyword',admission),true);A.equal(f.writes,1);
 f=fixture({initial:[{id:'old-task',taskId:'old-task'}],reorderedRows:true});await A.rejects(()=>f.save(task,[],'landscape','keyword',admission),/BOOKMARK_HISTORY_CREATE_NOT_CONFIRMED/);A.equal(f.writes,1);
 f=fixture({changedTarget:true});await A.rejects(()=>f.save(task,[],'landscape','keyword',admission),/BOOKMARK_HISTORY_CREATE_NOT_CONFIRMED/);A.equal(f.writes,1);
 f=fixture({readbackError:true});await A.rejects(()=>f.save(task,[],'landscape','keyword',admission),/BOOKMARK_HISTORY_READBACK_FAILED/);A.equal(f.writes,1);
 console.log('PASS semantic key order allowed; changed row/target and readback errors still block dispatch');
 console.log('M153 bookmark history admission: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});