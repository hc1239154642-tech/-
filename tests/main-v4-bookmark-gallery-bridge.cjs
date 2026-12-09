'use strict';
const A=require('node:assert/strict'),C=require('../resource/catalog.js'),I=require('../resource/identity.js'),Q=require('../gallery-quality.js');
const task='bookmark-task-1234567890123456',target=I.bookmarkTargetRunId(task,'a'),key='resourceHubAlphaV1',named='galleryTask:'+task;
const item={title:'A',url:'https://example.com/a',cover:'https://example.com/cover.png',type:'image',identifier:''};
const original={query:'tree',requested:1,createdAt:'2026-12-04T00:00:00.000Z',errors:[],searchTaskId:task,plan:[{id:'a',url:'https://example.com/search?q=tree',ruleKey:'{}',targetRunId:target}],batches:[{siteId:'a',site:'Example',searchTaskId:task,targetRunId:target,items:[item]}]};
const history={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,value:'tree',status:'completed',bookmarkTargets:[{bookmarkId:'a',targetRunId:target,host:'example.com',searchMode:'native',status:'completed',collectionStatus:'collected',collectedCount:1}]};
function fixture(change=()=>{}){
 const c=structuredClone(original),h=structuredClone(history),data={[key]:{collection:c},searchHistory:[h],extractedImages:{taskId:'other',images:[{url:'old'}]}};change(data,c,h);let writes=0,held=[];
 const locks={request:async(k,fn)=>{A.ok(!held.includes(k));held.push(k);try{return await fn();}finally{held.pop();}}};
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])])),set:async values=>{A.equal(held.length,2);writes++;Object.assign(data,structuredClone(values));}};
 const run=(expected=c)=>C.publishBookmarkGallery({storage,locks,quality:Q,expected});return {data,c,h,storage,run,writes:()=>writes};
}
async function reject(label,change,expected){const f=fixture(change),before=structuredClone(f.data);await A.rejects(()=>f.run(expected));A.deepEqual(f.data,before);A.equal(f.writes(),0);console.log('PASS',label);}
(async()=>{
 const f=fixture(),ack=await f.run(),s=f.data[named],image=s.images[0];A.equal(ack.count,1);A.equal(ack.taskId,task);A.equal(s.taskId,task);A.equal(image.bookmarkTargetRunId,target);A.equal(image.galleryId,task);A.equal(image.sourcePage,item.url);A.equal(image.url,item.cover);A.equal(image.originalVerified,false);A.equal(image.originalBytesVerified,false);A.equal(Object.hasOwn(image,'assetId'),false);A.equal(f.data.extractedImages.taskId,'other');A.equal(f.writes(),1);console.log('PASS first named gallery preserves task, source and unverified preview');
 f.data[named].images[0].originalVerified=true;const again=await f.run();A.equal(again.reused,true);A.equal(f.writes(),1);A.equal(f.data[named].images[0].originalVerified,true);console.log('PASS reopen does not overwrite saved evidence');
 const retry=fixture();await retry.run();const verified=retry.data[named].images[0];verified.originalVerified=true;verified.originalBytesVerified=true;verified.assetId='asset:sha256:'+'a'.repeat(64);verified.originalSha256='a'.repeat(64);retry.c.batches[0].items.push({title:'B',url:'https://example.com/b',cover:'https://example.com/cover-b.png',type:'image',identifier:'b'});retry.h.bookmarkTargets[0].collectedCount=2;const appended=await retry.run();A.equal(appended.count,2);A.equal(retry.data[named].images.length,2);A.equal(retry.data[named].images[0].originalVerified,true);A.equal(retry.data[named].images[0].originalBytesVerified,true);A.equal(retry.data[named].images[1].originalBytesVerified,false);A.equal(retry.writes(),2);const stable=retry.data[named].images[0].resultId;const repeated=await retry.run();A.equal(repeated.reused,true);A.equal(retry.data[named].images[0].resultId,stable);A.equal(retry.writes(),2);console.log('PASS same-engine retry appends new result cards and preserves prior verification evidence');
 const replaced=fixture();await replaced.run();const beforeGallery=structuredClone(replaced.data[named]),beforeWrites=replaced.writes();replaced.c.batches[0].items[0].cover='https://example.com/replaced-cover.png';await A.rejects(()=>replaced.run(),/BOOKMARK_GALLERY_EXISTING_CONFLICT/);A.deepEqual(replaced.data[named],beforeGallery);A.equal(replaced.writes(),beforeWrites);console.log('PASS same-engine retry rejects replacing an already published result');
 await reject('pending history',d=>d[key+'BookmarkCollectionReceiptPending']={});
 await reject('missing history',d=>d.searchHistory=[]);
 await reject('duplicate history',d=>d.searchHistory.push(structuredClone(history)));
 await reject('fallback only',(d,c,h)=>h.bookmarkTargets[0].searchMode='google-site');
 await reject('wrong target receipt',(d,c,h)=>h.bookmarkTargets[0].targetRunId='wrong');
 await reject('wrong count',(d,c,h)=>h.bookmarkTargets[0].collectedCount=2);
 await reject('other keyword',(d,c,h)=>h.value='other');
 await reject('stale collection',()=>{}, {...original,query:'other'});
 await reject('unsafe cover',(d,c)=>c.batches[0].items[0].cover='https://127.0.0.1/secret');
 await reject('cross origin cover',(d,c)=>c.batches[0].items[0].cover='https://cdn.example.com/x');
 await reject('named gallery collision',d=>d[named]={taskId:task,images:[]});
 await reject('legacy alias collision',d=>d.extractedImages={taskId:task,images:[]});
 const mixed=fixture((d,c,h)=>{c.batches[0].items.push({...item}, {...item,url:'https://example.com/b',cover:null});h.bookmarkTargets[0].collectedCount=3;});const m=await mixed.run();A.equal(m.count,1);A.equal(m.skipped,2);console.log('PASS invalid and duplicate covers counted');
 const aliasReopen=fixture();await aliasReopen.run();aliasReopen.data.extractedImages={taskId:task,images:[]};const beforeAlias=structuredClone(aliasReopen.data);
 await A.rejects(()=>aliasReopen.run(),/BOOKMARK_GALLERY_EXISTING_ALIAS/);A.deepEqual(aliasReopen.data,beforeAlias);A.equal(aliasReopen.writes(),1);console.log('PASS exact reopen rejects existing legacy alias without writes');
 const lateAlias=fixture();await lateAlias.run();const read=lateAlias.storage.get.bind(lateAlias.storage),priorNamed=structuredClone(lateAlias.data[named]);let injected=false;
 lateAlias.storage.get=async keys=>{if(Array.isArray(keys)&&keys.includes(key)&&keys.includes(named)){injected=true;lateAlias.data.extractedImages={taskId:task,images:[]};}return read(keys);};
 await A.rejects(()=>lateAlias.run(),/BOOKMARK_GALLERY_CONTEXT_CHANGED/);A.equal(injected,true);A.deepEqual(lateAlias.data[named],priorNamed);A.equal(lateAlias.writes(),1);console.log('PASS exact reopen rejects late legacy alias without writes');
 const corrupt=fixture();corrupt.storage.set=async()=>{};await A.rejects(()=>corrupt.run(),/WRITE_UNCONFIRMED/);A.equal(corrupt.data[named],undefined);console.log('PASS storage readback failure cannot acknowledge handoff');
 console.log('PASS 18 bookmark gallery bridge cases');
})().catch(e=>{console.error(e);process.exitCode=1;});
