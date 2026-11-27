'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('adapters/upload-rules.js','utf8'),ctx);
const R=ctx.JingSouUploadRules;
(async()=>{let n=0,decodes=0,closes=0;
async function check(label,engineId,blob,width,height,expected){const actual=await R.checkSource(engineId,blob,async()=>{decodes++;return {width,height,close(){closes++}}});A.equal(actual.ok,expected==='ok',label);if(expected!=='ok')A.equal(actual.reason,expected,label);console.log('PASS',++n,label);}
for(const type of ['image/jpeg','image/png','image/gif'])await check(type,'iqdb',{size:8388608,type},7500,7500,'ok');
await check('over byte limit','iqdb',{size:8388609,type:'image/png'},7500,7500,'size');
await check('empty','iqdb',{size:0,type:'image/png'},100,100,'size');
await check('unsupported format','iqdb',{size:100,type:'image/webp'},100,100,'format');
await check('missing format','iqdb',{size:100},100,100,'format');
await check('width too large','iqdb',{size:100,type:'image/png'},7501,1,'dimensions');
await check('height too large','iqdb',{size:100,type:'image/png'},1,7501,'dimensions');
await check('nonfinite dimensions','iqdb',{size:100,type:'image/png'},Infinity,1,'dimensions');
await check('zero dimensions','iqdb',{size:100,type:'image/png'},0,1,'dimensions');
await check('unknown provider unchanged','tineye',{size:99999999,type:'image/webp'},99999,99999,'ok');
A.equal(decodes,7);A.equal(closes,7);A.equal((await R.checkSource('iqdb',{size:100,type:'image/png'})).reason,'decode');console.log('PASS',++n,'missing decoder');
A.equal(R.limits.iqdb.source,'https://iqdb.org/');console.log('PASS',++n,'source reference');console.log('TOTAL',n,'PASS');})().catch(e=>{console.error(e);process.exitCode=1});
