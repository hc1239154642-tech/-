'use strict';
const A=require('node:assert/strict'),D=require('../search-continuation'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('background.js','utf8'),ctx=vm.createContext({URL,JingSouSearchContinuation:D});vm.runInContext(src.slice(src.indexOf('function batchEngineDefinition('),src.indexOf('function readBatchEngineCheckpoint(')),ctx);
const first='https://example.test/search?q=a&page=1',second='https://example.test/search?q=a&page=2';
const e={id:'e'},owner={taskId:'t',generation:1,index:0,attempt:'a'};
function write(row,page,url,doc='d1',mode='first'){ctx.commitBatchPageReceipts(row,[e],{e:{completedPage:page,completedPageTab:7,completedPageDocument:doc,completedPageMode:mode,completedPageUrl:url}},owner);}
(async()=>{
 for(const swallow of [false,true]){let reads=0,moves=0;await A.rejects(D.collect(7,e,{currentUrl:async()=>first,bindPage:async()=> 'd1',collect:async(_t,_e,c)=>{reads++;try{await c.onIntermediate([{url:'https://img.test/a'}]);}catch(err){if(!swallow)throw err;}return [{url:'https://img.test/b'}];},pagination:async()=>{moves++;return [];}},{maxPages:2,onPage:async()=>{throw Error('PUBLISH_FAILED');}}),/PUBLISH_FAILED/);A.equal(reads,1);A.equal(moves,0);console.log('PASS publication fault propagates even when collector catches it',swallow);}
 let receipt;await D.collect(7,e,{currentUrl:async()=>first,bindPage:async()=> 'd1',collect:async()=>[{url:'https://img.test/receipt.jpg'}]},{maxPages:1,onPage:async x=>receipt=x});A.equal(receipt.pageUrl,first);console.log('PASS completed receipt contains exact result URL');
 let row={};write(row,1,first);A.equal(row.pageCheckpoints[0].url,first);for(const u of [undefined,'','javascript:alert(1)','https://user:pw@example.test/search?q=a&page=1',second])A.throws(()=>write(row,1,u));A.equal(row.pageCheckpoints[0].url,first);console.log('PASS immutable URL receipt and downgrade rejection');
 for(const u of ['https://other.test/search?q=a&page=2','https://example.test/search?q=b&page=2',first])A.throws(()=>write(row,2,u,'d2','next-link'));write(row,2,second,'d2','next-link');A.equal(row.pageCheckpoints[0].url,second);console.log('PASS explicit next receipt preserves search identity');
 A.throws(()=>write(row,3,first,'d2','load-more'));write(row,3,second,'d2','load-more');console.log('PASS dynamic receipt stays on exact URL');
 A.throws(()=>ctx.commitBatchPageReceipts(row,[e],{e:{completedPage:1,completedPageTab:8,completedPageDocument:'new',completedPageMode:'first'}},{...owner,attempt:'b'}),/地址凭证缺失/);A.equal(row.pageCheckpoints[0].page,3);console.log('PASS new attempt cannot downgrade URL-bound receipt');
})().catch(e=>{console.error(e);process.exitCode=1;});
