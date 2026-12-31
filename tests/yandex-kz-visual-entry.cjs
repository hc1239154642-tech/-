'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const api=context.JingSouVisualEntry;
function input({kind='observed',files=[],disabled=false,ancestorDisabled=false,capture=false,accept='image/*',extra={}}={}){
 const attrs={class:kind==='observed'?'CbirCore-FileInput':kind==='legacy'?'image-search__picker':'avatar-upload',id:kind==='legacy'?'image-search':'',name:'',accept,...extra};
 return {localName:'input',type:'file',accept,isConnected:true,disabled,files,labels:[],parentElement:null,form:null,
  getAttribute:k=>attrs[k]||null,hasAttribute:k=>k==='capture'?capture:Object.hasOwn(attrs,k)&&attrs[k]!==null,
  matches(selector){if(selector===':disabled')return this.disabled||ancestorDisabled;if(selector==='[capture]')return capture;if(selector==='[aria-disabled=true]')return !!attrs['aria-disabled'];if(selector===':disabled,[capture],[aria-disabled=true]')return this.disabled||ancestorDisabled||capture||!!attrs['aria-disabled'];if(selector==="input.CbirCore-FileInput[type=file]")return kind==='observed';if(selector==="input[type=file]#image-search.image-search__picker")return kind==='legacy';return false;},
  closest:()=>null,getRootNode:()=>({})};
}
function panel(){
 return {localName:'div',className:'CbirPanel-FileControls',isConnected:true,
  getAttribute:k=>k==='class'?'CbirPanel-FileControls':null,
  getBoundingClientRect:()=>({width:600,height:300}),closest:()=>null,querySelectorAll:()=>[]};
}
function camera(expanded='false'){
 const attrs={class:'HeaderDesktopActions-CbirButton','aria-label':'Поиск по картинке','aria-haspopup':'dialog','aria-expanded':expanded};
 return {localName:'button',isConnected:true,textContent:'',className:attrs.class,disabled:false,
  getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k),
  closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  getBoundingClientRect:()=>({width:24,height:24}),getRootNode:()=>({})};
}
function genericCamera(){
 return {localName:'button',isConnected:true,textContent:'camera',className:'generic-camera',disabled:false,
  getAttribute:k=>k==='aria-label'?'camera':null,closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  getBoundingClientRect:()=>({width:24,height:24}),getRootNode:()=>({})};
}
function root(files=[],pathname='/images/',buttons=[],panels=[],nodeCount=0){
 return {location:{protocol:'https:',hostname:'yandex.kz',origin:'https://yandex.kz',pathname},
  querySelectorAll(selector){
   if(selector==="input[type='file']"||selector==="input[type=file]")return files;
   if(selector==="input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker")return files.filter(n=>n.matches("input.CbirCore-FileInput[type=file]")||n.matches("input[type=file]#image-search.image-search__picker"));
   if(selector==='.CbirPanel-FileControls'||selector==="[class*='CbirPanel-FileControls']")return panels;
   if(selector==='button.HeaderDesktopActions-CbirButton[aria-label="Поиск по картинке"][aria-haspopup="dialog"]')return buttons.filter(n=>n.getAttribute('class')==='HeaderDesktopActions-CbirButton'&&n.getAttribute('aria-label')==='Поиск по картинке'&&n.getAttribute('aria-haspopup')==='dialog');
   if(selector==="label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']")return [];
   if(selector==='button,[role=button],a[role=button]')return buttons;
   if(selector==='*')return Array.from({length:nodeCount},()=>({shadowRoot:null}));
   if(selector==='iframe')return [];
   return [];
  },querySelector:()=>null};
}
let n=0;function check(name,fn){fn();console.log('PASS',++n,name);}
check('closed Images surface clicks the exact dialog button instead of a pre-mounted exact input',()=>{
 const x=input(),b=camera(),page=root([x],'/images/',[b]);
 const hit=api.kzSurface(page,'yandex-kz');
 A.equal(hit.status,'button-ready');A.equal(hit.button,b);A.equal(hit.input,undefined);
 A.equal(api.scan('yandex-kz',page).status,'button-ready');
 A.equal(api.open('yandex-kz',page).reason,'KZ_RUNTIME_OWNS_ENTRY');
});
check('legacy exact input is also gated by the visible panel',()=>{
 const x=input({kind:'legacy'}),b=camera();
 A.equal(api.kzSurface(root([x],'/images/',[b]),'yandex-kz').status,'button-ready');
});
check('visible CbirPanel accepts the exact observed CbirCore input',()=>{
 const x=input(),p=panel(),page=root([x],'/images/',[camera()],[p]);
 const hit=api.kzSurface(page,'yandex-kz');A.equal(hit.status,'input-ready');A.equal(hit.input,x);
});
check('visible CbirPanel accepts the exact legacy input identity',()=>{
 const x=input({kind:'legacy'}),p=panel(),hit=api.kzSurface(root([x],'/images/',[],[p]),'yandex-kz');
 A.equal(hit.status,'input-ready');A.equal(hit.input,x);A.deepEqual(JSON.parse(JSON.stringify(hit.metrics.selectorEvidence)),{observed:0,legacy:1});
});
check('exact input lookup remains independent of large unrelated DOM after panel confirmation',()=>{
 for(const nodeCount of [2499,2500,2501,10000]){
  const x=input(),p=panel(),hit=api.kzSurface(root([x],'/images/',[],[p],nodeCount),'yandex-kz');
  A.equal(hit.status,'input-ready','DOM size '+nodeCount);A.equal(hit.input,x);A.equal(hit.metrics.probeStrategy,'kz-exact-panel-direct');
 }
});
check('duplicate exact inputs remain ambiguous inside an open panel',()=>{
 const p=panel();A.equal(api.kzSurface(root([input(),input({kind:'legacy'})],'/images/',[],[p]),'yandex-kz').status,'ambiguous');
});
check('multiple visible CBIR panels fail closed',()=>{
 A.equal(api.kzSurface(root([], '/images/', [], [panel(),panel()]),'yandex-kz').status,'ambiguous');
});
check('generic unrelated Images file input is never selected',()=>{
 const p=panel();A.equal(api.kzSurface(root([input({kind:'other'})],'/images/',[],[p]),'yandex-kz').status,'panel-open');
});
check('visible panel waits for its asynchronously mounted exact file input',()=>{
 A.equal(api.kzSurface(root([], '/images/', [camera()], [panel()]),'yandex-kz').status,'panel-open');
});
check('expanded header button is not clicked a second time while the panel mounts',()=>{
 A.equal(api.kzSurface(root([], '/images/', [camera('true')]),'yandex-kz').status,'panel-open');
});
check('duplicate exact header dialog buttons fail closed',()=>{
 A.equal(api.kzSurface(root([], '/images/', [camera(),camera()]),'yandex-kz').status,'ambiguous');
});
check('temporarily disabled exact input is loading, then becomes ready without changing identity',()=>{
 const x=input({disabled:true}),p=panel(),page=root([x],'/images/',[],[p]);
 A.equal(x.matches(':disabled'),true);A.equal(api.kzSurface(page,'yandex-kz').status,'loading');
 x.disabled=false;A.equal(x.matches(':disabled'),false);
 const ready=api.kzSurface(page,'yandex-kz');A.equal(ready.status,'input-ready');A.equal(ready.input,x);
});
check('disabled fieldset/ancestor remains unsafe during initialization grace',()=>{
 A.equal(api.kzSurface(root([input({ancestorDisabled:true})],'/images/',[],[panel()]),'yandex-kz').status,'unsafe');
});
check('capture, aria-disabled, and non-image Images controls remain unsafe',()=>{
 A.equal(api.kzSurface(root([input({capture:true})],'/images/',[],[panel()]),'yandex-kz').status,'unsafe');
 A.equal(api.kzSurface(root([input({extra:{'aria-disabled':'true'}})],'/images/',[],[panel()]),'yandex-kz').status,'unsafe');
 A.equal(api.kzSurface(root([input({accept:'application/pdf'})],'/images/',[],[panel()]),'yandex-kz').status,'unsafe');
});
check('already-populated Images input is busy and never reused',()=>{
 A.equal(api.kzSurface(root([input({files:[{name:'existing.png'}]})],'/images/',[],[panel()]),'yandex-kz').status,'busy');
});
check('Images engine rejects homepage and unrelated routes',()=>{
 A.equal(api.kzSurface(root([input()],'/'),'yandex-kz').status,'unsupported');
 A.equal(api.kzSurface(root([input()],'/search'),'yandex-kz').status,'unsupported');
 const wrong=root([input()],'/images/');wrong.location.hostname='yandex.com';
 A.equal(api.kzSurface(wrong,'yandex-kz').status,'unsupported');
});
check('canonical and historical IDs accept the /images route but not the root homepage',()=>{
 const x=input(),b=camera(),home=root([x],'/',[b]),images=root([x],'/images/',[b]);
 A.equal(api.scan('yandex-kz',home).status,'unsupported');
 A.equal(api.scan('yandex-kz',images).status,'button-ready');
 A.equal(api.scan('yandex-kz-reverse-images',images).status,'button-ready');
});
check('homepage camera and generic camera controls are never opened or used as fallback',()=>{
 const b=genericCamera(),page=root([],'/',[b]);
 A.equal(api.scan('yandex-kz',page).status,'unsupported');
 A.equal(api.open('yandex-kz',page).reason,'KZ_IMAGES_ROUTE_REQUIRED');
 A.equal(api.scan('yandex-kz',root([], '/images/', [b])).status,'not-found');
});
check('retired generic Images camera controls are ignored',()=>{
 A.equal(api.kzSurface(root([], '/images/', [genericCamera()]),'yandex-kz').status,'not-found');
});
console.log('TOTAL',n,'PASS; KZ visible-panel/entry state contracts only, no live upload or Windows OS acceptance');
