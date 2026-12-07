'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function recoverCollectorGroup(');
const end=source.indexOf('\nasync function createRetryCollectorTab(',start);
assert.ok(start>=0&&end>start);
async function run({owned=true,url='https://lens.example/results',groupId=7,confirmed={},other=false,retained=false,foreign=false,cached=false,emptyMapping=false,retainedGroup=7}={}){
 const tabs=new Map([[10,{id:10,url,groupId,windowId:3}], [11,{id:11,url:'https://other.example/results',groupId:8,windowId:3}]]);
 const owners=new Map(owned?[[10,{taskId:'task-1',engineId:'lens'}]]:[]);
 if(retained){tabs.set(12,{id:12,url:'https://lens.example/results',groupId:retainedGroup,windowId:3});owners.set(12,{taskId:foreign?'task-other':'task-1',engineId:'lens'});}
 const ctx={collectorGroups:new Map(cached?[['task-1',7]]:[]),collectorWindows:new Map(),collectorTabOwners:owners,
 ENGINE_CATALOG:[{id:'lens'},{id:'other'}],URL,
 isExistingEngineResultRoute:(e,u)=>u==='https://'+e.id+'.example/results',
 uploadHome:e=>'https://'+e.id+'.example/',
 chrome:{tabs:{get:async id=>{if(!tabs.has(id))throw Error('missing');return tabs.get(id)}},
 tabGroups:{get:async id=>({id,windowId:3}),update:async()=>{}},
 windows:{get:async id=>({id})}}};
 if(other){owners.set(11,{taskId:'task-1',engineId:'other'});}
 vm.runInNewContext(source.slice(start,end),ctx);
 return ctx.recoverCollectorGroup('task-1',confirmed,'lens',3,emptyMapping?{}:other?{lens:10,other:11}:{lens:10});
}
(async()=>{
 assert.equal((await run()).groupId,7,'owned initial search tab must recover original group without result receipt');
 assert.equal((await run({owned:false})).groupId,null,'unowned persisted tab ID cannot anchor group');
 assert.equal((await run({url:'https://unrelated.example/'})).groupId,null,'repurposed tab cannot anchor group');
 assert.equal((await run({groupId:-1})).groupId,null,'ungrouped page cannot claim a group');
 await assert.rejects(()=>run({other:true}),/AMBIGUOUS/,'different owned groups remain ambiguous');
 assert.equal((await run({owned:false,confirmed:{lens:10}})).groupId,7,'document verified result still works after restart');
 assert.equal((await run({owned:false,retained:true,emptyMapping:true})).groupId,7,'unmapped retained failed retry anchors original group');
 assert.equal((await run({owned:false,retained:true,foreign:true,emptyMapping:true})).groupId,null,'different task retained page cannot anchor');
 await assert.rejects(()=>run({retained:true,retainedGroup:8}),/AMBIGUOUS/,'same-engine retained pages in different groups are not silently merged');
 assert.equal((await run({owned:false,cached:true,emptyMapping:true})).groupId,null,'cache alone cannot claim group');
 console.log('PASS 10 original group recovery cases');
})().catch(e=>{console.error(e);process.exitCode=1});
