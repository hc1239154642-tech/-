'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const QUERY='landscape architecture',IDS=['3d66','jjkjnet','znzmo-picture'];
const ctx=vm.createContext({URL,console});vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const catalog=ctx.ENGINE_CATALOG||ctx.globalThis?.ENGINE_CATALOG,build=ctx.buildEngineUrl||ctx.globalThis?.buildEngineUrl;
A.ok(Array.isArray(catalog),'ENGINE_CATALOG unavailable');A.equal(typeof build,'function','buildEngineUrl unavailable');
const byId=id=>{const row=catalog.find(x=>x.id===id);A.ok(row,'missing catalog engine '+id);A.equal(row.mode,'keyword');if(IDS.includes(id))A.equal(row.category,'design');return row;};
const naver=new URL(build(byId('naver'),QUERY));A.equal(naver.hostname,'search.naver.com');A.equal(naver.pathname,'/search.naver');naver.searchParams.set('where','image');
const swisscows=new URL('https://swisscows.com/en/images?query='+encodeURIComponent(QUERY));
const targets=[
 {id:'naver-image-route',name:'Naver Images route candidate',url:naver.href,origin:naver.origin,path:naver.pathname},
 {id:'swisscows-image-route',name:'Swisscows Images navigation route candidate',url:swisscows.href,origin:swisscows.origin,path:swisscows.pathname},
 ...IDS.map(id=>{const row=byId(id),u=new URL(build(row,QUERY));return{id,name:String(row.name||id),url:u.href,origin:u.origin,path:u.pathname};})
];
process.stdout.write(JSON.stringify({schema:1,queryLabel:'neutral-english-keyword',targets}));
