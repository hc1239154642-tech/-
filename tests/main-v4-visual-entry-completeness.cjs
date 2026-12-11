'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const api=context.JingSouVisualEntry;
function input({name='encoded_image',parentClass='',hidden=false,disabled=false,capture=false,files=[]}={}){
 const attrs={name,id:'',class:'',accept:'image/*'};
 const parent=parentClass?{id:'',className:parentClass,parentElement:null,getAttribute:k=>k==='class'?parentClass:null,getRootNode:()=>({})}:null;
 return {localName:'input',type:'file',name,id:'',className:'',accept:'image/*',files,disabled,isConnected:true,hidden,parentElement:parent,form:null,
  getAttribute:k=>attrs[k]??null,hasAttribute:k=>k==='capture'?capture:Object.hasOwn(attrs,k),
  matches:s=>s===':disabled,[capture],[aria-disabled=true]'?(disabled||capture):false,
  closest:()=>null,getRootNode:()=>({})};
}
function page(files=[],nodes=[]){return {location:{protocol:'https:',hostname:'lens.google.com',pathname:'/'},
 querySelectorAll(selector){if(selector==="input[type='file']")return files;if(selector==='iframe')return [];if(selector==='*')return nodes;return [];},querySelector:()=>null};}
const one=input(),unique=api.scan('google-lens',page([one]));
A.equal(unique.status,'input-ready');A.equal(unique.input,one);
A.equal(api.scan('google-lens',page([input(),input()])).status,'ambiguous');
const overflow=Array.from({length:221},(_,i)=>input({name:i===0||i===220?'encoded_image':'unrelated_'+i}));
const incomplete=api.scan('google-lens',page(overflow));
A.equal(incomplete.status,'incomplete');A.equal(incomplete.metrics.probeComplete,false);
A.ok(incomplete.metrics.truncationReasons.includes('root-selector-limit'));A.equal(incomplete.input,undefined);
const shadowRoots=Array.from({length:17},()=>({querySelectorAll:()=>[]}));
const shadowIncomplete=api.scan('google-lens',page([] ,shadowRoots.map(shadowRoot=>({shadowRoot}))));
A.equal(shadowIncomplete.status,'incomplete');A.ok(shadowIncomplete.metrics.truncationReasons.includes('scope-limit'));
const nodeIncomplete=api.scan('google-lens',page([] ,Array.from({length:2501},()=>({}))));
A.equal(nodeIncomplete.status,'incomplete');A.ok(nodeIncomplete.metrics.truncationReasons.includes('scope-scan-limit'));
const hidden=input({hidden:true}),hiddenHit=api.scan('google-lens',page([hidden]));
A.equal(hiddenHit.status,'input-ready');A.equal(hiddenHit.input,hidden);
A.equal(api.scan('google-lens',page([input({files:[{name:'existing.png'}]})])).status,'busy');
A.equal(api.scan('google-lens',page([input({disabled:true})])).status,'unsafe');
A.equal(api.scan('google-lens',page([input({capture:true})])).status,'unsafe');
for(const token of ['face-upload','avatar-image-upload','profile-photo','create-pin-image-upload','attachment','login','登录'])A.equal(api.safeFileInput(input({parentClass:token})),false,token);
for(const token of ['interface-upload','surface-cbir-input'])A.equal(api.safeFileInput(input({parentClass:token})),true,token);
console.log('PASS; complete/ambiguous/truncated, hidden/busy/disabled/capture and negative boundaries');
