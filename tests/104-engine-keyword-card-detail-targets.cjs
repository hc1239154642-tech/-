'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog));A.equal(typeof build,'function');
const selectors={
 dogpile:['.flex','.w-full','.flex-col','.relative'],
 qwant:['.-w5ei','._6wOas','.t0X5t','.-kUCN','.h-xau']
};
const targets=Object.entries(selectors).map(([id,selectors])=>{
 const row=catalog.find(x=>x.id===id);A.ok(row,'missing '+id);A.equal(row.mode,'keyword');
 const url=new URL(build(row,'landscape architecture'));A.equal(url.protocol,'https:');
 return {id,url:url.href,selectors};
});
process.stdout.write(JSON.stringify({schema:1,targets}));
