'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('adapters/visual-entry.js','utf8'),context);
const galleryLayoutCss=fs.readFileSync('gallery-sidebar-layout.css','utf8');
A.ok(galleryLayoutCss.includes('.source-card .source-actions{grid-template-rows:repeat(3,44px);}'),'gallery keeps six core actions in a 2×3 group');
A.ok(galleryLayoutCss.includes('.source-card .source-search-actions{grid-template-rows:repeat(2,38px);margin-top:12px;}'),'search actions remain a separate 2×2 group');
A.ok(galleryLayoutCss.includes('.source-card .source-evidence-maintenance{'),'evidence maintenance stays in its own collapsible group');
A.ok(galleryLayoutCss.includes('.source-card .source-evidence-maintenance-actions{margin-top:8px;}'),'evidence maintenance controls retain independent spacing');

const entry=fs.readFileSync('adapters/visual-entry.js','utf8');
const api=context.JingSouVisualEntry,runtime=fs.readFileSync('adapters/upload-runtime.js','utf8');
const uploadRuntime=runtime;
for(const selector of [
 "div[role='button'][jsname='R5mgy']",
 "div[jsname='QdEQIc']",
 "span[jsname='tAPGc'][role='button']",
 "input[type='file'][name='encoded_image'],input[type='file'][jsname='pvR4Pb']"
])A.ok(entry.includes(selector)||uploadRuntime.includes(selector),"Google's current logged-out Lens DOM selector remains covered: "+selector);
A.ok(entry.includes("div[jsname=QdEQIc],[class*=lens i],[data-lens-action]"),"Google upload modal identity is stable and not tied to generated CSS classes");
A.ok(entry.includes("input[name='encoded_image'],input[jsname='pvR4Pb']"),"Google local-file handoff uses the exact encoded_image identity");

function input({name='encoded_image',jsname='',id='',parentClass='',className='',accept='image/*',hidden=false,disabled=false,capture=false,files=[]}={}){
 const attrs={name,jsname,id,class:className,accept};
 const parent=parentClass?{id:'',className:parentClass,parentElement:null,getAttribute:k=>k==='class'?parentClass:null,getRootNode:()=>({})}:null;
 return {localName:'input',type:'file',name,jsname,id,className,accept,files,disabled,isConnected:true,hidden,parentElement:parent,form:null,
  getAttribute:k=>attrs[k]??null,hasAttribute:k=>k==='capture'?capture:Object.hasOwn(attrs,k),
  matches:s=>s===':disabled,[capture],[aria-disabled=true]'?(disabled||capture):false,
  closest:s=>s==='.related-search-upload'&&parent?parent:null,getRootNode:()=>({})};
}
function page(files=[],nodes=[],frames=[],hostname='lens.google.com'){return {location:{protocol:'https:',hostname,origin:'https://'+hostname,pathname:'/'},
 querySelectorAll(selector){
  if(selector==="input[type='file']")return files;
  if(selector==="#sb_fileinput[type='file'],#sbi_file[type='file']")return files.filter(n=>n.id==="sb_fileinput"||n.id==="sbi_file");
  if(selector==="input[type='file'][name='encoded_image'],input[type='file'][jsname='pvR4Pb']")return files.filter(n=>n.name==="encoded_image"||n.jsname==="pvR4Pb");
  if(selector==='iframe')return frames;
  if(selector==='*')return nodes;
  if(selector.includes('button')||selector.includes('visualsearch')||selector.includes('visual search')||selector.includes('search by image')||selector.includes('SearchByImage')||selector.includes('CbirButton')){
    return nodes.filter(node=>{
     const attrs=['class','aria-label','title','data-testid','data-test-id'].map(k=>node.getAttribute?.(k)||'').join(' ')+' '+String(node.textContent||'');
     return /CbirButton|SearchByImage|cbir|image-search|görselle ara|görsel yükle|fotoğrafla aramayı kullanarak|visual search|search by image/i.test(attrs);
    });
  }
  return [];
 },querySelector:()=>null};}
