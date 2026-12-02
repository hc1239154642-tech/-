'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
vm.runInContext(fs.readFileSync('adapters/result-rules.js','utf8'),ctx,{filename:'adapters/result-rules.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
const resolve=ctx.JingSouResolveResultRule;
A.ok(Array.isArray(catalog));A.equal(typeof build,'function');A.equal(typeof resolve,'function');
const selectors={
 swisscows:['.container'],
 paulgo:['.result','.result-default','.category-general','.result_inner'],
 naver:['.sds-comps-inline-layout','.sds-comps-horizontal-layout','.sds-comps-full-layout','.sds-comps-base-layout','.sds-comps-vertical-layout','.item','.desktop_mode'],
 flickr:['.view','.requiredToShowOnServer','.main']
};
const targets=Object.entries(selectors).map(([id,selectors])=>{
 const row=catalog.find(x=>x.id===id);A.ok(row,'missing '+id);
 A.equal(row.mode,'keyword',id+' must remain keyword submission mode');
 A.equal(resolve(id),null,id+' already has a site-specific parser');
 const url=new URL(build(row,'landscape architecture'));A.equal(url.protocol,'https:');
 return {id,url:url.href,selectors};
});
process.stdout.write(JSON.stringify({schema:1,targets}));
