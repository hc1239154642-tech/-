'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const IDS=['swisscows','yahoo-tw','searxng-leptons','paulgo','naver'];
const EXPECTED={
 swisscows:{host:'swisscows.com',path:'/en/web',query:'query'},
 'yahoo-tw':{host:'tw.search.yahoo.com',path:'/search',query:'p'},
 'searxng-leptons':{host:'search.leptons.xyz',path:'/searxng/search',query:'q'},
 paulgo:{host:'paulgo.io',path:'/search',query:'q'},
 naver:{host:'search.naver.com',path:'/search.naver',query:'query'}
};
const QUERY='landscape architecture';
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');
A.equal(typeof build,'function','buildEngineUrl unavailable');
const targets=IDS.map(id=>{
 const row=catalog.find(x=>x.id===id);A.ok(row,'missing keyword engine '+id);
 A.equal(row.mode,'keyword',id+' must be a keyword submission engine');
 A.equal(row.category,'keyword',id+' must be in the keyword category');
 const url=new URL(build(row,QUERY)),expected=EXPECTED[id];
 A.ok(expected,'missing exact origin/path allowlist for '+id);
 A.equal(url.protocol,'https:',id+' must use HTTPS');
 A.equal(url.hostname,expected.host,id+' target host changed unexpectedly');
 A.equal(url.pathname,expected.path,id+' target path changed unexpectedly');
 A.ok(url.searchParams.has(expected.query),id+' target query parameter missing');
 A.equal(url.username,'',id+' must not embed credentials');
 A.equal(url.password,'',id+' must not embed credentials');
 A.equal(url.port,'',id+' must use default HTTPS port');
 A.equal(url.hash,'',id+' must not carry a fragment');
 return {id,name:String(row.name||id),url:url.href,origin:url.origin,path:url.pathname};
});
A.equal(targets.length,5);
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets}));
