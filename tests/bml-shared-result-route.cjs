'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../engines');const G=require('../keyword-result-route-guard');
const src=fs.readFileSync(process.env.JINGSOU_TEST_SOURCE||'background.js','utf8');
const ctx=vm.createContext({URL,JingSouKeywordRouteGuard:G});
vm.runInContext(src.slice(src.indexOf('function isExistingEngineResultRoute('),src.indexOf('const recoveryGuard =')),ctx);
let pass=0,fail=0;const t=(name,fn)=>{try{fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}};
const engines=global.ENGINE_CATALOG.filter(e=>e.category!=='reverse'&&e.mode==='keyword');
for(const e of global.ENGINE_CATALOG.filter(e=>e.category!=='reverse'&&e.mode==='assist'))t(e.id+' manual-only entry cannot count as formal query result',()=>{A.equal(buildEngineUrl(e,'oak'),e.home);A.equal(G.check(e,e.home,'oak').valid,false);});
for(const e of engines){const q='景观 a&b=+/#%',u=new URL(buildEngineUrl(e,q));t(e.id+' configured query roundtrip',()=>A.equal(G.check(e,u.href,q).valid,true));t(e.id+' same-host unrelated route rejected',()=>{const bad=new URL(u);bad.pathname='/account';if(e.id==='jjkjnet')bad.pathname='/account/'+encodeURIComponent(q);A.equal(G.check(e,bad.href,q).valid,false)});t(e.id+' credentials and port refused',()=>{const bad=new URL(u);bad.username='fixture';A.equal(G.check(e,bad.href,q).valid,false);bad.username='';bad.port='8443';A.equal(G.check(e,bad.href,q).valid,false)});}
const engine=id=>engines.find(e=>e.id===id);
for(const id of ['google-images','yandex-images','flickr','pinterest','bing-images','baidu-images']){const e=engine(id),u=new URL(buildEngineUrl(e,'oak')),k=[...u.searchParams].find(([,v])=>v==='oak')[0];t(id+' duplicate query rejected',()=>{u.searchParams.append(k,'pine');A.equal(G.check(e,u.href,'oak').valid,false)});}
const e=engine('flickr');t('recovery accepts configured route and rejects unrelated, wrong query and blank query',()=>{const u=buildEngineUrl(e,'oak');A.equal(ctx.isExistingEngineResultRoute(e,u,'oak'),true);A.equal(ctx.isExistingEngineResultRoute(e,u,'pine'),false);A.equal(ctx.isExistingEngineResultRoute(e,'https://www.flickr.com/search/account?text=oak','oak'),false);A.equal(ctx.isExistingEngineResultRoute(e,'https://www.flickr.com/search/?text='),false);});
t('non-query fixed parameters and legitimate pagination remain compatible',()=>{const e=engine('google-images');A.equal(G.check(e,buildEngineUrl(e,'oak')+'&start=20','oak').valid,true);A.equal(G.check(e,'https://www.google.com/search?udm=2&q=oak','oak').valid,true);});
t('Pinterest regional redirect preserved but nested account route rejected',()=>{const e=engine('pinterest');A.equal(G.check(e,'https://www.pinterest.com/search/pins/?q=oak','oak').valid,true);A.equal(G.check(e,'https://www.pinterest.com/search/pins/account?q=oak','oak').valid,false);});
console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