function control(label){
 return {localName:'button',isConnected:true,disabled:false,textContent:label,
  getAttribute:k=>k==='aria-label'?label:null,hasAttribute:()=>false,
  matches:s=>s==='button,[role=button],a,label,[tabindex]',closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  getBoundingClientRect:()=>({width:40,height:30})};
}
const trGeneric=input({name:'image',id:'unrelated',parentClass:'generic-upload'});
A.equal(api.scan('yandex-tr',page([trGeneric],[],[],'www.yandex.com.tr')).status,'not-found','Yandex TR never selects a generic image file input');
const trKzLegacy=input({name:'',id:'image-search',className:'image-search__picker'});
const trLegacyHit=api.scan('yandex-tr',page([trKzLegacy],[],[],'www.yandex.com.tr'));
A.equal(trLegacyHit.status,'input-ready','Yandex TR accepts the exact image-search legacy file input observed on the regional page');
A.equal(trLegacyHit.input,trKzLegacy,'Yandex TR direct handoff targets the exact image-search input identity');
const trExact=input({name:'',id:'',className:'CbirCore-FileInput'});
A.equal(api.scan('yandex-tr',page([trExact],[],[],'www.yandex.com.tr')).status,'input-ready','Yandex TR accepts its exact CBIR file input');
A.equal(api.scan('yandex-tr',page([trExact,input({className:'CbirCore-FileInput'})],[],[],'www.yandex.com.tr')).status,'ambiguous','Yandex TR duplicate CBIR inputs fail closed');
const trButton=control('görselle ara');
const trButtonHit=api.scan('yandex-tr',page([],[trButton],[],'www.yandex.com.tr'));
A.equal(trButtonHit.status,'button-ready','Yandex TR may open its explicit CBIR picker');
A.equal(trButtonHit.button,trButton);
const trPlainButton=control('Ara');
A.equal(api.scan('yandex-tr',page([],[trPlainButton],[],'www.yandex.com.tr')).status,'not-found','Yandex TR ignores ordinary search controls');
const trCameraButton=control('camera');
A.equal(api.scan('yandex-tr',page([],[trCameraButton],[],'www.yandex.com.tr')).status,'not-found','Yandex TR ignores generic camera controls');
const trNonInteractiveMarker={localName:'div',isConnected:true,disabled:false,textContent:'',
 getAttribute:k=>k==='class'?'SearchByImage':null,hasAttribute:()=>false,
 matches:()=>false,closest:()=>null,querySelectorAll:()=>[],getBoundingClientRect:()=>({width:40,height:30})};
A.equal(api.scan('yandex-tr',page([],[trNonInteractiveMarker],[],'www.yandex.com.tr')).status,'not-found',
 'a CBIR-marked container without an interactive control is not a clickable entry');
const trContainerWithTwoButtons={localName:'div',isConnected:true,disabled:false,textContent:'',
 getAttribute:k=>k==='class'?'SearchByImage':null,hasAttribute:()=>false,
 matches:()=>false,closest:()=>null,querySelectorAll:()=>[control('upload'),control('search')],
 getBoundingClientRect:()=>({width:40,height:30})};
A.equal(api.scan('yandex-tr',page([],[trContainerWithTwoButtons],[],'www.yandex.com.tr')).status,'ambiguous',
 'a CBIR container with multiple descendant controls remains ambiguous');
A.ok(entry.includes('scanProviderEntryButton("yandex",root,YANDEX_TR_BUTTON_SELECTOR)'),'Yandex TR uses a dedicated CBIR selector');
A.ok(api.scan('yandex-tr',page([],[trButton],[],'www.yandex.com.tr')).button===trButton,
 'Yandex TR semantic button is exposed without a generic file input');
