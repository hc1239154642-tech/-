'use strict';
const A=require('node:assert/strict');
require('../adapters/upload-rules.js');
const R=global.JingSouUploadRules;
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS',passed,name);}catch(e){failed++;console.log('FAIL',name,e.message);}}
const decoded=(width,height)=>async()=>({width,height,close(){}});
(async()=>{
  const t=R.limits.tineye;
  await test('TinEye official 20 MB boundary accepted',async()=>A.equal((await R.checkSource('tineye',{size:20000000,type:'image/jpeg'},decoded(300,300))).ok,true));
  await test('TinEye over 20 MB rejected',async()=>A.deepEqual(await R.checkSource('tineye',{size:20000001,type:'image/jpeg'},decoded(300,300)),{ok:false,reason:'size'}));
  await test('TinEye 100x100 hard minimum accepted',async()=>A.equal((await R.checkSource('tineye',{size:1000,type:'image/jpeg'},decoded(100,100))).ok,true));
  await test('TinEye one dimension below 100 rejected',async()=>A.deepEqual(await R.checkSource('tineye',{size:1000,type:'image/jpeg'},decoded(99,500)),{ok:false,reason:'dimensions'}));
  await test('TinEye 300 px recommendation is not a rejection threshold',async()=>A.equal((await R.checkSource('tineye',{size:1000,type:'image/avif'},decoded(120,120))).ok,true));
  await test('TinEye documented format list remains non-exclusive',async()=>{A.equal(t.formatPolicy,'non-exclusive');A.ok(t.documentedTypes.includes('image/tiff'));A.equal(t.types,undefined);});
  const l=R.limits.lenso;
  await test('Lenso web product 200x200 minimum accepted',async()=>A.equal((await R.checkSource('lenso',{size:1000,type:'image/jpeg'},decoded(200,200))).ok,true));
  await test('Lenso one dimension below 200 rejected',async()=>A.deepEqual(await R.checkSource('lenso',{size:1000,type:'image/jpeg'},decoded(199,200)),{ok:false,reason:'dimensions'}));
  await test('Lenso 10 MB boundary accepted',async()=>A.equal((await R.checkSource('lenso',{size:10000000,type:'image/webp'},decoded(200,200))).ok,true));
  await test('Lenso over 10 MB rejected',async()=>A.deepEqual(await R.checkSource('lenso',{size:10000001,type:'image/webp'},decoded(200,200)),{ok:false,reason:'size'}));
  await test('Lenso official format documentation conflict retained',async()=>{A.equal(l.formatPolicy,'official-sources-differ');A.ok(l.sourceConflict.reportedMinimums.includes(200));A.ok(l.documentedTypes.includes('image/heic'));});
  await test('SauceNAO and Ascii2D numeric web limits remain unknown, not guessed',async()=>{A.equal(R.limits.saucenao,undefined);A.equal(R.limits.ascii2d,undefined);A.equal(R.limitEvidence.saucenao.status,'no-public-web-file-limit-found');A.equal(R.limitEvidence.ascii2d.status,'no-public-web-file-limit-found');});
  await test('IQDB prior 8192 KiB / 7500 px limits preserved',async()=>{A.equal(R.limits.iqdb.maxBytes,8192*1024);A.equal(R.limits.iqdb.maxWidth,7500);A.equal(R.limits.iqdb.maxHeight,7500);});
  console.log('TOTAL',passed,'PASS',failed,'FAIL');if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
