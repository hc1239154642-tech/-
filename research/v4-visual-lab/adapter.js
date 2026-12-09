(function(root){
'use strict';
const KAGI=Object.freeze({id:'v4-kagi',action:'https://kagi.com/reverse/upload',method:'post',enctype:'multipart/form-data',field:'file'});
const MAX=8*1024*1024; // local lab ceiling, not a provider claim
function requestFor(id){if(id!==KAGI.id)throw Error('未获准的实验适配器');return KAGI;}
function checkHeader(file,head){
 if(!file||!Number.isSafeInteger(file.size)||file.size<8||file.size>MAX)return {ok:false,code:'SIZE'};
 if(!(head instanceof Uint8Array)||head.length<8||head.length>file.size)return {ok:false,code:'HEADER'};
 const png=[137,80,78,71,13,10,26,10].every((x,i)=>head[i]===x);
 const jpg=head[0]===255&&head[1]===216&&head[2]===255;
 if(!(png&&file.type==='image/png'||jpg&&file.type==='image/jpeg'))return {ok:false,code:'FORMAT'};
 return {ok:true};
}
function canSubmit({selected,consent,headerResult,busy}){return selected===1&&consent===true&&headerResult?.ok===true&&busy===false;}
const api=Object.freeze({requestFor,checkHeader,canSubmit,MAX});
if(typeof module==='object'&&module.exports)module.exports=api;else root.V4VisualAdapter=api;
})(globalThis);
