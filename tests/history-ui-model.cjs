const assert=require('node:assert/strict'),h=require('../research/history-store'),c=require('../resource/catalog');let n=0;const test=f=>{f();n++};
const task=h.prepare('a',{query:'设计',requested:1,createdAt:'2026-11-25T00:00:00Z',errors:[],batches:[{siteId:'s',site:'S',items:[{title:'Design',url:'https://a.example/1',type:'book'}]}]},c).task;
const rows=h.search([task],{},c),key=rows[0].key,a=h.storedAnnotation({key,favorite:true,tags:['景观；设计','景观'],projects:['工程/一期'],revision:2}),m=new Map([[key,a]]);
for(const [options,count] of [[{},1],[{favorite:true},1],[{tag:'景观；设计'},1],[{tag:'不存在'},0],[{project:'工程'},1],[{project:'工程/一'},0],[{project:'工程/一期'},1],[{project:'其他'},0]])test(()=>assert.equal(h.filterAnnotations(rows,m,options).length,count));
test(()=>assert.equal(h.filterAnnotations(rows,new Map(),{favorite:true}).length,0));
test(()=>assert.equal(h.storedAnnotation({...a,revision:undefined}).revision,0));
for(const revision of [-1,1.5,NaN,Number.MAX_SAFE_INTEGER,'2'])test(()=>assert.throws(()=>h.storedAnnotation({...a,revision})));
for(const x of [{query:'伪造'},{count:2},{createdAt:'other'}])test(()=>assert.throws(()=>h.search([{...task,...x}],{},c)));
console.log(n+' history UI model checks PASS');
