'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(process.env.PIXEL_GALLERY_SOURCE||path.join(__dirname,'../gallery.js'),'utf8');
const code=source.slice(source.indexOf('function invalidatePixelEvidence('),source.indexOf('async function checkPixelDuplicates('));
const a={resultId:'a',engineId:'bing',url:'https://example.com/a.png',width:100,height:100,bytes:10},b={...a,resultId:'b',url:'https://example.com/b.png'};
let passed=0,failed=0;const fixtures=[
 ['source index only',[{...a,sourcePageIndexedUrls:['https://example.com/page']},b], 't',100,['a','b'],0],
 ['original verification only',[{...a,originalVerified:true,originalWidth:2400},b],'t',100,['a','b'],0],
 ['photo migration only',[{...a,photoEvidenceSyncStatus:'synced',galleryItemId:'new-id'},b],'t',100,['a','b'],0],
 ['append',[a,b,{...b,resultId:'c'}],'t',100,['a','b'],0],
 ['same preview URL but changed dimensions',[{...a,width:101},b],'t',100,['b'],1],
 ['same preview URL but changed byte size',[{...a,bytes:11},b],'t',100,['b'],1],
 ['changed preview URL',[{...a,url:'https://example.com/other.png'},b],'t',100,['b'],1],
 ['changed engine',[{...a,engineId:'google'},b],'t',100,['b'],1],
 ['removed card',[b],'t',100,['b'],1],
 ['duplicate card',[a,b,a],'t',100,['b'],1],
 ['same task different generation',[a,b],'t',101,[],1],
 ['different task',[a,b],'other',100,[],1]
];
function run(name,fn){try{fn();passed++;console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}}
function env(){const c=vm.createContext({state:{images:[a,b],taskId:'t',taskCreatedAt:100},pixelRecords:new Map([['a',{taskId:'t',url:a.url}],['b',{taskId:'t',url:b.url}]]),pixelEpoch:0,resultSelectionId:x=>x.resultId,$:()=>({})});vm.runInContext(code,c);return c}
for(const [name,images,taskId,createdAt,keys,epoch] of fixtures)run(name,()=>{const c=env();c.invalidatePixelEvidence(null,{images,taskId,createdAt});A.deepEqual([...c.pixelRecords.keys()],keys);A.equal(c.pixelEpoch,epoch)});
run('stale cached URL removed',()=>{const c=env();c.pixelRecords.get('a').url='https://example.com/wrong.png';c.invalidatePixelEvidence(null,{images:[a,b],taskId:'t',createdAt:100});A.deepEqual([...c.pixelRecords.keys()],['b']);A.equal(c.pixelEpoch,1)});
run('explicit selected clear still supported',()=>{const c=env();c.invalidatePixelEvidence([a]);A.deepEqual([...c.pixelRecords.keys()],['b']);A.equal(c.pixelEpoch,1)});
run('explicit full clear still supported',()=>{const c=env();c.invalidatePixelEvidence();A.equal(c.pixelRecords.size,0);A.equal(c.pixelEpoch,1)});
console.log('TOTAL',passed,'PASS',failed,'FAIL');if(failed)process.exitCode=1;
