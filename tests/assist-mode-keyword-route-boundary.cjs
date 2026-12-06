'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({URL,console});
vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx,{filename:'engines.js'});
const Guard=require('../keyword-result-route-guard.js');
const catalog=vm.runInContext('ENGINE_CATALOG',ctx);
const legacy=fs.readFileSync('tests/legacy-alpha3/legacy.cjs','utf8');
A.match(legacy,/kw=cat\.filter\(e=>e\.category!=='reverse'&&e\.mode==='keyword'\)/);
A.match(legacy,/assist-route/);
A.match(legacy,/process\.env\.BUGCHAIN_DIR/);
const engine=catalog.find(x=>x.id==='yandex-ge-images');
A.ok(engine,'Yandex Georgia keyword assist record exists');
A.equal(engine.category,'keyword');
A.equal(engine.mode,'assist');
A.equal(engine.template,undefined);
A.equal(ctx.buildEngineUrl(engine,'景观 PPT'),engine.home);
const rejected=Guard.check(engine,ctx.buildEngineUrl(engine,'景观 PPT'),'景观 PPT');
A.equal(rejected.applicable,true);
A.equal(rejected.valid,false);
A.equal(rejected.reason,'BAD_ENGINE_TEMPLATE');
const formal=catalog.filter(x=>x.category!=='reverse'&&x.mode==='keyword');
A.ok(formal.length>0);
for(const row of formal){
 A.equal(typeof row.template,'string','formal keyword engine requires an explicit template: '+row.id);
 for(const query of ['景观 PPT','a&b=+/#%','日本 庭院']){
  const url=ctx.buildEngineUrl(row,query);
  A.equal(new URL(url).protocol,'https:',row.id);
  const result=Guard.check(row,url,query);
  A.equal(result.valid,true,row.id+': '+JSON.stringify(result));
 }
}
console.log('PASS Yandex Georgia remains manual-only; assist records are excluded from executable keyword-template validation');
console.log('PASS',formal.length,'formal keyword engines pass three encoded-query route checks');
console.log('PASS assist-mode keyword route boundary and formal keyword URL checks complete');
