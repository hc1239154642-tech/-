'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
require('../engines');
const oldRef='85bd38680dea2a73ff4135989fdccdd527f66be0';
function baseline(path,override){
 const text=process.env[override]?fs.readFileSync(process.env[override],'utf8'):cp.execFileSync('git',['show',oldRef+':'+path],{encoding:'utf8',maxBuffer:4*1024*1024});
 const context={URL,console,globalThis:{}};vm.runInNewContext(text,context);
 return path.includes('formal-bridge')?context.globalThis.JingSouLabBridge:context.globalThis.JingSouEngineCapabilities;
}
const oldBridge=baseline('visual-v4/formal-bridge.js','AD_OLD_BRIDGE');
const oldCaps=baseline('search-engine-capabilities.js','AD_OLD_CAPS');
const bridge=require('../visual-v4/formal-bridge'),caps=require('../search-engine-capabilities');
const manual=new Set(['yandex-ge','yandex-ge-images']),manualMode=new Set([...manual,'yandex-kz']),catalog=global.ENGINE_CATALOG;
const values={keyword:'景观 A&B',url:'https://example.org/a.png?sig=a%2B',file:'data:image/png;base64,iVBORw0KGgo='};
const expected=e=>manualMode.has(e.id)||e.id==='lianty'?null:e.category==='reverse'?(e.mode==='assist'||e.id==='yandex-kz-reverse-images'?'file':e.mode==='url'?'url':null):e.mode==='keyword'?'keyword':null;
let cases=0;
function defects(e,b,c){const errors=[];if(b.kind(e)!==expected(e))errors.push('mode');if(c.preflight(e).ok!==(!manual.has(e.id)&&e.id!=='lianty'))errors.push('preflight');return errors;}
function isolate(list,b,c){let probes=0;const visit=rows=>{probes++;if(!rows.some(e=>defects(e,b,c).length))return [];if(rows.length===1)return rows.map(e=>({id:e.id,defects:defects(e,b,c)}));const mid=rows.length>>1;return [...visit(rows.slice(0,mid)),...visit(rows.slice(mid))]};const failures=visit(list);return {probes,failures};}
A.equal(catalog.length,105);A.equal(new Set(catalog.map(x=>x.id)).size,105);
const before=isolate(catalog,oldBridge,oldCaps),after=isolate(catalog,bridge,caps);
A.deepEqual(before.failures.map(x=>x.id).sort(),[...manual,'yandex-kz','yandex-kz-reverse-images'].sort());A.deepEqual(after.failures,[]);
for(const e of catalog){
 const mode=expected(e);A.equal(bridge.kind(e),mode,e.id);A.equal(caps.preflight(e).ok,!manual.has(e.id)&&e.id!=='lianty',e.id);
 for(const type of ['keyword','url','file'])for(const consent of [true,false]){
  const request={engineId:e.id,mode:type,value:values[type],consent};cases++;
  if(consent&&type===mode)A.equal(bridge.request(e,request).type,type,e.id);
  else A.throws(()=>bridge.request(e,request),e.id);
 }
 if(e.id==='yandex-kz-reverse-images'){
  A.equal(bridge.kind(e),'file');A.equal(caps.preflight(e).ok,true);A.equal(e.mode,'url');
  const imageUrl=new URL(global.buildEngineUrl(e,values.url));
  A.equal(imageUrl.origin,'https://yandex.kz');A.equal(imageUrl.pathname,'/images/search');
  A.equal(imageUrl.searchParams.get('rpt'),'imageview');A.equal(imageUrl.searchParams.get('img_url'),values.url);
 }else if(manualMode.has(e.id)){
  A.equal(e.mode,'assist');A.equal(e.template,undefined);A.equal(global.buildEngineUrl(e,values.keyword),e.id==='yandex-kz'?'https://yandex.kz/?source=tabbar':'https://yandex.com.ge/');
  if(e.id==='yandex-kz')A.equal(caps.preflight(e).ok,true);else A.equal(caps.preflight(e).code,'YANDEX_GE_MANUAL_ENTRY_ONLY');
 }else{A.equal(bridge.kind(e),oldBridge.kind(e),e.id);A.deepEqual(JSON.parse(JSON.stringify(caps.preflight(e))),JSON.parse(JSON.stringify(oldCaps.preflight(e))),e.id);}
}
const injected=isolate(catalog,{kind:e=>e.id==='yandex-ge'?'file':bridge.kind(e)},caps);A.deepEqual(injected.failures,[{id:'yandex-ge',defects:['mode']}]);
console.log(JSON.stringify({engines:catalog.length,requestCases:cases,before,after,faultInjection:injected},null,2));
