'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const QUERY='landscape architecture',IDS=['mungfali','huaban','xiaohongshu','wechat-search','yahoo-web'];
const ctx=vm.createContext({URL,console});vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG,build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');A.equal(typeof build,'function','buildEngineUrl unavailable');
const targets=IDS.map(id=>{const row=catalog.find(x=>x.id===id);A.ok(row,'missing catalog engine '+id);A.equal(row.mode,'keyword');A.equal(row.category,'keyword');const u=new URL(build(row,QUERY));A.equal(u.protocol,'https:');return{id,name:String(row.name||id),url:u.href,origin:u.origin,path:u.pathname};});
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets}));
