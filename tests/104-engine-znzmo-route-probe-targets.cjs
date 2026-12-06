'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const QUERY='landscape architecture',IDS=['znzmo-3d','znzmo-su','znzmo-cad'];
const ctx=vm.createContext({URL,console});vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG,build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog));A.equal(typeof build,'function');
const targets=IDS.map(id=>{const row=catalog.find(x=>x.id===id);A.ok(row,'missing '+id);A.equal(row.mode,'keyword');A.equal(row.category,'design');const u=new URL(build(row,QUERY));A.equal(u.protocol,'https:');return{id,name:String(row.name||id),url:u.href,origin:u.origin,path:u.pathname};});
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets}));