const one=input(),unique=api.scan('google-lens',page([one]));
A.equal(unique.status,'input-ready');A.equal(unique.input,one);
A.equal(api.scan('google-lens',page([input(),input()])).status,'ambiguous');
const pv4=input({name:'',jsname:'pvR4Pb'}),pv4Hit=api.scan('google-lens',page([pv4]));
A.equal(pv4Hit.status,'input-ready','Google recognizes the observed pvR4Pb upload input');A.equal(pv4Hit.input,pv4);
const googleOfficial=input({name:'encoded_image',hidden:true,accept:'image/avif,image/bmp,image/heic,image/heif,image/jpeg,image/png,image/tiff,image/webp,.heic,.heif'});
const googleOfficialHit=api.scan('google-lens',page([googleOfficial]));
A.equal(googleOfficialHit.status,'input-ready','Google recognizes the exact hidden encoded_image input and its observed image accept list');
A.equal(googleOfficialHit.input,googleOfficial,'Google handoff remains bound to the exact encoded_image node');
const genericAttachmentMenu={localName:'button',isConnected:true,disabled:false,textContent:'添加文件 添加图片',
 getAttribute:k=>k==='jsname'?'oYxtQd':k==='class'?'pPBA3c':null,hasAttribute:()=>false,
 matches:s=>s==='button,[role=button],a,label,[tabindex]',closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
 getBoundingClientRect:()=>({width:40,height:30})};
A.equal(api.scan('google-lens',page([],[genericAttachmentMenu])).status,'not-found',
 'Google generic pPBA3c/oYxtQd attachment menu is not a Lens file input or Lens upload entry');
const lensPreviewOnly={localName:'img',isConnected:true,disabled:false,textContent:'',src:'https://lens.usercontent.google.com/image?vsrid=fixture',
 getAttribute:k=>k==='jsname'?'bym7Sb':null,hasAttribute:()=>false,closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};
A.equal(api.scan('google-lens',page([],[genericAttachmentMenu,lensPreviewOnly])).status,'not-found',
 'Google Lens result preview with vsrid is not mistaken for a file input or a new upload handoff');
