'use strict';
const A=require('node:assert/strict'),C=require('../resource/catalog.js'),I=require('../resource/identity.js'),Q=require('../gallery-quality.js');
const task='bookmark-task-final-retry-1234',key='resourceHubAlphaV1',named='galleryTask:'+task;
const plan=['a','b'].map(id=>({id,url:`https://${id}.example.com/search?q=tree`,ruleKey:'{}',targetRunId:I.bookmarkTargetRunId(task,id)}));
const batch=id=>({siteId:id,site:id,searchTaskId:task,targetRunId:I.bookmarkTargetRunId(task,id),items:[{title:id,url:`https://${id}.example.com/item`,cover:`https://${id}.example.com/cover.png`,type:'image',identifier:''}]});
function fixture(){
 const c={query:'tree',requested:2,createdAt:'2026-12-04T00:00:00.000Z',errors:['b failed'],searchTaskId:task,plan:structuredClone(plan),batches:[batch('a')]};
 const h={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,value:'tree',status:'completed',bookmarkTargets:plan.map(p=>({bookmarkId:p.id,targetRunId:p.targetRunId,host:new URL(p.url).hostname,searchMode:'native',status:'completed',collectionStatus:p.id==='a'?'collected':'failed',collectedCount:p.id==='a'?1:0}))};
 const data={[key]:{collection:c},searchHistory:[h],extractedImages:{taskId:'other',images:[]}};let writes=0;
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])])),set:async v=>{writes++;Object.assign(data,structuredClone(v));}};
 const run=()=>C.publishBookmarkGallery({storage,locks:{request:async(_k,fn)=>fn()},quality:Q,expected:c});
 const retry=()=>{c.createdAt='2026-12-04T01:00:00.000Z';c.errors=[];c.batches.push(batch('b'));h.bookmarkTargets[1].collectionStatus='collected';h.bookmarkTargets[1].collectedCount=1;};
 return {data,c,h,storage,run,retry,writes:()=>writes};
}
(async()=>{
 const f=fixture();await f.run();const saved=f.data[named],oldTime=saved.createdAt;f.data[named].images[0].originalVerified=true;f.data[named].images[0].customUserEvidence='retained';const old=structuredClone(f.data[named].images[0]);f.retry();await f.run();const result=f.data[named];A.equal(result.images.length,2);A.equal(result.createdAt,oldTime);A.deepEqual(result.images[0],old);A.equal(result.images[1].galleryItemId,I.galleryItemId(task,oldTime,result.images[1].engineId,result.images[1].resultId,result.images[1].url));A.equal(result.images[1].originalVerified,false);A.equal(result.status,'completed');A.equal(f.data.extractedImages.taskId,'other');A.equal(f.writes(),2);await f.run();A.equal(f.writes(),2);console.log('PASS append-only retry, stable original identity, saved evidence and idempotency');
 for(const [name,change] of [['modified successful batch',x=>x.c.batches[0].items[0].title='changed'],['modified plan',x=>x.c.plan[0].ruleKey='{"changed":true}'],['duplicate saved card',x=>x.data[named].images.push(structuredClone(x.data[named].images[0]))],['changed saved card',x=>x.data[named].images[0].sourcePage='https://a.example.com/other'],['active same-task alias',x=>x.data.extractedImages=structuredClone(x.data[named])]]){const x=fixture();await x.run();x.retry();change(x);const before=structuredClone(x.data);await A.rejects(x.run);A.deepEqual(x.data,before);A.equal(x.writes(),1);console.log('PASS reject',name);}
 const v=fixture();await v.run();const m=v.data[named].bookmarkGallery;m.version=1;delete m.batches;delete m.planFingerprint;await v.run();A.equal(v.data[named].bookmarkGallery.version,2);v.retry();await v.run();A.equal(v.data[named].images.length,2);console.log('PASS v1 unchanged snapshot upgrade before retry');
 const stale=fixture();await stale.run();const marker=stale.data[named].bookmarkGallery;marker.version=1;delete marker.batches;delete marker.planFingerprint;stale.retry();await A.rejects(stale.run);console.log('PASS changed v1 snapshot remains protected');
 console.log('PASS 8 bookmark incremental cases');
})().catch(e=>{console.error(e);process.exitCode=1;});
