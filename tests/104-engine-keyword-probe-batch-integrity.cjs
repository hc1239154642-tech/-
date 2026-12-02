'use strict';
const A=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),vm=require('node:vm');
const first=['mungfali','xiaohongshu','huaban','wechat-search','yahoo-web'];
const scripts=[
 'tests/104-engine-keyword-result-probe-targets.cjs',
 'tests/104-engine-keyword-result-probe-batch4-targets.cjs',
 'tests/104-engine-keyword-result-probe-batch5-targets.cjs',
 'tests/104-engine-keyword-result-probe-batch6-targets.cjs'
];
const batches=[first,...scripts.map(path=>JSON.parse(cp.execFileSync('node',[path],{encoding:'utf8'})).targets.map(x=>x.id))];
const ids=batches.flat();
const expected=[
 'mungfali','xiaohongshu','huaban','wechat-search','yahoo-web',
 'startpage','dogpile','qwant','oscobo','gibiru',
 'swisscows','yahoo-tw','searxng-leptons','paulgo','naver',
 'duckduckgo-images','flickr','yahoo-hk','3d66','jjkjnet',
 'znzmo-3d','znzmo-su','znzmo-cad','znzmo-picture'
];
A.equal(ids.length,24,'all generic fallback gaps must be assigned to probe batches');
A.equal(new Set(ids).size,24,'probe batches must not overlap');
A.deepEqual([...ids].sort(),[...expected].sort(),'probe batches must cover the exact static generic-fallback gap set');
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
vm.runInContext(fs.readFileSync('adapters/result-rules.js','utf8'),ctx,{filename:'adapters/result-rules.js'});
for(const id of ids){
 const row=ctx.ENGINE_CATALOG.find(x=>x.id===id);
 A.ok(row,'missing production engine '+id);
 A.equal(row.mode,'keyword',id+' is not keyword mode');
 // Keyword submission mode is the behavior gate; design-category engines can still use keyword search.
 A.equal(ctx.JingSouResolveResultRule(id),null,id+' no longer needs generic-fallback probing');
}
console.log('PASS all 24 generic keyword fallback gaps assigned once across five batches; no parser promotion');
