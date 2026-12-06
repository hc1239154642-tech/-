'use strict';
const A=require('node:assert/strict'),C=require(process.env.REVIEW_CATALOG||'../resource/catalog.js'),I=require('../resource/identity.js'),Q=require('../gallery-quality.js');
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
 let pass=0,fail=[];
 async function check(name,fn){try{await fn();pass++;console.log('PASS',name);}catch(e){fail.push(name);console.log('FAIL',name,e.message);}}
 for(const [name,change] of [
  ['wrong result identity',g=>g.images[0].resultId='wrong'],['duplicate card',g=>g.images.push(structuredClone(g.images[0]))],['wrong source',g=>g.images[0].sourcePage='https://evil.invalid/item'],['wrong task ID on card',g=>g.images[0].searchTaskId='other'],['wrong gallery item identity',g=>g.images[0].galleryItemId='wrong'],['wrong engine run identity',g=>g.images[0].engineRunId='wrong'],['wrong plan fingerprint',g=>g.bookmarkGallery.planFingerprint='wrong'],['omitted batch marker',g=>g.bookmarkGallery.batches=[]]
 ])await check(name,async()=>{const f=fixture();await f.run();change(f.data[named]);const before=structuredClone(f.data);await A.rejects(f.run);A.deepEqual(f.data,before);A.equal(f.writes(),1);});
 await check('exact reopen preserves user evidence',async()=>{const f=fixture();await f.run();f.data[named].images[0].customUserEvidence='preserve';const before=structuredClone(f.data);const r=await f.run();A.equal(r.reused,true);A.deepEqual(f.data,before);A.equal(f.writes(),1);});
 await check('intentional deleted card not restored',async()=>{const f=fixture();await f.run();f.data[named].images=[];const r=await f.run();A.equal(r.count,0);A.equal(r.reused,true);A.equal(f.writes(),1);});
 await check('history changed during final read must reject',async()=>{const f=fixture();await f.run();const get=f.storage.get;f.storage.get=async keys=>{if(Array.isArray(keys)&&keys.includes(key)&&keys.includes(named))f.data.searchHistory=[];return get(keys);};await A.rejects(f.run);A.equal(f.writes(),1);});
 console.log('TOTAL',pass,'PASS',fail.length,'FAIL');if(fail.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
