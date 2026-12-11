'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const api=context.JingSouVisualEntry;
function input({kind='observed',files=[],disabled=false,capture=false,accept='image/*',extra={}}={}){
 const attrs={class:kind==='observed'?'CbirCore-FileInput':kind==='legacy'?'image-search__picker':'avatar-upload',id:kind==='legacy'?'image-search':'',name:'',accept,...extra};
 return {localName:'input',type:'file',accept,isConnected:true,disabled,files,labels:[],parentElement:null,form:null,
  getAttribute:k=>attrs[k]||null,hasAttribute:k=>k==='capture'?capture:Object.hasOwn(attrs,k)&&attrs[k]!==null,
  matches(selector){if(selector===':disabled,[capture],[aria-disabled=true]')return disabled||capture;if(selector==="input.CbirCore-FileInput[type=file]")return kind==='observed';if(selector==="input[type=file]#image-search.image-search__picker")return kind==='legacy';return false;},
  closest:()=>null,getRootNode:()=>({})};
}
function root(files=[],pathname='/images/',buttons=[]){return {location:{protocol:'https:',hostname:'yandex.kz',pathname},querySelectorAll(selector){if(selector==="input[type='file']"||selector==="input[type=file]")return files;if(selector==="button,[role='button'],a[role='button']")return buttons;return [];}};}
function camera(){return {localName:'button',isConnected:true,textContent:'',className:'HeaderDesktopActions-CbirButton',getAttribute:k=>k==='aria-label'?'Поиск по картинке':null,closest:()=>null,querySelector:()=>null,getBoundingClientRect:()=>({width:24,height:24}),getRootNode:()=>({})};}
let n=0;function check(name,fn){fn();console.log('PASS',++n,name);}
check('Images route selects observed CbirCore input only',()=>{const x=input(),page=root([x]);const hit=api.kzSurface(page,'yandex-kz-reverse-images');A.equal(hit.status,'input-ready');A.equal(hit.input,x);A.equal(api.scan('yandex-kz-reverse-images',page).status,'input-ready');A.equal(api.open('yandex-kz-reverse-images',page).reason,'KZ_RUNTIME_OWNS_ENTRY');});
check('legacy Images selector remains the exact fallback',()=>{const x=input({kind:'legacy'}),hit=api.kzSurface(root([x]),'yandex-kz-reverse-images');A.equal(hit.status,'input-ready');A.equal(hit.input,x);A.deepEqual(JSON.parse(JSON.stringify(hit.metrics.selectorEvidence)),{observed:0,legacy:1});});
check('duplicate Images inputs fail closed',()=>A.equal(api.kzSurface(root([input(),input({kind:'legacy'})]),'yandex-kz-reverse-images').status,'ambiguous'));
check('generic unrelated Images file input is never selected',()=>A.equal(api.kzSurface(root([input({kind:'other'})]),'yandex-kz-reverse-images').status,'not-found'));
check('disabled, capture and non-image Images controls fail closed',()=>{A.equal(api.kzSurface(root([input({disabled:true})]),'yandex-kz-reverse-images').status,'unsafe');A.equal(api.kzSurface(root([input({capture:true})]),'yandex-kz-reverse-images').status,'unsafe');A.equal(api.kzSurface(root([input({accept:'application/pdf'})]),'yandex-kz-reverse-images').status,'unsafe');});
check('already-populated Images input is busy and never reused',()=>A.equal(api.kzSurface(root([input({files:[{name:'existing.png'}]})]),'yandex-kz-reverse-images').status,'busy'));
check('Images engine rejects homepage and unrelated routes',()=>{A.equal(api.kzSurface(root([input()],'/'),'yandex-kz-reverse-images').status,'unsupported');A.equal(api.kzSurface(root([input()],'/search'),'yandex-kz-reverse-images').status,'unsupported');const wrong=root([input()]);wrong.location.hostname='yandex.com';A.equal(api.kzSurface(wrong,'yandex-kz-reverse-images').status,'unsupported');});
check('homepage camera is detected but never clicked by the extension',()=>{const b=camera(),page=root([],'/',[b]),hit=api.scan('yandex-kz',page),opened=api.open('yandex-kz',page);A.equal(hit.status,'button-ready');A.equal(hit.button,b);A.equal(opened.opened,false);A.equal(opened.reason,'KZ_NATIVE_PICKER_MANUAL_ONLY');});
check('homepage engine rejects Images path and Images engine never clicks a camera',()=>{const b=camera(),page=root([],'/images/',[b]);A.equal(api.scan('yandex-kz',page).status,'unsupported');A.equal(api.scan('yandex-kz-reverse-images',page).status,'not-found');});
console.log('TOTAL',n,'PASS; route-separated KZ selector contracts only, no live upload or Windows OS acceptance');
