'use strict';
const A=require('node:assert/strict'),C=require('../resource/collector'),H=require('../gallery-hd-rules'),Q=require('../gallery-quality'),vm=require('node:vm'),fs=require('node:fs');
const entry='https://example.test/search',cdn='https://cdn.example.test',rule={card:'.card',title:'h2',link:'a',cover:'img',coverOrigins:[cdn]};
let passed=0,failed=0;async function t(name,fn){try{await fn();passed++;console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}}
const sizeCases=[];for(const key of ['w','h','width','height'])for(const size of [1,2400,8192,0,8193,'01','1.0'])sizeCases.push([key+'='+size,[1,2400,8192].includes(size)]);
for(const [q,ok] of [['w=10&h=20',true],['height=20&width=10',true],['w=10&height=20',false],['w=10&w=20',false],['w=10&h=20&width=10',false],['w=10&sig=x',false],['w=10&token=1',false],['w=10&',false],['w=%31',false],['w=1+2',false],['w=1#',false],['',false]])sizeCases.push([q,ok]);
const image={resultId:'r',engineId:'e',url:'https://cdn.example.test/a.png',sourcePage:'https://example.test/item'},ref={width:400,height:300},candidate={width:800,height:600};
const pack=Q.learnerImageEvidence(image.sourcePage,{status:'image-observed',url:cdn+'/full.png',width:800,height:600});
function result(v,s,c,p){return {candidate,...H.comparePreview(ref,candidate,()=>({visual:v,shape:s,color:c,spatial:p}))}}
(async()=>{
 for(const [q,ok] of sizeCases)await t('query '+q,()=>{const url=cdn+'/a.jpg?'+q;A.equal(C.extract(entry,rule,url),ok?url:null);A.equal(C.extract(entry,{...rule,coverOrigins:[]},url),null)});
 for(const u of [cdn+'/a.jpg?w=1#x',cdn+'/a.html?w=1',cdn+'/a%2Fb.jpg?w=1','https://u:p@cdn.example.test/a.jpg?w=1','https://other.test/a.jpg?w=1'])await t('reject '+u,()=>A.equal(C.extract(entry,rule,u),null));
 const url=cdn+'/a.jpg?w=400',second=cdn+'/b.jpg?width=400',rows=[{url:'https://example.test/a',title:'A',cover:url},{url:'https://example.test/b',title:'B',cover:second}],receipt={documentId:'doc',status:'new-results-observed',stableUrls:rows.map(x=>x.url),stableCovers:rows.map(x=>[x.url,x.cover])};
 const source=fs.readFileSync(require.resolve('../background'),'utf8');
 const harness=(r=receipt,readRows=rows)=>{const c={URL,chrome:{permissions:{contains:async()=>true}},ResourceCollector:{extract:C.extract,executeBound:async()=>({documentId:'doc',result:readRows})}};vm.createContext(c);vm.runInContext(source.slice(source.indexOf('async function collectLearnedUploadCards('),source.indexOf('async function openCustomReverseSearches')),c);return c.collectLearnedUploadCards(1,{name:'E',uploadFlow:{resultRule:rule}},entry,r,async()=>true)};
 await t('worker admits exact query preview only',async()=>{const cards=await harness();A.equal(cards.length,2);A.ok(cards.every(x=>!x.originalVerified&&x.width===0));});
 await t('worker rejects signed query receipt',async()=>A.rejects(harness({...receipt,stableCovers:[[rows[0].url,url+'&sig=x'],[rows[1].url,second]]})));
 await t('worker excludes changed query preview',async()=>A.equal((await harness(receipt,[{...rows[0],cover:url.replace('400','800')},rows[1]])).length,1));
 for(const v of [79,95,100])for(const s of [89,90])for(const c of [89,90])for(const p of [94,95])await t(`receipt ${v}/${s}/${c}/${p}`,()=>{const r=result(v,s,c,p),saved=Q.learnerComparisonReceipt(pack,image,ref,r);A.equal(saved.version,2);A.deepEqual([saved.visual,saved.shape,saved.color,saved.spatial],[v,s,c,p]);A.deepEqual(Q.learnerComparisonRecords(Q.appendLearnerComparison(image,saved)),[saved]);A.equal(saved.originalVerified,false)});
 const good=Q.learnerComparisonReceipt(pack,image,ref,result(99,99,99,99));
 for(const change of [{color:89},{shape:89},{spatial:94},{color:undefined},{color:NaN},{status:'REVIEW_REQUIRED'}])await t('tamper '+JSON.stringify(change),()=>A.equal(Q.learnerComparisonRecords({...image,learnerComparisons:[{...good,...change}]}).length,0));
 await t('legacy preserved but not appendable',()=>{const {shape,color,spatial,...legacy}=good;legacy.version=1;A.equal(Q.learnerComparisonRecords({...image,learnerComparisons:[legacy]}).length,1);A.throws(()=>Q.appendLearnerComparison(image,legacy))});
 console.log('TOTAL',passed,'/',passed+failed);if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
