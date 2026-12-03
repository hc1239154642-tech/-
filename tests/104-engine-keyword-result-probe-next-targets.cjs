'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const IDS=['swisscows','yahoo-tw','searxng-leptons','paulgo','naver','duckduckgo-images','flickr','yahoo-hk'];
const QUERY='landscape architecture';
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');A.equal(typeof build,'function','buildEngineUrl unavailable');
const targets=IDS.map(id=>{
 const row=catalog.find(x=>x.id===id);A.ok(row,'missing keyword engine '+id);
 A.equal(row.mode,'keyword',id+' must be a keyword submission engine');
 A.equal(row.category,'keyword',id+' must be in the keyword category');
 const url=new URL(build(row,QUERY));A.equal(url.protocol,'https:',id+' must use HTTPS');
 A.equal(url.username,'');A.equal(url.password,'');A.equal(url.hash,'');
 return {id,name:String(row.name||id),url:url.href,origin:url.origin,path:url.pathname};
});
A.equal(targets.length,5);
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets}));
