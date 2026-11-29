'use strict';
const A=require('node:assert/strict'),H=require(process.env.HD_RULES||'../gallery-hd-rules');
const base='https://media.getty.edu/iiif/image/e5d29650-11f8-4897-9540-54a9dd65b04f';let n=0,fail=0;
function t(name,f){n++;try{f();console.log('PASS',name)}catch(e){fail++;console.error('FAIL',name,e.message)}}
for(const size of ['1,','600,','1200,','2399,','2400,','9999,','full','!600,600','0600,'])for(const [region,rotation,query] of [['full','0',''],['square','0',''],['full','90',''],['full','0','?token=x'],['full','0','#x']]){const url=`${base}/${region}/${size}/${rotation}/default.jpg${query}`,valid=['1,','600,','1200,','2399,'].includes(size)&&region==='full'&&rotation==='0'&&!query;t(url,()=>A.deepEqual(H.candidates(url),valid?[{url:base+'/full/2400,/0/default.jpg',rule:'getty-iiif-public-2400',status:'candidate'}]:[]));}
for(const u of [base.replace('media.getty.edu','media.getty.edu.evil.test'),base.replace('https:','http:'),base.replace('media.getty.edu','user@media.getty.edu'),base.replace('media.getty.edu','media.getty.edu:444'),base.replace('e5d29650','invalid0'),base+'/../'+base.split('/').at(-1)])t('invalid host/path '+u,()=>A.deepEqual(H.candidates(u+'/full/600,/0/default.jpg'),[]));
t('index and single paths agree',()=>{const image={url:base+'/full/600,/0/default.jpg',engineId:'getty'};const a=H.combinedCandidates(image,[]);A.equal(a.length,1);A.deepEqual(a,H.candidateIndex([image]).forImage(image));A.equal(a[0].status,'candidate')});
console.log('TOTAL',n-fail,'/',n);process.exitCode=fail?1:0;
