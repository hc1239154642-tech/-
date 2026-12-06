'use strict';
const A=require('node:assert/strict');
const S=require('../resource/scoped-learning');
const Q=require('../gallery-quality');
const fs=require('node:fs');

const site='https://example.test';
const contract={url:site+'/receipt/op-1',operationId:'op-1',idField:'id',statusField:'status',expectedStatus:'complete'};
const declaration={sourcePage:site+'/detail/one',url:site+'/images/one.png',claims:['image-src'],authorityVerified:false};
const expected={state:'publisher-declaration-byte-matched',sourcePage:declaration.sourcePage,url:declaration.url,claims:['image-src'],width:640,height:480,sha256:'a'.repeat(64),reads:2,authorityVerified:false,originalVerified:false};
const response=(status='complete',id='op-1')=>new Response(JSON.stringify({id,status}),{headers:{'content-type':'application/json'}});
const opts={site,quality:Q,permitted:async()=>true,current:async()=>true};
async function main(){
 const hub=fs.readFileSync(require.resolve('../resource/hub'),'utf8');
 A.match(hub,/recheckBusinessReceipt\(contract,/);
 A.match(hub,/recheckPublisherImage\(first\.result,evidence,/);
 A.match(hub,/for\(const image of prior\.images\)await image\.recheck\(\);for\(const proof of prior\.searchReceipts\)await proof\.recheck\(\)/);
 A.match(hub,/await commit\(\{tree,rules,collectRules:next,collection\},null,false,false,fresh,check\)/);
 A.match(hub,/if\(beforeWrite\)await beforeWrite\(\);\s*await setAndVerify\(update\)/);
 console.log('PASS both live evidence rechecks are wired into the locked pre-write commit fence');
 let reads=0;
 let result=await S.recheckBusinessReceipt(contract,{...opts,fetcher:async()=>{reads++;return response();}});
 A.equal(result.state,'supplied-contract-matched');A.equal(reads,2);
 console.log('PASS stable business receipt rechecked immediately before write');

 reads=0;
 const originalReceipt=await S.verifyBusinessReceipt(contract,{...opts,fetcher:async()=>response('complete')});
 A.equal(originalReceipt.state,'supplied-contract-matched');
 await A.rejects(()=>S.recheckBusinessReceipt(contract,{...opts,fetcher:async()=>{reads++;return response('pending');}}),/写入前已变化或不匹配/);
 A.equal(reads,2);
 console.log('PASS server status changed after initial verification is rejected');

 reads=0;
 await A.rejects(()=>S.recheckBusinessReceipt(contract,{...opts,fetcher:async()=>{reads++;return response(reads===1?'complete':'pending');}}),/写入前已变化或不匹配/);
 A.equal(reads,2);
 console.log('PASS receipt changing between final reads is rejected');

 reads=0;
 await A.rejects(()=>S.recheckBusinessReceipt(contract,{...opts,permitted:async()=>++reads<2,fetcher:async()=>response()}));
 A.equal(reads,2);
 console.log('PASS permission revoked during receipt recheck is rejected');

 let hash='a'.repeat(64),loads=0;
 const imageOpts={quality:Q,permitted:async()=>true,current:async()=>true,load:async()=>{loads++;return {width:640,height:480,sha256:hash};}};
 const initial=await S.verifyPublisherImage(declaration,imageOpts);
 A.equal(initial.sha256,expected.sha256);A.equal(loads,2);
 console.log('PASS initial image declaration and byte evidence acquired');

 hash='b'.repeat(64);loads=0;
 await A.rejects(()=>S.recheckPublisherImage(declaration,initial,{...imageOpts,load:async()=>{loads++;return {width:640,height:480,sha256:hash};}}),/来源图片字节在写入前已变化/);
 A.equal(loads,2);
 console.log('PASS image bytes changed after initial verification are rejected');

 loads=0;
 let turn=0;
 await A.rejects(()=>S.recheckPublisherImage(declaration,initial,{...imageOpts,load:async()=>{loads++;return {width:640,height:480,sha256:++turn===1?'a'.repeat(64):'b'.repeat(64)};}}),/字节或尺寸已变化/);
 A.equal(loads,2);
 console.log('PASS image bytes changing between final reads are rejected');

 loads=0;
 await A.rejects(()=>S.recheckPublisherImage(declaration,initial,{...imageOpts,load:async()=>{loads++;return {width:641,height:480,sha256:'a'.repeat(64)};}}),/来源图片字节在写入前已变化/);
 A.equal(loads,2);
 console.log('PASS image dimensions changed after initial verification are rejected');

 loads=0;
 let current=true;
 await A.rejects(()=>S.recheckPublisherImage(declaration,initial,{...imageOpts,current:async()=>current,load:async()=>{loads++;current=false;return {width:640,height:480,sha256:'a'.repeat(64)};}}),/来源声明或授权已变化/);
 console.log('PASS stale source document blocks final image evidence');

 console.log('PASS all 9 write-time evidence regression cases');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
