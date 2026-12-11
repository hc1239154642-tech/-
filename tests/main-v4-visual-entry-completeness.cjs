'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const api=context.JingSouVisualEntry;
function input({name='',parentClass='',hidden=false}={}){
 const attrs={name,id:'',class:'',accept:'image/*'};
 const parent=parentClass?{id:'',className:parentClass,parentElement:null,getAttribute:k=>k==='class'?parentClass:null,getRootNode:()=>({})}:null;
 return {localName:'input',type:'file',name,id:'',className:'',accept:'image/*',files:[],disabled:false,isConnected:true,hidden,parentElement:parent,form:null,
 getAttribute:k=>attrs[k]??null,hasAttribute:k=>k==='capture'?false:Object.hasOwn(attrs,k),matches:()=>false,closest:()=>null,getRootNode:()=>({})};
}
function page(files=[]){return {location:{protocol:'https:',hostname:'lens.google.com',pathname:'/'},querySelectorAll(selector){if(selector==="input[type='file']")return files;if(selector==='iframe'||selector==='*')return [];return [];},querySelector:()=>null};}
const overflow=Array.from({length:221},(_,i)=>input({name:i===0||i===220?'encoded_image':'unrelated_'+i}));
const incomplete=api.scan('google-lens',page(overflow));
A.equal(incomplete.status,'incomplete');A.equal(incomplete.metrics.probeComplete,false);
A.ok(incomplete.metrics.truncationReasons.includes('root-selector-limit'));A.equal(incomplete.input,undefined);
const hidden=input({name:'encoded_image',hidden:true}),hiddenHit=api.scan('google-lens',page([hidden]));
A.equal(hiddenHit.status,'input-ready');A.equal(hiddenHit.input,hidden);
A.equal(api.safeFileInput(input({parentClass:'interface'})),true);
A.equal(api.safeFileInput(input({parentClass:'surface'})),true);
A.equal(api.safeFileInput(input({parentClass:'face-upload'})),false);
A.equal(api.safeFileInput(input({parentClass:'avatar-upload'})),false);
A.equal(api.safeFileInput(input({parentClass:'profile-photo'})),false);
console.log('TOTAL 9 PASS; incomplete probe fail-closed, hidden input compatibility and negative boundaries');
