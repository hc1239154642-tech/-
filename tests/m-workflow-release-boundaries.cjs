'use strict';

const assert=require('node:assert/strict');
const collector=require('../resource/collector.js');
const adaptive=require('../resource/adaptive.js');

const base={card:'article',title:'h2',link:'a'};
const receipt={operationSelector:'main[data-operation-id]',path:'/receipts/{operationId}',idField:'id',statusField:'status',expectedStatus:'complete'};
const invalid=[
 ['operationSelector',''],
 ['path','https://elsewhere.example/{operationId}'],
 ['idField','constructor'],
 ['statusField','id'],
 ['expectedStatus','ready now'],
 ['unknownField',true]
];
for(let mask=0;mask<2**invalid.length;mask++){
 const data={...receipt};
 invalid.forEach(([key,value],bit)=>{if(mask&(1<<bit))data[key]=value;});
 const read=()=>collector.rule({...base,searchReceipt:data});
 if(mask===0)assert.deepEqual(read().searchReceipt,receipt);
 else assert.throws(read,/回执配置无效/,`invalid receipt matrix mask ${mask}`);
}
console.log('64/64 receipt configuration combinations');

function boundary(lo,hi,accepted){
 assert.equal(accepted(lo),true);
 assert.equal(accepted(hi),false);
 let probes=2;
 while(hi-lo>1){
  const mid=Math.floor((lo+hi)/2);
  if(accepted(mid))lo=mid;else hi=mid;
  probes++;
 }
 return {lastAccepted:lo,firstRejected:hi,probes};
}
function accepts(fn){
 try{fn();return true;}catch{return false;}
}
const at=Date.now(),site='https://example.org';
const capacity=boundary(2,64,total=>accepts(()=>adaptive.workflowTrialCheckpoint({
 version:1,site,digest:'a'.repeat(64),at,total,completed:0,phase:'pages',state:'running',scroll:false,recovered:false
})));
assert.deepEqual([capacity.lastAccepted,capacity.firstRejected],[6,7]);
const images=boundary(1,32,limit=>accepts(()=>collector.rule({...base,publisherImageLimit:limit})));
assert.deepEqual([images.lastAccepted,images.firstRejected],[3,4]);
const selector=boundary(1,2048,length=>accepts(()=>collector.rule({...base,searchReceipt:{...receipt,operationSelector:'a'.repeat(length)}})));
assert.deepEqual([selector.lastAccepted,selector.firstRejected],[512,513]);
console.log(JSON.stringify({capacity,images,selector}));
