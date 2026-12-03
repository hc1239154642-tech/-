'use strict';
const A=require('node:assert/strict');
const Identity=require('../resource/identity.js');
const Catalog=require('../resource/catalog.js');
const taskId='m153-search-task-000000000001';
const siteId='bookmark-site-a';
const targetRunId=Identity.bookmarkTargetRunId(taskId,siteId);
const createdAt=new Date().toISOString();
const plan=[{id:siteId,url:'https://site-a.example/search?q=landscape',ruleKey:JSON.stringify({rule:{},scrolling:false}),targetRunId}];
const batch={siteId,site:'Site A',searchTaskId:taskId,targetRunId,items:[
 {title:'Result A',url:'https://site-a.example/item/1',type:'other',identifier:''},
 {title:'Result B',url:'https://site-a.example/item/2',type:'other',identifier:''}
]};
const snapshot={query:'landscape',requested:1,batches:[batch],errors:[],createdAt,plan,searchTaskId:taskId};
const restored=Catalog.restore(snapshot);
A.ok(restored,'a complete search-bound snapshot with its exact plan must restore');
A.equal(restored.searchTaskId,taskId);
A.equal(restored.plan[0].targetRunId,targetRunId);
A.equal(Catalog.restore({...snapshot,plan:undefined}),null,'search-bound snapshots cannot shed their target plan');
A.equal(Catalog.restore({...snapshot,searchTaskId:{forged:true}}),null,'malformed searchTaskId must be rejected as data, not throw during restore');
A.equal(Catalog.restore({...snapshot,searchTaskId:''}),null);
A.equal(Catalog.restore({...snapshot,batches:[{...batch,targetRunId:'forged'}]}),null);
A.equal(Catalog.restore({...snapshot,batches:[{...batch,searchTaskId:'another-task'}]}),null);
A.equal(Catalog.restore({...snapshot,plan:[{...plan[0],targetRunId:'forged'}]}),null);
A.equal(Catalog.restore({...snapshot,plan:[{...plan[0],url:'https://other.example/search'}]}),null);
A.equal(Catalog.restore({...snapshot,plan:[plan[0],{...plan[0]}]}),null);
const validTask=Catalog.task({version:2,mode:'new',base:'snapshot-v1',query:'landscape',startedAt:createdAt,plan,completed:[{id:siteId,batch}],searchTaskId:taskId});
A.equal(validTask.completed[0].batch.targetRunId,targetRunId,'task checkpoint validation must preserve the same plan while validating each completed batch');
const legacyBatch={siteId,site:'Site A',items:batch.items};
const legacy=Catalog.restore({query:'landscape',requested:1,batches:[legacyBatch],errors:[],createdAt});
A.ok(legacy,'pre-M153 legacy snapshots without searchTaskId remain readable');
console.log('PASS M153 catalog identity: malformed task IDs, omitted plans and forged target bindings rejected; legacy snapshots retained');
