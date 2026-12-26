'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),I=require('../resource/identity.js'),C=require('../resource/catalog.js'),{webcrypto}=require('node:crypto');
function snapshotIdentityCases(C,I){
 const taskId='bookmark-query-regression-0001',siteId='site-a',targetRunId=I.bookmarkTargetRunId(taskId,siteId),site='https://a.example.com';
 const base={query:'tree',requested:1,createdAt:'2026-12-04T00:00:00.000Z',errors:[],searchTaskId:taskId,plan:[{id:siteId,url:site+'/search',ruleKey:'{}',targetRunId}],batches:[{siteId,site:'A',searchTaskId:taskId,targetRunId,items:[{title:'tree',url:site+'/item'}]}]};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const cases=[
 ['valid bound',x=>x,true],
 ['short task',x=>{x.searchTaskId=x.batches[0].searchTaskId='short';x.plan[0].targetRunId=x.batches[0].targetRunId=JSON.stringify(['short','bookmark-target',siteId]);}],
 ['forbidden task character',x=>{x.searchTaskId=x.batches[0].searchTaskId='bookmark-query-regression/0001';}],
 ['overlong task',x=>{x.searchTaskId=x.batches[0].searchTaskId='a'.repeat(91);}],
 ['batch whitespace identity',x=>{x.batches[0].siteId=' site-a';}],
 ['batch control identity',x=>{x.batches[0].siteId='site-a\n';}],
 ['plan whitespace identity',x=>{x.plan[0].id=' site-a';}],
 ['plan null forged identity',x=>{x.plan[0].id=' site-a';x.plan[0].targetRunId=null;}],
 ['legacy unbound',x=>{delete x.searchTaskId;delete x.plan;delete x.batches[0].searchTaskId;delete x.batches[0].targetRunId;},true]
 ];
 return cases.map(([name,change,want=false])=>{try{const x=clone(base);change(x);const result=C.restore(x);return {name,pass:want?!!result:result===null};}catch(e){return {name,pass:false,error:String(e.message||e)}}});
}
async function exercise(bg,hub,I,C,A,URL,cryptoProvider){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error("source anchor "+a);return s.slice(i,j)};
 const source=cut(bg,'async function saveSearchHistory(','async function updateBookmarkSearchHistory(');
 const contextSource=cut(hub,'async function bookmarkContextForCollection(','async function collectionPlan(');
 const rows=snapshotIdentityCases(C,I);const test=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const task='bookmark-query-regression-0001',id='site-a',runId=I.bookmarkTargetRunId(task,id),site='https://a.example.com';
 const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 function fixture(enabled=true){
  const data={historyEnabled:enabled,searchHistory:[]};let writes=0;
  const chrome={storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(data[k])])),set:async v=>{writes++;Object.assign(data,clone(v));}}}};
  const save=new Function('chrome','JingSouIdentity','normalizeBookmarkHistoryTargets','createHistoryThumbnail','let searchHistoryQueue=Promise.resolve();\n'+source+'\nreturn saveSearchHistory;')(chrome,I,()=>[{bookmarkId:id,targetRunId:runId,searchMode:'native',status:'completed',host:'a.example.com',collectionStatus:'collected',collectedCount:1}],async()=> 'thumb');
  const restore=new Function('chrome','JingSouIdentity','let activeBookmarkSearch=null;\n'+contextSource+'\nreturn bookmarkContextForCollection;')(chrome,I);
  async function snapshot(query){
   const collection={query,requested:1,createdAt:'2026-12-04T00:00:00.000Z',errors:[],searchTaskId:task,plan:[{id,url:site+'/search?q='+encodeURIComponent(query),ruleKey:'{}',targetRunId:runId}],batches:[{siteId:id,site:id,searchTaskId:task,targetRunId:runId,items:[{title:'oak',url:site+'/item',cover:site+'/cover.png',type:'image',identifier:''}]}]};
   return C.bookmarkGallerySnapshot(collection,data.searchHistory,{externalDownloadUrl:x=>new URL(x)},cryptoProvider);
  }
  return {data,save,restore,snapshot,writes:()=>writes};
 }
 for(const [label,q] of [['short','oak'],['240 characters','庭'.repeat(240)],['241 characters','庭'.repeat(241)],['512 characters','建筑'.repeat(256)],['emoji boundary','a'.repeat(239)+'🌳'+ 'b'.repeat(20)]])await test('bookmark exact '+label,async()=>{const f=fixture();A.equal(await f.save(task,[],q,'keyword',{bookmarkSearch:true,bookmarkTargets:[]}),true);A.equal(f.data.searchHistory[0].value,q);f.data.searchHistory[0].status='completed';const r=await f.restore(q,[id],task);A.equal(r?.searchTaskId,task);A.equal(r?.targetRunById.get(id),runId);f.data.searchHistory[0].status='completed';const g=await f.snapshot(q);A.equal(g.searchValue,q);A.equal(g.images.length,1)});
 await test('long ordinary keyword keeps existing cap',async()=>{const f=fixture();await f.save(task,[],'a'.repeat(512),'keyword');A.equal(f.data.searchHistory[0].value.length,240)});
 await test('ordinary image data stays redacted',async()=>{const f=fixture();await f.save(task,[],'data:image/png;base64,AA==','reverse');A.equal(f.data.searchHistory[0].value,'本地图片')});
 await test('bookmark data prefix still redacted',async()=>{const f=fixture();await f.save(task,[],'data:image/png;base64,AA==','keyword',{bookmarkSearch:true});A.equal(f.data.searchHistory[0].value,'本地图片')});
 await test('history disabled causes no write',async()=>{const f=fixture(false);A.equal(await f.save(task,[],'a'.repeat(512),'keyword',{bookmarkSearch:true}),false);A.equal(f.writes(),0)});
 await test('duplicate task remains rejected',async()=>{const f=fixture();await f.save(task,[],'tree','keyword',{bookmarkSearch:true});A.equal(await f.save(task,[],'oak','keyword',{bookmarkSearch:true}),false);A.equal(f.writes(),1)});
 await test('different query cannot recover old task',async()=>{const f=fixture();await f.save(task,[],'a'.repeat(241),'keyword',{bookmarkSearch:true});A.equal(await f.restore('a'.repeat(240),[id],task),null)});
 await test('unselected site cannot recover old task',async()=>{const f=fixture();await f.save(task,[],'tree','keyword',{bookmarkSearch:true});f.data.searchHistory[0].status='completed';A.equal(await f.restore('tree',['site-b'],task),null)});
 for(const mode of ['duplicate-task','alias-collision','wrong-task-id','duplicate-target','forged-target','fallback-mode','pending-history','duplicate-selection','no-identity-keyword','valid-explicit','valid-context']){
  await test('exact durable collection identity '+mode,async()=>{
   const f=fixture();await f.save(task,[],'tree','keyword',{bookmarkSearch:true});const r=f.data.searchHistory[0];r.status='completed';
   if(mode==='duplicate-task')f.data.searchHistory.push(clone(r));
   if(mode==='alias-collision')f.data.searchHistory.push({id:task,taskId:'foreign'});
   if(mode==='wrong-task-id')r.taskId='foreign';
   if(mode==='duplicate-target')r.bookmarkTargets.push(clone(r.bookmarkTargets[0]));
   if(mode==='forged-target')r.bookmarkTargets[0].targetRunId='forged';
   if(mode==='fallback-mode')r.bookmarkTargets[0].searchMode='google-site';
   if(mode==='pending-history')r.status='pending';
   if(mode==='valid-context')f.data.resourceBookmarkSearchContext={query:'tree',searchTaskId:task,targets:[{id,targetRunId:runId}]};
   const result=await f.restore('tree',mode==='duplicate-selection'?[id,id]:[id],['valid-context','no-identity-keyword'].includes(mode)?null:task);
   if(mode.startsWith('valid-')){A.equal(result?.searchTaskId,task);A.equal(result?.targetRunById.get(id),runId);}
   else A.equal(result,null);
  });
 }
 async function reject(fn){let failed=false;try{await fn()}catch(e){failed=/BOOKMARK_GALLERY_HISTORY_UNCONFIRMED/.test(e.message)}A.equal(failed,true)}
 await test('old truncated history cannot authorize a longer gallery query',async()=>{const f=fixture();const q='a'.repeat(241);await f.save(task,[],q,'keyword',{bookmarkSearch:true});f.data.searchHistory[0].status='completed';f.data.searchHistory[0].value=q.slice(0,240);await reject(()=>f.snapshot(q))});
 await test('same 240-character prefix cannot authorize another gallery query',async()=>{const f=fixture();const q='a'.repeat(240)+'A';await f.save(task,[],q,'keyword',{bookmarkSearch:true});f.data.searchHistory[0].status='completed';await reject(()=>f.snapshot('a'.repeat(240)+'B'))});
 await test('exact full long query is accepted by gallery contract',async()=>{const f=fixture();const q='a'.repeat(512);await f.save(task,[],q,'keyword',{bookmarkSearch:true});f.data.searchHistory[0].status='completed';f.data.searchHistory[0].value=q;A.equal((await f.snapshot(q)).searchValue,q)});
 return rows;
}
exercise(fs.readFileSync(process.env.BACKGROUND_SOURCE||'background.js','utf8'),fs.readFileSync('resource/hub.js','utf8'),I,C,A,URL,webcrypto).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
