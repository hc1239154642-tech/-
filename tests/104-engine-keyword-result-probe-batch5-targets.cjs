'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const IDS=["duckduckgo-images","flickr","yahoo-hk","3d66","jjkjnet"];
const QUERY='landscape architecture';
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
vm.runInContext(fs.readFileSync('adapters/result-rules.js','utf8'),ctx,{filename:'adapters/result-rules.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
const resolve=ctx.JingSouResolveResultRule;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');A.equal(typeof build,'function');A.equal(typeof resolve,'function');
const targets=IDS.map(id=>{
 const row=catalog.find(x=>x.id===id);A.ok(row,'missing keyword engine '+id);
 A.equal(row.mode,'keyword',id+' must be a keyword submission engine');
 // Keyword submission mode is the behavior gate; design-category engines can still use keyword search.
 A.equal(resolve(id),null,id+' already has a site-specific result rule; do not probe as generic fallback');
 const url=new URL(build(row,QUERY));A.equal(url.protocol,'https:',id+' must use HTTPS');
 return {id,name:String(row.name||id),url:url.href,origin:url.origin,path:url.pathname};
});
A.equal(targets.length,5);process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',batch:'batch5',targets}));
