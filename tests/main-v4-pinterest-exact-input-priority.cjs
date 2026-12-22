'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../adapters/visual-entry.js');
function inp(o={}){const a={id:o.id===undefined?'lens-file-upload':o.id,'data-test-id':o.testId||'',accept:o.accept||'image/png'};return {localName:'input',type:'file',disabled:!!o.disabled,isConnected:true,files:o.files||[],labels:[],parentElement:{id:o.parentId||'',className:'',getAttribute:()=>null},getAttribute:k=>a[k]??null,hasAttribute:k=>k==='capture'&&!!o.capture,closest:s=>o.hidden&&/\[hidden\]|\[inert\]|aria-hidden/.test(s)?{}:null,getBoundingClientRect:()=>o.hidden?{width:0,height:0}:{width:42,height:24}};}
function root(host,path,items=[],body=''){return {location:new URL('https://'+host+path),body:{innerText:body},querySelectorAll(s){if(s==="input[type='file']")return items;if(s==="input#lens-file-upload[type=file],input[data-test-id='lens-file-upload'][type=file]")return items.filter(n=>n.getAttribute('id')==='lens-file-upload'||n.getAttribute('data-test-id')==='lens-file-upload');return [];}};}
const regions=[['pinterest-lens','in.pinterest.com','/lens-search/'],['pinterest-lens-us','www.pinterest.com','/lens-search/'],['pinterest-lens-uk','uk.pinterest.com','/lens-search/'],['pinterest-lens-de','de.pinterest.com','/de/lens-search/'],['pinterest-lens-fr','fr.pinterest.com','/fr/lens-search/'],['pinterest-lens-jp','jp.pinterest.com','/jp/lens-search/']];
test('Pinterest Lens exact input priority across six supported regional hosts',()=>{for(const [id,host,path] of regions)for(const exact of [inp(),inp({id:'',testId:'lens-file-upload'})])for(const items of [[inp({id:'avatar-upload',testId:'profile-image'}),exact],[exact,inp({id:'avatar-upload',testId:'profile-image'})]]){const hit=V.scan(id,root(host,path,items));A.equal(hit.status,'input-ready',id+' '+host);A.equal(hit.input,exact);}});
test('Pinterest duplicate exact inputs fail closed; hidden duplicate does not defeat one visible input',()=>{const a=inp(),b=inp({id:'',testId:'lens-file-upload'});A.equal(V.scan('pinterest-lens',root('in.pinterest.com','/lens-search/',[a,b])).status,'ambiguous');const hidden=inp({hidden:true}),visible=inp({id:'',testId:'lens-file-upload'}),hit=V.scan('pinterest-lens',root('in.pinterest.com','/lens-search/',[hidden,visible]));A.equal(hit.status,'input-ready');A.equal(hit.input,visible);});
test('Pinterest exact identity rejects disabled, capture, profile and non-image controls',()=>{for(const bad of [inp({disabled:true}),inp({capture:true}),inp({parentId:'profile-avatar'}),inp({accept:'application/pdf'}),inp({accept:'video/*'})])A.notEqual(V.scan('pinterest-lens',root('in.pinterest.com','/lens-search/',[bad])).status,'input-ready');});
test('Pinterest Lens busy and unsupported routes are never reported ready',()=>{A.equal(V.scan('pinterest-lens',root('in.pinterest.com','/lens-search/',[inp({files:[{name:'x.png'}]})])).status,'busy');A.equal(V.scan('pinterest-lens',root('in.pinterest.com','/lens-search/',[inp()],'正在上传图片')).status,'busy');A.equal(V.scan('pinterest-lens',root('evil.example','/lens-search/',[inp()])).status,'unsupported');A.equal(V.scan('pinterest-lens',root('in.pinterest.com','/search/pins/',[inp()])).status,'unsupported');A.equal(V.scan('pinterest-lens',{...root('in.pinterest.com','/lens-search/',[inp()]),location:new URL('http://in.pinterest.com/lens-search/')}).status,'unsupported');A.equal(V.scan('pinterest-lens',root('in.pinterest.com','/login/',[inp()])).status,'login');});

test('Pinterest upload transition latches one entry click and never replays after panel or handoff',()=>{
 let step=V.pinterestDecision('idle',{status:'button-ready',entry:'camera'});
 A.deepEqual(step,{state:'camera',action:'click'});
 step=V.pinterestDecision(step.state,{status:'button-ready',entry:'camera'});
 A.deepEqual(step,{state:'camera',action:'wait'});
 step=V.pinterestDecision(step.state,{status:'panel-open'});
 A.deepEqual(step,{state:'camera',action:'wait'}); // panel observation does not clear the one-click latch
 step=V.pinterestDecision(step.state,{status:'button-ready',entry:'red'});
 A.deepEqual(step,{state:'camera',action:'wait'}); // a second entry control cannot trigger another click
 step=V.pinterestDecision(step.state,{status:'input-ready'});
 A.deepEqual(step,{state:'submitted',action:'upload'});
 A.deepEqual(V.pinterestDecision(step.state,{status:'input-ready'}),{state:'submitted',action:'stop'});
 for(const status of ['busy','login','unsupported'])
  A.deepEqual(V.pinterestDecision('idle',{status}),{state:'stopped',action:'stop'});
 A.deepEqual(V.pinterestDecision('idle',{status:'button-ready',entry:'red'}),{state:'red',action:'click'});
 A.deepEqual(V.pinterestDecision('red',{status:'button-ready',entry:'red'}),{state:'red',action:'wait'});
});
