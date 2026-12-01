'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);
vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const api=context.JingSouVisualEntry;
function input({kind='observed',files=[],disabled=false,capture=false,accept='image/*',extra={}}={}){
 const attrs={class:kind==='observed'?'CbirCore-FileInput':kind==='legacy'?'image-search__picker':'avatar-upload',
  id:kind==='legacy'?'image-search':'',name:'',accept,...extra};
 return {localName:'input',type:'file',accept,isConnected:true,disabled,files,labels:[],parentElement:null,form:null,
  getAttribute:k=>attrs[k]||null,
  hasAttribute:k=>k==='capture'?capture:Object.hasOwn(attrs,k)&&attrs[k]!==null,
  matches(selector){
   if(selector===':disabled,[capture],[aria-disabled=true]')return disabled||capture;
   if(selector==="input.CbirCore-FileInput[type=file]")return kind==='observed';
   if(selector==="input[type=file]#image-search.image-search__picker")return kind==='legacy';
   return false;
  },
  closest:()=>null,getRootNode:()=>({})};
}
function root(files=[],pathname='/images'){
 return {location:{protocol:'https:',hostname:'yandex.kz',pathname},querySelectorAll(selector){
  if(selector==="input[type='file']"||selector==="input[type=file]")return files;
  return [];
 }};
}
let n=0;function check(name,fn){fn();console.log('PASS',++n,name);}
check('observed CbirCore KZ input is selected',()=>{
 const x=input();const page=root([x]);const hit=api.kzSurface(page);A.equal(hit.status,'input-ready');A.equal(hit.input,x);A.deepEqual(JSON.parse(JSON.stringify(hit.metrics.selectorEvidence)),{observed:1,legacy:0});const routed=api.scan('yandex-kz',page);A.equal(routed.status,'input-ready');A.equal(routed.input,x);
});
check('legacy KZ selector remains a fallback',()=>{
 const x=input({kind:'legacy'});const hit=api.kzSurface(root([x]));A.equal(hit.status,'input-ready');A.equal(hit.input,x);A.deepEqual(JSON.parse(JSON.stringify(hit.metrics.selectorEvidence)),{observed:0,legacy:1});
});
check('observed selector takes no precedence when duplicate eligible controls exist',()=>{
 const a=input(),b=input({kind:'legacy'});A.equal(api.kzSurface(root([a,b])).status,'ambiguous');
});
check('generic unrelated file input is never selected',()=>{
 const x=input({kind:'other'});const hit=api.kzSurface(root([x]));A.equal(hit.status,'not-found');A.equal(hit.input,undefined);
});
check('disabled, capture and non-image controls fail closed',()=>{
 A.equal(api.kzSurface(root([input({disabled:true})])).status,'unsafe');
 A.equal(api.kzSurface(root([input({capture:true})])).status,'unsafe');
 A.equal(api.kzSurface(root([input({kind:'observed',accept:'application/pdf'})])).status,'unsafe');
});
check('already-populated input is busy and is never reused',()=>{
 const x=input({files:[{name:'existing.png'}]});const hit=api.kzSurface(root([x]));A.equal(hit.status,'busy');A.equal(hit.input,x);
});
check('wrong route and host cannot select the observed control',()=>{
 const x=input();A.equal(api.kzSurface(root([x],'/search')).status,'unsupported');
 const wrong=root([x]);wrong.location.hostname='yandex.com';A.equal(api.kzSurface(wrong).status,'unsupported');
});
console.log('TOTAL',n,'PASS; selector/runtime contract fixtures only, not live upload acceptance');
