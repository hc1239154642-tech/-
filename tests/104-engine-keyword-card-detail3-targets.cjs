'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const IDS=['paulgo','flickr'],QUERY='landscape architecture';
const SELECTORS={
 paulgo:['.result','.result-default','.category-general','.result_inner','.thumbnail_link','.url_header'],
 flickr:['.photo-list-photo-view','.photo-list-photo-container','.view','.main']
};
const EXPECTED={
 paulgo:{host:'paulgo.io',path:'/search',query:{q:QUERY}},
 flickr:{host:'www.flickr.com',path:'/search/',query:{text:QUERY}}
};
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG;
const build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');A.equal(typeof build,'function');
const rows=IDS.map(id=>{
 const engine=catalog.find(x=>x.id===id);A.ok(engine,'missing '+id);
 A.equal(engine.category,'keyword',id+' category');A.equal(engine.mode,'keyword',id+' mode');
 const u=new URL(build(engine,QUERY)),expected=EXPECTED[id];
 A.equal(u.protocol,'https:');A.equal(u.hostname,expected.host);A.equal(u.pathname,expected.path);
 A.equal(u.username,'');A.equal(u.password,'');A.equal(u.port,'');A.equal(u.hash,'');
 A.deepEqual(Object.fromEntries(u.searchParams.entries()),expected.query);
 return{id,name:String(engine.name||id),url:u.href,origin:u.origin,path:u.pathname,selectors:SELECTORS[id]};
});
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets:rows}));