A.equal(api.scan('google-lens',page([one,pv4])).status,'ambiguous','two exact Google upload controls fail closed');
const overflow=Array.from({length:221},(_,i)=>input({name:i===0||i===220?'encoded_image':'unrelated_'+i}));
const incomplete=api.scan('google-lens',page(overflow));
A.equal(incomplete.status,'ambiguous','two exact provider identities remain ambiguous beyond generic scan limits');
A.equal(incomplete.metrics.probeStrategy,'provider-exact-direct');
A.equal(incomplete.metrics.fileInputs,2);A.equal(incomplete.input,undefined);
const shadowRoots=Array.from({length:17},()=>({querySelectorAll:()=>[]}));
const shadowIncomplete=api.scan('google-lens',page([] ,shadowRoots.map(shadowRoot=>({shadowRoot}))));
A.equal(shadowIncomplete.status,'ambiguous');A.ok(shadowIncomplete.metrics.truncationReasons.includes('scope-limit'));
const nodeIncomplete=api.scan('google-lens',page([] ,Array.from({length:2501},()=>({}))));
A.equal(nodeIncomplete.status,'ambiguous');A.ok(nodeIncomplete.metrics.truncationReasons.includes('scope-scan-limit'));
const framedInput=input(),sameOriginDoc={location:{origin:'https://lens.google.com'},querySelectorAll(selector){if(selector==="input[type='file']")return [framedInput];return [];}};
const framed=api.scan('google-lens',page([input()],[],[{contentDocument:sameOriginDoc}]));
A.equal(framed.status,'ambiguous','same-origin iframe inputs participate in uniqueness');
const unreadable=api.scan('google-lens',page([] ,[],[{contentDocument:null}]));
A.equal(unreadable.status,'ambiguous');A.ok(unreadable.metrics.truncationReasons.includes('frame-unreadable'));A.equal(unreadable.metrics.excludedUnreadableFrames,1);A.equal(unreadable.metrics.excludedFrames,1);
const crossOrigin=api.scan('google-lens',page([] ,[],[{contentDocument:{location:{origin:'https://other.example'},querySelectorAll:()=>[]}}]));
A.equal(crossOrigin.status,'ambiguous');A.ok(crossOrigin.metrics.truncationReasons.includes('frame-cross-origin'));
const crossOriginWithExact=api.scan('google-lens',page([input()],[],[{contentDocument:{location:{origin:'https://other.example'},querySelectorAll:()=>[]}}]));
A.equal(crossOriginWithExact.status,'input-ready');A.equal(crossOriginWithExact.metrics.eligibleInputs,1);
A.equal(crossOriginWithExact.metrics.probeComplete,false);A.equal(crossOriginWithExact.metrics.excludedCrossOriginFrames,1);
const bingGeneric=input({name:'sbi_upload',id:'visual-upload',parentClass:'sbi-visual-search'});
A.equal(api.scan('bing-visual',page([bingGeneric],[],[],'www.bing.com')).status,'not-found','Bing refuses generic sbi/visual-looking file inputs');
const bingButton=control('visual search');
const bingButtonHit=api.scan('bing-visual',page([],[bingButton],[],'www.bing.com'));
A.equal(bingButtonHit.status,'button-ready','Bing may open its visual-search entry panel');
A.equal(bingButtonHit.button,bingButton);
const bingExact=input({name:'',id:'sb_fileinput'});
const bingAlternate=input({name:'',id:'sbi_file'});
const bingAlternateHit=api.scan('bing-visual',page([bingAlternate],[],[],'www.bing.com'));
A.equal(bingAlternateHit.status,'input-ready','Bing alternate file input is an exact accepted target');
A.equal(bingAlternateHit.input,bingAlternate);
A.equal(api.scan('bing-visual',page([bingExact,bingAlternate],[],[],'www.bing.com')).status,'ambiguous','multiple Bing upload inputs fail closed');
const bingCrossOrigin=api.scan('bing-visual',page([bingExact],[],[{contentDocument:{location:{origin:'https://other.example'},querySelectorAll:()=>[]}}],'www.bing.com'));
A.equal(bingCrossOrigin.status,'input-ready','Bing exact input remains usable when only cross-origin frames are excluded');
A.equal(bingCrossOrigin.metrics.excludedCrossOriginFrames,1);
const bingFrameAlternate={location:{origin:'https://www.bing.com'},querySelectorAll(selector){if(selector==="input[type='file']")return [bingAlternate];return [];}};
const bingAlternateInFrame=api.scan('bing-visual',page([],[],[{contentDocument:bingFrameAlternate}],'www.bing.com'));
A.equal(bingAlternateInFrame.status,'input-ready','Bing alternate exact input is recognized inside a same-origin iframe');
A.equal(bingAlternateInFrame.input,bingAlternate);
const baiduUncertain=api.scan('baidu',page([input({name:'image',id:'other'})],[],[{contentDocument:{location:{origin:'https://other.example'},querySelectorAll:()=>[]}}],'graph.baidu.com'));
A.equal(baiduUncertain.status,'ambiguous','Baidu ranked candidates must remain fail-closed when frame coverage is incomplete');

