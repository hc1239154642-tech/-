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
  get:async key=>{reads++;if(key==='searchHistory'&&options.badReadback&&writes>0)return {searchHistory:[{corrupt:true}]};return {[key]:store[key]};},
  set:async value=>{writes++;Object.assign(store,value);}
 }}};
 const context={chrome,JingSouIdentity:Identity,searchHistoryQueue:Promise.resolve(),createHistoryThumbnail:async()=>''};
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
 console.log('M153 bookmark history admission: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
