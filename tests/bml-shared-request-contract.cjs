'use strict';
const A=require('node:assert/strict'),B=require('../bookmark-import'),G=require('../keyword-result-route-guard');
require('../engines');
let passed=0,failed=0;function t(name,fn){try{fn();passed++;console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e.message)}}
const scope='www.example.com/design/';
const scoped={id:'custom-scope',category:'keyword',mode:'keyword',template:B.googleSiteTemplate(scope),discovery:{source:'google-site-fallback',scope}};
const imported={id:'custom-form',category:'keyword',mode:'keyword',template:'https://example.com/find?term={query}',discovery:{source:'learned-form-get'}};
const query='景观 a&b=+/#%';
function rejected(e,q=query){A.throws(()=>buildEngineUrl(e,q));A.equal(G.retryUrl(e,q,0),null);A.equal(G.check(e,'https://example.com/find?term='+encodeURIComponent(q),q).valid,false)}
t('scope metadata mismatch refused before dispatch/retry',()=>rejected({...scoped,discovery:{...scoped.discovery,scope:'other.example.com'}}));
t('scope template mismatch refused before dispatch/retry',()=>rejected({...scoped,template:'https://www.google.com/search?q={query}'}));
t('foreign scope template refused before dispatch/retry',()=>rejected({...scoped,template:scoped.template.replace('www.google.com','other.example.com')}));
t('extra scope URL parameters refused before dispatch/retry',()=>rejected({...scoped,template:scoped.template+'&as_dt=e'}));
t('scoped dot path is rejected',()=>{let s='www.example.com/a/%2e%2e/';rejected({...scoped,template:'https://www.google.com/search?tbm=isch&q='+encodeURIComponent('site:'+s+' ')+'{query}',discovery:{source:'google-site-fallback',scope:s}})});
t('valid scoped keyword keeps punctuation, exact scope, retry',()=>{let u=buildEngineUrl(scoped,query);A.equal(new URL(u).searchParams.get('q'),'site:'+scope+' '+query);A.equal(G.check(scoped,u,query).valid,true);A.equal(G.retryUrl(scoped,query,0),u);A.equal(G.check(scoped,u+'&x=1',query).valid,false)});
t('guarded contract cannot be downgraded via assist mode',()=>rejected({...imported,mode:'assist',home:'https://other.example.com/'}));
t('guarded contract rejects credential parameter at dispatch',()=>{for(const k of ['token','api_key','session_id','auth','%74oken'])rejected({...imported,template:`https://example.com/find?term={query}&${k}=fixture`})});
t('guarded contract rejects unknown placeholder, including encoded',()=>{for(const x of ['{other}','%7Bother%7D'])rejected({...imported,template:'https://example.com/find?term={query}&lang='+x})});
t('learned form admits exact public fixed options but rejects unknown or private parameters',()=>{const e={...imported,template:imported.template+'&lang=zh'};const u=buildEngineUrl(e,query);A.equal(new URL(u).searchParams.get('lang'),'zh');A.equal(G.check(e,u,query).valid,true);A.equal(G.check(e,u.replace('lang=zh','lang=en'),query).valid,false);A.equal(G.retryUrl(e,query,0),u);for(const x of ['x=y','token=secret','lang=zh&lang=en'])rejected({...imported,template:imported.template+'&'+x})});
t('normal imported GET with author remains accepted',()=>{const e={...imported,discovery:{source:'contextsearch-get'},template:imported.template+'&author=smith'};let u=buildEngineUrl(e,query);A.equal(new URL(u).searchParams.get('author'),'smith');A.equal(G.check(e,u,query).valid,true);A.equal(G.retryUrl(e,query,0),u)});
t('valid learned GET exact route and retry',()=>{let u=buildEngineUrl(imported,query);A.equal(G.check(imported,u,query).valid,true);A.equal(G.retryUrl(imported,query,0),u)});
t('all five guarded sources preserve supported query and reject invalid modes',()=>{for(const source of ['contextsearch-get','opensearch-get','learned-form-get','imu-domain-r5','google-site-fallback']){const e=source==='google-site-fallback'?scoped:{...imported,discovery:{source}};for(const q of ['景观','日本 庭院','a&b=+/#%']){const u=buildEngineUrl(e,q);A.equal(G.check(e,u,q).valid,true);A.equal(G.retryUrl(e,q,0),u)}for(const mode of ['assist','url'])rejected({...e,mode,home:'https://other.example.com/'})}});
t('worker-like VM without CommonJS uses shared validator and fails closed without it',()=>{const vm=require('node:vm'),fs=require('node:fs'),ctx=vm.createContext({URL,console});for(const p of ['engines.js','keyword-result-route-guard.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);A.throws(()=>ctx.buildEngineUrl(scoped,query));vm.runInContext(fs.readFileSync('bookmark-import.js','utf8'),ctx);A.equal(ctx.buildEngineUrl(scoped,query),buildEngineUrl(scoped,query));A.equal(ctx.JingSouKeywordRouteGuard.check(scoped,ctx.buildEngineUrl(scoped,query),query).valid,true)});
console.log('TOTAL',passed,'PASS',failed,'FAIL');if(failed)process.exitCode=1;
