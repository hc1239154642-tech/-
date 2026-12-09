'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('function batchEngineDefinition(');
const end=source.indexOf('function batchResumeLinks(',start);
A.ok(start>=0&&end>start,'production batch checkpoint helpers must exist');
const context=vm.createContext({});
vm.runInContext(source.slice(start,end),context,{filename:'background.batch-checkpoint.js'});
const {batchEngineDefinition,readBatchEngineCheckpoint}=context;
const engines=[
 {id:'google-images',category:'reverse',mode:'url',template:'https://images.example/?url={imageUrl}'},
 {id:'bing-images',category:'reverse',mode:'assist',home:'https://bing.example/images'}
];
const done={status:'done',images:[]};
const definition=e=>JSON.stringify(e);
let n=0;
function pass(label){console.log('PASS',++n,label);}
function rejects(fn,pattern){A.throws(fn,pattern);}

A.equal(readBatchEngineCheckpoint({engineStatuses:{'google-images':done}},engines).size,0);
pass('legacy task without explicit checkpoint never infers completed engines from old status');

A.equal(readBatchEngineCheckpoint({engineCheckpoints:[],engineStatuses:{}},engines).size,0);
pass('empty explicit checkpoint is accepted');

const valid={engineCheckpoints:[{id:'google-images',definition:definition(engines[0])}],engineStatuses:{'google-images':done}};
const map=readBatchEngineCheckpoint(valid,engines);
A.equal(map.size,1);A.equal(map.get('google-images'),definition(engines[0]));
pass('exact registered engine definition and done status restore one checkpoint');

const both={engineCheckpoints:engines.map(e=>({id:e.id,definition:definition(e)})),engineStatuses:{'google-images':done,'bing-images':done}};
A.equal(readBatchEngineCheckpoint(both,engines).size,2);
pass('multiple independent completed engine checkpoints restore');

rejects(()=>readBatchEngineCheckpoint({},[engines[0],{...engines[0]}]),/身份无效/);
pass('duplicate engine IDs reject checkpoint processing');

rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:{}},engines),/断点无效/);
rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:[{}, {}, {}]},engines),/断点无效/);
pass('malformed and oversized checkpoint arrays reject');

rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:[{id:'unknown',definition:'{}'}],engineStatuses:{unknown:done}},engines),/断点与当前引擎定义不一致/);
pass('checkpoint for removed or unknown engine rejects');

rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:[{id:'google-images',definition:'{}'}],engineStatuses:{'google-images':done}},engines),/断点与当前引擎定义不一致/);
pass('changed engine definition rejects stale checkpoint');

rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:[{id:'google-images',definition:definition(engines[0])}],engineStatuses:{'google-images':{status:'partial'}}},engines),/断点与当前引擎定义不一致/);
pass('partial or failed engine status cannot be treated as completed checkpoint');

rejects(()=>readBatchEngineCheckpoint({engineCheckpoints:[{id:'google-images',definition:definition(engines[0])},{id:'google-images',definition:definition(engines[0])}],engineStatuses:{'google-images':done}},engines),/断点与当前引擎定义不一致/);
pass('duplicate checkpoint rows reject');

console.log('TOTAL',n,'PASS');
