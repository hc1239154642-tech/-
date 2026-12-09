/* Region-specific Google Lens landing URL policy. Static routing only. */
(function(root){
'use strict';
const HOSTS=Object.freeze({'google-lens':'www.google.com','google-lens-hk':'www.google.com.hk','google-lens-jp':'www.google.co.jp','google-lens-uk':'www.google.co.uk','google-lens-de':'www.google.de','google-lens-fr':'www.google.fr','google-lens-ca':'www.google.ca','google-lens-au':'www.google.com.au'});
function home(engine){
 if(!engine||typeof engine.id!=='string'||!Object.hasOwn(HOSTS,engine.id))return '';
 let url;try{url=new URL('https://'+HOSTS[engine.id]+'/');}catch{return '';}
 try{const template=new URL(engine.template);for(const key of ['hl','gl']){const value=template.searchParams.get(key);if(value)url.searchParams.set(key,value);}}catch{return '';}
 return url.href;
}
const api=Object.freeze({HOSTS,home});
if(typeof module==='object'&&module.exports)module.exports=api;else root.JingSouGoogleRegionPolicy=api;
})(globalThis);