const mixedIncomplete=api.scan('google-lens',page([input()],[],[
 {contentDocument:{location:{origin:'https://other.example'},querySelectorAll:()=>[]}},
 {contentDocument:null}
]));
A.equal(mixedIncomplete.status,'ambiguous');A.ok(mixedIncomplete.metrics.truncationReasons.includes('frame-unreadable'));A.equal(mixedIncomplete.metrics.excludedUnreadableFrames,1);A.equal(mixedIncomplete.metrics.excludedCrossOriginFrames,1);A.equal(mixedIncomplete.metrics.excludedFrames,2);
const shadowMatches=Array.from({length:91},()=>input());
const shadowDoc={querySelectorAll(selector){if(selector==="input[type='file']")return shadowMatches;return [];}};
const shadowSelectorIncomplete=api.scan('google-lens',page([],[{shadowRoot:shadowDoc}]));
A.equal(shadowSelectorIncomplete.status,'ambiguous');A.ok(shadowSelectorIncomplete.metrics.truncationReasons.includes('shadow-selector-limit'));
const hidden=input({hidden:true}),hiddenHit=api.scan('google-lens',page([hidden]));
A.equal(hiddenHit.status,'input-ready');A.equal(hiddenHit.input,hidden);
A.equal(api.scan('google-lens',page([input({files:[{name:'existing.png'}]})])).status,'busy');
A.equal(api.scan('google-lens',page([input({disabled:true})])).status,'unsafe');
A.equal(api.scan('google-lens',page([input({capture:true})])).status,'unsafe');
for(const token of ['face-upload','avatar-image-upload','profile-photo','create-pin-image-upload','attachment','login','登录'])A.equal(api.safeFileInput(input({parentClass:token})),false,token);
for(const token of ['interface-upload','surface-cbir-input'])A.equal(api.safeFileInput(input({parentClass:token})),true,token);
const button={localName:'button',isConnected:true,disabled:false,textContent:'Search by image',getAttribute:()=>null,
 getBoundingClientRect:()=>({width:40,height:24}),closest:()=>null,querySelector:()=>null};
const buttonHit=api.scan('google-lens',page([],[button]));
A.equal(buttonHit.status,'button-ready');A.equal(buttonHit.button,button);
const scoped3d=input({name:'other',id:'',parentClass:'related-search-upload',files:[{name:'existing.png'}]});
A.equal(api.scan('3d66-image',page([scoped3d],[],[],'www.3d66.com')).status,'busy');
A.ok(runtime.includes('["ambiguous","unsupported","login"].includes(surface.status)'));
A.ok(runtime.includes('#sb_fileinput[type=file],#sbi_file[type=file]'),'Bing direct runtime selector includes both supported input ids');
A.ok(runtime.includes('["unsupported","busy","unsafe","ambiguous"].includes(hit.status)'));
console.log('PASS; Google exact encoded_image accept-list input, generic attachment-menu negative, Lens preview-only negative, Bing exact host input, cross-origin-only exclusion, Baidu fail-closed, same-origin uniqueness, mixed/unreadable probes, DOM caps, hidden/busy/unsafe and negative policy');


