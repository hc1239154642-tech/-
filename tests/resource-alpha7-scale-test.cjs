const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),K=require('../resource/catalog');
const {types,identity,metadata}=K;
function url(raw){try{if(typeof raw!=='string'||raw.length>8192)return null;const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;return u.href;}catch{return null;}}
function reference(batches){const map=new Map();for(const b of batches){for(const x of b.items){const href=url(x.url);if(!href||typeof x.title!=='string'||!x.title.trim())continue;const type=types.includes(x.type)?x.type:'other',id=identity(type,x.identifier),key=id||'url:'+href;let r=map.get(key);if(!r){r={key,type,title:x.title.slice(0,512),identifier:id,cover:url(x.cover),sources:[]};map.set(key,r);}if(!r.sources.some(s=>s.siteId===b.siteId&&s.url===href))r.sources.push({siteId:b.siteId,site:String(b.site),url:href,title:x.title.slice(0,512),...(Object.keys(metadata(x.metadata)).length?{metadata:metadata(x.metadata)}:{})});}}return [...map.values()];}

let n=0;const check=f=>{f();n++};
function batch(i,items){return {siteId:String(i),site:'site '+i,items};}
const mk=(i,extra={})=>({title:'Book '+i,url:'https://example.org/book/'+i,type:'book',metadata:{format:i%2?'PDF':'EPUB'},...extra});
for(let size of [0,1,2,10,100,500]){
 const rows=Array.from({length:size},(_,i)=>batch(i%7,[mk(i%13,{identifier:i%3?'0306406152':''}),mk(i%13,{identifier:i%3?'0306406152':'',metadata:{format:'changed'}})]));check(()=>assert.deepEqual(K.aggregate(rows),reference(rows)));
}
const unique=[batch(0,Array.from({length:10000},(_,i)=>mk(i)))];
const shared=[batch(0,Array.from({length:10000},(_,i)=>mk(i,{identifier:'9780306406157'})))];
const duplicate=[batch(0,Array.from({length:10000},(_,i)=>mk(i%100,{identifier:'9780306406157'})))];
for(const [name,rows,count,sources] of [['unique',unique,10000,1],['shared',shared,1,10000],['duplicate',duplicate,1,100]]){
 let t=performance.now();const old=reference(rows),oldMs=performance.now()-t;t=performance.now();const next=K.aggregate(rows),newMs=performance.now()-t;
 check(()=>assert.deepEqual(next,old));check(()=>assert.equal(next.length,count));check(()=>assert.equal(next[0].sources.length,sources));console.log(name,JSON.stringify({input:10000,oldMs:+oldMs.toFixed(2),newMs:+newMs.toFixed(2),output:next.length,firstSources:next[0].sources.length}));
}
// Existing persistence ceiling is intentionally unchanged: this is not a 10k saved-library migration.
check(()=>assert.equal(K.restore({query:'x',requested:1,batches:[unique[0]],errors:[],createdAt:new Date().toISOString()}),null));
console.log(n+' in-memory catalog scale/differential checks PASS');