// Yandex KZ Images: an exact file input may remain mounted while the panel is
// closed. Require the visible provider panel before handoff and use only the
// observed HeaderDesktopActions dialog button to open it.
function kzFileInput(parent=null){
 const node=input({name:'',id:'',className:'CbirCore-FileInput'});
 node.parentElement=parent;
 node.matches=selector=>{
  if(selector===':disabled')return false;
  if(selector==='input.CbirCore-FileInput[type=file]')return true;
  if(selector==='input[type=file]#image-search.image-search__picker')return false;
  return false;
 };
 return node;
}
function kzPanel(){
 return {localName:'div',className:'CbirPanel-FileControls',parentElement:null,
  getAttribute:k=>k==='class'?'CbirPanel-FileControls':null,
  getBoundingClientRect:()=>({width:600,height:300}),closest:()=>null,querySelectorAll:()=>[]};
}
function kzHeaderButton(expanded='false'){
 const attrs={class:'HeaderDesktopActions-CbirButton','aria-label':'Поиск по картинке','aria-haspopup':'dialog','aria-expanded':expanded};
 return {localName:'button',className:attrs.class,isConnected:true,disabled:false,textContent:'',
  getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k),
  matches:s=>s==='button,[role=button],a,label,[tabindex]',
  closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  getBoundingClientRect:()=>({width:32,height:32})};
}
function kzPage({files=[],panels=[],buttons=[],pathname='/images/'}={}){
 return {location:{protocol:'https:',hostname:'yandex.kz',origin:'https://yandex.kz',pathname},
  querySelectorAll(selector){
   if(selector==="input[type='file']")return files;
   if(selector==="input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker")return files.filter(n=>n.matches('input.CbirCore-FileInput[type=file]')||n.matches('input[type=file]#image-search.image-search__picker'));
   if(selector==='.CbirPanel-FileControls'||selector==="[class*='CbirPanel-FileControls']")return panels;
   if(selector==='button.HeaderDesktopActions-CbirButton[aria-label="Поиск по картинке"][aria-haspopup="dialog"]')return buttons;
   if(selector==='*'||selector==='iframe')return [];
   if(selector==="label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']")return [];
   return [];
  },querySelector:()=>null};
}
const preMountedKzInput=kzFileInput(),kzHeader=kzHeaderButton();
const closedKz=api.scan('yandex-kz',kzPage({files:[preMountedKzInput],buttons:[kzHeader]}));
A.equal(closedKz.status,'button-ready','pre-mounted exact KZ input does not bypass the closed upload panel');
A.equal(closedKz.button,kzHeader,'closed KZ Images uses the observed HeaderDesktopActions dialog entry');
A.equal(closedKz.input,undefined,'closed panel never hands off to the hidden pre-mounted input');
const openKzPanel=kzPanel(),openKzParent={className:'CbirPanel-FileControlsContent',parentElement:openKzPanel,
 getAttribute:k=>k==='class'?'CbirPanel-FileControlsContent':null};
const openKzInput=kzFileInput(openKzParent);
const openKz=api.scan('yandex-kz',kzPage({files:[openKzInput],panels:[openKzPanel],buttons:[kzHeader]}));
A.equal(openKz.status,'input-ready','visible CbirPanel with exact CbirCore input is upload-ready');
A.equal(openKz.input,openKzInput,'handoff is bound to the exact file input inside the visible KZ panel');
const waitingKz=api.scan('yandex-kz',kzPage({panels:[kzPanel()],buttons:[kzHeader]}));
A.equal(waitingKz.status,'panel-open','visible KZ panel without its delayed input remains a wait state');
const expandedKz=api.scan('yandex-kz',kzPage({buttons:[kzHeaderButton('true')]}));
A.equal(expandedKz.status,'panel-open','aria-expanded=true prevents a second dialog click while panel mounts');
A.equal(api.scan('yandex-kz',kzPage({buttons:[kzHeaderButton(),kzHeaderButton()]})).status,'ambiguous',
 'duplicate provider dialog buttons fail closed');
A.equal(api.scan('yandex-kz',kzPage({pathname:'/'})).status,'unsupported','KZ homepage remains outside the Images upload route');
A.equal(api.scan('yandex-kz',kzPage({files:[input({name:'attachment',id:'generic'})]})).status,'not-found',
 'generic file inputs on Images do not authorize upload');
const kzRuntimeStart=runtime.indexOf('if(target==="yandex-kz"||target==="yandex-kz-reverse-images")');
const kzRuntimeEnd=runtime.indexOf('let sawLensControl=false',kzRuntimeStart);
A.ok(kzRuntimeStart>=0&&kzRuntimeEnd>kzRuntimeStart,'KZ has its own upload state machine');
const kzRuntimeBlock=runtime.slice(kzRuntimeStart,kzRuntimeEnd);
A.ok(kzRuntimeBlock.includes('hit.status==="button-ready"')&&kzRuntimeBlock.includes('hit.button.click()'),
 'KZ runtime clicks the exact entry only after the scanner returns button-ready');
A.ok(kzRuntimeBlock.includes('clicked=true')&&kzRuntimeBlock.includes('waitForYandexSurfaceChange(500)'),
 'KZ entry click is latched once and waits for asynchronous panel/input mounting');
