const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const uploadConfirmation=require("../adapters/upload-confirmation.js");
const files=Object.fromEntries(["adapters/visual-entry.js","adapters/upload-runtime.js","adapters/upload-confirmation.js","adapters/upload-rules.js","background.js","search-result-readiness.js","adapters/provider-readiness.js","gallery.js","gallery.html"].map(path=>[path,fs.readFileSync(path,"utf8")]));
function testEntry(files){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m)};
 const build=()=>{const m={exports:{}};new Function("module",files["adapters/visual-entry.js"])(m);return m.exports};
 const api=build();
 const fake=(o={})=>{
 const parent=o.parentClass||o.parentId?{id:o.parentId||"",className:o.parentClass||"",getAttribute:k=>k==="class"?(o.parentClass||""):"",parentElement:null}:null;
 if(parent&&o.grandParentClass)parent.parentElement={id:"",className:o.grandParentClass,getAttribute:k=>k==="class"?o.grandParentClass:"",parentElement:null};
 return {localName:o.localName||"input",type:"file",isConnected:true,files:[],labels:[],multiple:!!o.multiple,hidden:!!o.hidden,accept:o.accept??"image/*",disabled:!!o.disabled,parentElement:parent,
  getAttribute:k=>({id:o.id,name:o.name,jsname:o.jsname,class:o.className,accept:o.accept,"aria-label":o.label,"data-test-id":o.testId,"data-testid":o.testId}[k]||""),
  hasAttribute:k=>k==="capture"&&o.capture===true,
  matches:s=>s===":disabled"?!!o.disabled:s==="[capture]"?!!o.capture:s==="[aria-disabled=true]"?false:s===":disabled,[capture],[aria-disabled=true]"?!!(o.disabled||o.capture):s==="button.CbirPanel-FileControlsButton"?!!o.fileButton:!!o.explicit,
  closest:s=>o.scoped?{}:o.dialog&&/role='dialog'|role=dialog|aria-modal/.test(s)?{innerText:o.dialogText||"",textContent:o.dialogText||"",getAttribute:k=>k==="role"?"dialog":""}:null,
  getBoundingClientRect:()=>o.hidden?({width:0,height:0}):({width:40,height:30}),textContent:o.label||"",click(){o.clicked=true;}};
};
const root=(inputs,buttons=[],id="google-lens")=>({
 querySelector:()=>null,body:{innerText:""},
 location:new URL("https://"+(id.startsWith("google")?"www.google.com":id.startsWith("bing")?"www.bing.com":id.startsWith("pinterest")?"jp.pinterest.com":id==="baidu"?"graph.baidu.com":id.startsWith("yandex")?"yandex.com":"pic.sogou.com")+"/"),
 querySelectorAll:s=>{
  if(s==="input[type='file']")return inputs;
  if(s==="iframe"||s==="*")return [];
  if(s.includes("CbirPanel-FileControls"))return buttons.filter(n=>String(n.getAttribute?.("class")||n.className||"").includes("CbirPanel-FileControls")&&!String(n.getAttribute?.("class")||n.className||"").includes("CbirPanel-FileControlsButton"));
  if(s.includes("CbirCore-FileInput")||s.includes("#image-search.image-search__picker"))return inputs.filter(n=>n.matches?.("input.CbirCore-FileInput[type=file]")||n.getAttribute("id")==="image-search"&&String(n.getAttribute("class")||"").split(/\s+/).includes("image-search__picker"));
  if(s==="div[jsname='QdEQIc']")return [];
  if(/encoded_image|pvR4Pb/i.test(s))return inputs.filter(n=>n.getAttribute("name")==="encoded_image"||n.getAttribute("jsname")==="pvR4Pb");
  if(/sb_fileinput|sbi_file/i.test(s))return inputs.filter(n=>["sb_fileinput","sbi_file"].includes(n.getAttribute("id")));
  if(/input/i.test(s))return inputs;
  return buttons;
 }
});
 const ids=["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au","bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk","baidu","sogou-visual"];
 for(const id of ids){
  const good=fake({name:id.startsWith("google")?"encoded_image":"",id:id.startsWith("google")?"":id.startsWith("bing")?"sb_fileinput":"upload-image",accept:"image/*",explicit:true});
  const bad=fake({id:"account-avatar-upload",accept:"image/*",explicit:true});
  check(api.scan(id,root([bad,good],[],id)).input===good,id+" correct input");n++;
  check(api.scan(id,root([bad],[],id)).status!=="input-ready",id+" avatar");n++;
  const duplicate=id.startsWith("google")?fake({jsname:"pvR4Pb",accept:"image/*",explicit:true}):fake({id:good.getAttribute("id"),accept:"image/*",explicit:true});
  check(api.scan(id,root([good,duplicate],[],id)).status==="ambiguous",id+" ambiguous");n++;
  const btn=fake({label:"visual search",explicit:true});check(api.scan(id,root([], [btn],id)).button===btn,id+" button");n++;
 }
 for(const nodeCount of [2499,2500,2501,10000]){
  const bing=fake({id:"sb_fileinput",accept:"image/*",explicit:true});
  const large=root([bing],[],"bing-visual"),query=large.querySelectorAll;
  large.querySelectorAll=s=>s==="*"?Array.from({length:nodeCount},()=>({shadowRoot:null})):query(s);
  const direct=api.scan("bing-visual",large);
  check(direct.status==="input-ready"&&direct.input===bing&&direct.metrics?.probeStrategy==="provider-exact-direct","Bing exact input remains discoverable at DOM size "+nodeCount);n++;
 }
 const disabled=fake({id:"sb_fileinput",accept:"image/*",explicit:true,disabled:true});
 check(api.scan("bing-visual",root([disabled],[],"bing-visual")).status==="unsafe","disabled exact Bing input remains rejected");n++;
 const occupied=fake({id:"sb_fileinput",accept:"image/*",explicit:true});occupied.files=[{}];
 check(api.scan("bing-visual",root([occupied],[],"bing-visual")).status==="busy","occupied exact Bing input is not reused");n++;
 // Observed Google Lens HTML: the structural opener is a role=button div
 // with jsname=R5mgy and the hWdRGb camera SVG; it reveals a hidden
 // encoded_image file input. The URL textbox and tAPGc import label are not
 // file inputs and must never be treated as the local image upload target.
 const googleOpener={
  localName:"div",isConnected:true,disabled:false,
  getAttribute:k=>({role:"button",jsname:"R5mgy","aria-label":"Rechercher par image"}[k]||""),
  getBoundingClientRect:()=>({width:48,height:42}),
  closest:()=>null,querySelectorAll:s=>s==="svg.hWdRGb"?[{localName:"svg",getAttribute:()=>"",getBoundingClientRect:()=>({width:18,height:18})}]:[]
 };
 const googleOpen=api.scan("google-lens-hk",root([], [googleOpener],"google-lens-hk"));
 check(googleOpen.status==="button-ready"&&googleOpen.button===googleOpener,"Google R5mgy image-search opener detected");n++;
 const googleOpenerWithFrame=root([], [googleOpener],"google-lens-hk");
 const openerQuery=googleOpenerWithFrame.querySelectorAll;
 googleOpenerWithFrame.querySelectorAll=s=>s==="iframe"?[{src:"https://ads.example/frame",contentDocument:null}]:openerQuery(s);
 const frameSafeOpener=api.scan("google-lens-hk",googleOpenerWithFrame);
 check(frameSafeOpener.status==="button-ready"&&frameSafeOpener.button===googleOpener,"Google R5mgy opener remains detectable with an unrelated unreadable iframe");n++;
 // Exact QdEQIc modal binding from the supplied DOM: only its encoded_image
 // descendant is actionable when the active upload modal is present.
 const googleUploadTrigger={localName:"span",isConnected:true,disabled:false,textContent:"上傳檔案",
  getAttribute:k=>({jsname:"tAPGc",role:"button"}[k]||""),getBoundingClientRect:()=>({width:100,height:28})};
 const googleUploadModal={localName:"div",isConnected:true,className:"f6GA0",parentElement:null,
  getAttribute:k=>({jsname:"QdEQIc",class:"f6GA0"}[k]||""),getBoundingClientRect:()=>({width:420,height:260}),
  querySelectorAll:s=>s==="span[jsname='tAPGc'][role='button']"?[googleUploadTrigger]:[]};
 // The user-observed encoded_image input is a document-level sibling of QdEQIc.
 const modalFile=fake({name:"encoded_image",accept:"image/avif,image/bmp,image/heic,image/heif,image/jpeg,image/png,image/tiff,image/webp,.heic,.heif",explicit:true});
 const siblingRoot=root([modalFile],[],"google-lens-hk"),siblingQuery=siblingRoot.querySelectorAll;
 const modalUnreadableFrame={contentDocument:null,src:""};
 siblingRoot.querySelectorAll=s=>s==="div[jsname='QdEQIc']"?[googleUploadModal]:s==="iframe"?[modalUnreadableFrame]:siblingQuery(s);
 const siblingHit=api.scan("google-lens-hk",siblingRoot);
 check(siblingHit.status==="input-ready"&&siblingHit.input===modalFile&&siblingHit.metrics.googleUploadModalScoped===true&&siblingHit.metrics.googleUploadModalInputAssociated===true&&siblingHit.metrics.excludedUnreadableFrames===1&&siblingHit.metrics.excludedFrames===1&&siblingHit.metrics.probeComplete===false,
  "Google QdEQIc with tAPGc preserves exact file association and counts unreadable iframes without blocking the main-document input");n++;
 const missingTriggerModal={...googleUploadModal,querySelectorAll:()=>[]};
 const noTriggerRoot=root([modalFile],[],"google-lens-hk"),noTriggerQuery=noTriggerRoot.querySelectorAll;
 noTriggerRoot.querySelectorAll=s=>s==="div[jsname='QdEQIc']"?[missingTriggerModal]:noTriggerQuery(s);
 check(api.scan("google-lens-hk",noTriggerRoot).status==="unsafe",
  "Google QdEQIc without its tAPGc upload trigger refuses direct file handoff");n++;
 const outsideFile=fake({jsname:"pvR4Pb",accept:"image/*",explicit:true});
 const duplicateRoot=root([modalFile,outsideFile],[],"google-lens-hk"),duplicateQuery=duplicateRoot.querySelectorAll;
 duplicateRoot.querySelectorAll=s=>s==="div[jsname='QdEQIc']"?[googleUploadModal]:duplicateQuery(s);
 check(api.scan("google-lens-hk",duplicateRoot).status==="ambiguous",
  "multiple exact Google file inputs remain ambiguous even with an active modal");n++;
 const secondGoogleModal={...googleUploadModal};
 const ambiguousModalRoot=root([modalFile],[],"google-lens-hk"),ambiguousModalQuery=ambiguousModalRoot.querySelectorAll;
 ambiguousModalRoot.querySelectorAll=s=>s==="div[jsname='QdEQIc']"?[googleUploadModal,secondGoogleModal]:ambiguousModalQuery(s);
 check(api.scan("google-lens-hk",ambiguousModalRoot).status==="ambiguous",
  "multiple active QdEQIc upload modals fail closed");n++;
 const urlField={localName:"input",type:"text",isConnected:true,disabled:false,files:[],labels:[],accept:"",
  getAttribute:k=>({jsname:"W7hAGe",placeholder:"貼上圖片連結"}[k]||""),hasAttribute:()=>false,matches:()=>false};
 const urlSearch={localName:"div",type:"button",isConnected:true,disabled:true,textContent:"搜尋",
  getAttribute:k=>({jsname:"ZtOxCb",role:"button","aria-disabled":"true"}[k]||""),hasAttribute:()=>false,matches:()=>false};
 check(!api.safeFileInput(urlField)&&!api.safeFileInput(googleUploadTrigger)&&!api.safeFileInput(urlSearch),
  "Google W7hAGe URL field, tAPGc trigger and ZtOxCb URL-search button are not local file inputs");n++;
 const encoded=fake({name:"encoded_image",accept:"image/avif,image/bmp,image/heic,image/heif,image/jpeg,image/png,image/tiff,image/webp,.heic,.heif",explicit:true});
 encoded.style={display:"none"};
 const googleDialog=api.scan("google-lens-hk",root([encoded],[],"google-lens-hk"));
 check(googleDialog.status==="input-ready"&&googleDialog.input===encoded,"hidden Google encoded_image file input remains the exact upload target");n++;
 const googleModalWithFrame=root([encoded],[],"google-lens-hk");
 const modalQuery=googleModalWithFrame.querySelectorAll;
 googleModalWithFrame.querySelectorAll=s=>s==="iframe"?[{src:"https://ads.example/frame",contentDocument:null}]:modalQuery(s);
 const frameSafeDialog=api.scan("google-lens-hk",googleModalWithFrame);
 check(frameSafeDialog.status==="input-ready"&&frameSafeDialog.input===encoded,"Google encoded_image remains usable with an unrelated unreadable iframe");n++;
 const googleLoggedInOpener={
  localName:"div",isConnected:true,disabled:false,
  getAttribute:k=>({role:"button",jsname:"R5mgy","aria-label":"以圖搜尋",class:"etxtjc","data-is-images-mode":"false"}[k]||""),
  getBoundingClientRect:()=>({width:48,height:42}),closest:()=>null,
  querySelectorAll:s=>s==="svg.hWdRGb"?[{localName:"svg",getAttribute:()=>"",getBoundingClientRect:()=>({width:18,height:18})}]:[]
 };
 const loggedInOpen=api.scan("google-lens-hk",root([], [googleLoggedInOpener],"google-lens-hk"));
 check(loggedInOpen.status==="button-ready"&&loggedInOpen.button===googleLoggedInOpener,"Google signed-in Traditional Chinese R5mgy opener detected");n++;
 const pv4=fake({jsname:"pvR4Pb",parentClass:"f6GA0",accept:"",hidden:true,multiple:true,explicit:true});
 const loggedInInput=api.scan("google-lens-hk",root([pv4],[],"google-lens-hk"));
 check(loggedInInput.status==="input-ready"&&loggedInInput.input===pv4,"Google signed-in QdEQIc/pvR4Pb file input detected");n++;
 const yandexLegacy=fake({id:"image-search",className:"image-search__picker",accept:"image/*",explicit:true});
 const yandexLabel={localName:"label",isConnected:true,control:yandexLegacy,htmlFor:"image-search",
  getAttribute:k=>({for:"image-search","data-testid":"image-search.choose","aria-label":"Поиск по картинке"}[k]||""),
  getBoundingClientRect:()=>({width:40,height:40}),click(){this.clicked=true;}};
 const yandexRoot=root([yandexLegacy],[yandexLabel],"yandex-tr");
 yandexRoot.location=new URL("https://www.yandex.com.tr/gorsel/search?rpt=imageview");
 const yandexLegacyHit=api.scan("yandex-tr",yandexRoot);
 check(yandexLegacyHit.status==="input-ready"&&yandexLegacyHit.input===yandexLegacy,"Yandex TR image-search legacy file input detected without clicking its label");n++;
 const yandexNoInputRoot={location:new URL("https://www.yandex.com.tr/gorsel/search?rpt=imageview"),
  querySelectorAll:s=>s==="input[type='file']"?[]:s==="iframe"||s==="*"?[]:[yandexLabel]};
 const yandexNoInput=api.scan("yandex-tr",yandexNoInputRoot);
 check(yandexNoInput.status!=="button-ready"&&!yandexLabel.clicked,"Yandex TR native picker label is never auto-clicked when file input is absent");n++;

// Regional provider panels: unique image inputs only; unrelated and ambiguous controls fail closed.
 const yandexNested=fake({id:"regional-upload",accept:"image/*",grandParentClass:"CbirPanel-FileControlsContent"});
 const yandexNestedRoot=root([yandexNested],[],"yandex");yandexNestedRoot.location=new URL("https://yandex.com/images/");
 const yandexNestedHit=api.scan("yandex",yandexNestedRoot);
 check(yandexNestedHit.status==="input-ready"&&yandexNestedHit.input===yandexNested,"Yandex nested CbirPanel file input detected");n++;
 const yandexLoose=fake({id:"regional-upload",accept:"image/*"});
 const yandexPanel={localName:"div",isConnected:true,className:"CbirPanel-FileControls",getAttribute:k=>k==="class"?"CbirPanel-FileControls":"",getBoundingClientRect:()=>({width:40,height:30})};
 const yandexLooseRoot=root([yandexLoose],[yandexPanel],"yandex");yandexLooseRoot.location=new URL("https://www.yandex.com/images/");
 const yandexLooseHit=api.scan("yandex",yandexLooseRoot);
 check(yandexLooseHit.status==="input-ready"&&yandexLooseHit.input===yandexLoose,"Yandex unique image input associated with observed CbirPanel");n++;
 const yandexFileButton=fake({localName:"button",fileButton:true,label:"Dosya seç"});
 const yandexButtonRoot=root([],[yandexFileButton],"yandex");yandexButtonRoot.location=new URL("https://www.yandex.com.tr/gorsel/search?rpt=imageview");
 check(api.scan("yandex-tr",yandexButtonRoot).status!=="button-ready","Yandex TR Select file control is not mistaken for a camera entry");n++;
 const trSelectorStart=files["adapters/visual-entry.js"].indexOf("const YANDEX_TR_BUTTON_SELECTOR=");
 const trSelectorEnd=files["adapters/visual-entry.js"].indexOf(";",trSelectorStart);
 check(trSelectorStart>=0&&trSelectorEnd>trSelectorStart&&!files["adapters/visual-entry.js"].slice(trSelectorStart,trSelectorEnd).includes("CbirPanel-FileControlsButton"),"Yandex TR camera selector excludes Select file control");n++;
 const pinterestRoot=(inputs,host)=>{const r=root(inputs,[],"pinterest-lens-jp");r.location=new URL("https://"+host+"/lens-search/");r.body={innerText:"Lens search by image · Create Pin"};return r;};
 const pinterestJp=fake({id:"regional-lens-upload",accept:"image/avif,image/jpeg,image/png"});
 const pinterestJpHit=api.scan("pinterest-lens-jp",pinterestRoot([pinterestJp],"jp.pinterest.com"));
 check(pinterestJpHit.status==="input-ready"&&pinterestJpHit.input===pinterestJp,"Pinterest JP regional Lens image input fallback");n++;
 const pinterestUkLens=fake({id:"regional-lens-upload",accept:"image/*",parentClass:"lens-upload-container"});
 const pinterestUkOther=fake({id:"unrelated-upload",accept:"image/*",parentClass:"attachment-container"});
 const pinterestUkHit=api.scan("pinterest-lens-uk",pinterestRoot([pinterestUkOther,pinterestUkLens],"uk.pinterest.com"));
 check(pinterestUkHit.status==="input-ready"&&pinterestUkHit.input===pinterestUkLens,"Pinterest UK prefers one Lens-scoped input over unrelated image input");n++;
 const pinterestAmbiguous=api.scan("pinterest-lens-jp",pinterestRoot([fake({id:"first",accept:"image/*"}),fake({id:"second",accept:"image/*"})],"jp.pinterest.com"));
 check(pinterestAmbiguous.status==="ambiguous","Pinterest regional duplicate generic inputs fail closed");n++;
 const bingDialog=fake({id:"regional-image-input",accept:"image/*",dialog:true,dialogText:"Upload an image to search"});
 for(const id of ["bing-visual-uk","bing-visual-au"]){const r=root([bingDialog],[],id);r.location=new URL("https://www.bing.com/images?mkt="+(id.endsWith("uk")?"en-GB":"en-AU")+"&setlang=en");const hit=api.scan(id,r);check(hit.status==="input-ready"&&hit.input===bingDialog,id+" semantic image upload dialog fallback");n++;}
 const bingUnscoped=fake({id:"regional-image-input",accept:"image/*"});
 const bingUnscopedRoot=root([bingUnscoped],[],"bing-visual-uk");bingUnscopedRoot.location=new URL("https://www.bing.com/images?mkt=en-GB&setlang=en-gb");
 check(api.scan("bing-visual-uk",bingUnscopedRoot).status!=="input-ready","Bing generic unscoped input is never selected");n++;

 // Yandex BY/UZ/AZ/MD/AM must share the region-scoped CBIR adapter without host guessing.
 const yandexRegions=[["yandex-by","yandex.by"],["yandex-uz","yandex.uz"],["yandex-az","yandex.az"],["yandex-md","yandex.md"],["yandex-am","yandex.com.am"]];
 for(const [id,host] of yandexRegions){
  const regional=fake({id:"regional-cbir-image",accept:"image/*",grandParentClass:"CbirPanel-FileControlsContent"});
  const r=root([regional],[],id);r.location=new URL("https://"+host+"/images/");
  const hit=api.scan(id,r);
  check(hit.status==="input-ready"&&hit.input===regional,id+" unique CBIR-panel image input detected");n++;
 }
 const yandexVisiblePanel={localName:"div",isConnected:true,className:"CbirPanel-FileControls",getAttribute:k=>k==="class"?"CbirPanel-FileControls":"",getBoundingClientRect:()=>({width:40,height:30})};
 const yandexSelectFile=fake({localName:"button",className:"CbirPanel-FileControlsButton",fileButton:true,label:"Select file"});
 const yandexPanelOnly=root([],[yandexVisiblePanel,yandexSelectFile],"yandex-by");yandexPanelOnly.location=new URL("https://yandex.by/images/");
 const panelState=api.scan("yandex-by",yandexPanelOnly);
 check(panelState.status==="panel-open","Yandex visible CBIR panel without file input remains panel-open");n++;
 check(!yandexSelectFile.clicked,"Yandex Select file button is never clicked as camera entry");n++;
 const yandexFileButtonOnly=root([],[yandexSelectFile],"yandex-uz");yandexFileButtonOnly.location=new URL("https://yandex.uz/images/");
 check(api.scan("yandex-uz",yandexFileButtonOnly).status!=="button-ready","Yandex Select file button is excluded from generic camera scoring");n++;
 return n;
}
function makeRuntime(files,{id="google-lens-hk",mode="normal",directSelector=null}={}){
 let tick=0,clicks=0,writes=0,changes=0,events=0,pinterestSurfaceCalls=0,scanCalls=0,ready=mode!=="blank"&&mode!=="pinterest-error"&&!id.startsWith("pinterest-lens"),bannerNode=null;
 const text=mode==="pinterest-error"?"出了点问题 我们暂时无法显示任何结果":"";
 const doc={readyState:"complete",body:{innerText:text},documentElement:{append(n){bannerNode=n}},createElement(){return {style:{},remove(){bannerNode=null}}},querySelector(s){return s==="#jingsou-upload-status"?bannerNode:null;},querySelectorAll(s){
  if(s==="div[jsname='QdEQIc']")return mode.startsWith("google-modal")?[googleModal]:[];
  if(mode==="pinterest-error"&&s.includes("lens-file-upload")&&s.startsWith("button"))return [button];
  if(!ready)return [];
  if(s===googleSelector)return [input];
  return /input|lens-file-upload/i.test(s)?[input]:[];
 }};
 const button={disabled:false,getAttribute:k=>k==="aria-label"?"搜索新图片":"",textContent:"搜索新图片",getBoundingClientRect:()=>({width:40,height:25}),click(){clicks++;ready=true;doc.body.innerText="";}};
 const input={_files:[],get files(){return this._files},set files(v){writes++;if(mode==="setter-throws")throw Error("assignment exception");this._files=mode==="empty"?[]:v;},dispatchEvent(e){events++;if(e.type==="change"){changes++;if(mode==="event-throws")throw Error("site listener exception");if(mode==="sogou-error")doc.body.innerText="上传失败，请检查网络后重试";}}};
 const outsideInput={_files:[],files:[],isConnected:true,dispatchEvent(){}};
 const googleTrigger={isConnected:true,getBoundingClientRect:()=>({width:100,height:28})};
 const googleModal={isConnected:true,getBoundingClientRect:()=>({width:420,height:260}),
  querySelectorAll:s=>s==="span[jsname='tAPGc'][role='button']"?(mode==="google-modal-no-trigger"?[]:[googleTrigger]):[]};
 const googleSelector="input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]";
 const yandexHosts={"yandex-by":"yandex.by","yandex-uz":"yandex.uz","yandex-az":"yandex.az","yandex-md":"yandex.md","yandex-am":"yandex.com.am"};
 const isYandexKz=id==="yandex-kz"||id==="yandex-kz-reverse-images";
 const host=id.startsWith("google")?"www.google.com":id.startsWith("bing")?"www.bing.com":yandexHosts[id]||(isYandexKz?"yandex.kz":id.startsWith("yandex")?"yandex.com.tr":id==="baidu"?"graph.baidu.com":id.startsWith("sogou")?"pic.sogou.com":"fr.pinterest.com");
 const pathname=id.startsWith("pinterest-lens")?"/lens-search/":isYandexKz?"/images/":"/";
 const location={origin:"https://"+host,hostname:host,pathname,href:"https://"+host+pathname};
 const realm={};new Function("globalThis",files["adapters/upload-confirmation.js"])(realm);new Function("globalThis",files["adapters/upload-rules.js"])(realm);
 realm.JingSouVisualEntry={scan:()=>{scanCalls++;const delayed=/^kz-late-input-(\d+)$/.exec(mode);if(id==="yandex-kz"){if(delayed&&tick<Number(delayed[1]))return {status:"not-found"};return ready?{status:"input-ready",input}:{status:"not-found"};}if(mode==="yandex-panel-open")return {status:"panel-open",metrics:{probeStrategy:"yandex-cbir-panel"}};if(mode==="google-modal-no-trigger")return {status:"input-ready",input};return mode==="kz-camera"&&!ready?{status:"button-ready",button}:ready?{status:"input-ready",input}:{status:"not-found"};},safeFileInput:()=>true,pinterestSurface:()=>{pinterestSurfaceCalls++;return ready?{status:"input-ready",input}:{status:"button-ready",button}},pinterestDecision:(state,surface)=>surface.status==="button-ready"?{state:"clicked",action:"click"}:{state:"input",action:"upload"},open:()=>{clicks++;ready=true;return {opened:true}}};
 class FileMock{constructor(parts,name,opts){this.parts=parts;this.name=name;this.type=opts.type;}}
 class Transfer{constructor(){this.files=[];this.items={add:x=>this.files.push(x)};}}
 class Ev{constructor(type){this.type=type}}
 const clock={now:()=>tick};const timeout=(f,ms)=>{tick+=ms;f();};
 new Function("globalThis","document","location","Date","setTimeout","fetch","File","DataTransfer","Event",files["adapters/upload-runtime.js"])(realm,doc,location,clock,timeout,async()=>({blob:async()=>({type:"image/png"})}),FileMock,Transfer,Ev);
 return {run:()=>realm.JingSouUploadRuntime.start({engineId:id,origin:location.origin,entryUrl:location.href,dataUrl:"data:image/png;base64,AA==",...(directSelector?{directSelector}:{})}),result:()=>({writes,changes,events,clicks,pinterestSurfaceCalls,scanCalls,locationHost:host,locationPath:location.pathname,evidence:realm.JingSouUploadRuntime.lastEvidence})};
}
async function testRuntime(files){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m)};
 for(const id of ["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au","bing-visual-fr","yandex-tr","yandex-by","yandex-uz","yandex-az","yandex-md","yandex-am","baidu","sogou-visual","pinterest-lens","pinterest-lens-us","pinterest-lens-uk","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"]){
  const f=makeRuntime(files,{id});check(await f.run(),id+" no success "+JSON.stringify(f.result()));const r=f.result();check(r.writes===1&&r.changes===1&&r.events===2&&r.evidence.phase==="FILE_SET"&&r.evidence.confirmed===false,id+" duplicate or missing input");if(id.startsWith("google-lens")||/^yandex-(?:by|uz|az|md|am)$/.test(id))check(r.scanCalls>0,id+" must use provider visual surface adapter");if(id.startsWith("pinterest-lens"))check(r.clicks===1&&r.pinterestSurfaceCalls>0,id+" bypassed the single Pinterest entry controller");n++;
 }
 for(const mode of ["setter-throws","empty","event-throws"]){const f=makeRuntime(files,{id:"google-lens-hk",mode});check(!await f.run(),mode+" unexpectedly succeeded");const r=f.result();check(r.writes===1&&r.evidence.handoffAttempted===true&&r.evidence.phase==="HANDOFF_UNVERIFIED"&&realmNoHandoff(r.evidence)===false,mode+" replayed or lost sticky handoff evidence");n++;}
 const s=makeRuntime(files,{id:"sogou-visual",mode:"sogou-error"});check(!await s.run(),"Sogou rejected not detected");check(s.result().writes===1&&s.result().evidence.errorCode==="SITE_REJECTED_UPLOAD"&&s.result().evidence.handoffAttempted,"Sogou evidence");n++;
 const p=makeRuntime(files,{id:"pinterest-lens-fr",mode:"pinterest-error"});check(await p.run(),"Pinterest new image path");check(p.result().clicks===1&&p.result().writes===1,"Pinterest repeated click");n++;
 const b=makeRuntime(files,{id:"baidu",mode:"blank"});check(!await b.run(),"blank success");check(b.result().writes===0&&b.result().evidence.errorCode==="UPLOAD_PAGE_BLANK"&&!b.result().evidence.handoffAttempted,"blank evidence "+JSON.stringify(b.result()));n++;
 const panelWait=makeRuntime(files,{id:"yandex-by",mode:"yandex-panel-open"});
 check(!await panelWait.run(),"Yandex panel without a file input must not be treated as upload success");
 check(panelWait.result().writes===0&&panelWait.result().clicks===0&&panelWait.result().evidence.errorCode==="UPLOAD_PANEL_INPUT_TIMEOUT"&&!panelWait.result().evidence.handoffAttempted,"Yandex panel wait must not open native picker or assign file");n++;
 const yandexSelector="input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker";
 for(const id of ["yandex-tr","yandex-kz","yandex-kz-reverse-images"]){
  const f=makeRuntime(files,{id,directSelector:yandexSelector});
  check(await f.run(),id+" exact Yandex legacy/observed direct selector failed");
  const r=f.result();check(r.writes===1&&r.changes===1&&r.evidence.phase==="FILE_SET",id+" direct selector handoff evidence");
  n++;
 }
 const googleSelector="input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]";
 const googleScoped=makeRuntime(files,{id:"google-lens-hk",mode:"google-modal-direct",directSelector:googleSelector});
 check(await googleScoped.run(),"Google QdEQIc direct lane should select the modal descendant");
 check(googleScoped.result().writes===1&&googleScoped.result().changes===1&&googleScoped.result().evidence.phase==="FILE_SET",
  "Google QdEQIc direct lane performs exactly one verified file-input handoff");n++;
 const googleNoTrigger=makeRuntime(files,{id:"google-lens-hk",mode:"google-modal-no-trigger",directSelector:googleSelector});
 check(!await googleNoTrigger.run()&&googleNoTrigger.result().writes===0,
  "Google direct lane refuses file handoff when the active QdEQIc modal lacks tAPGc");n++;
 const bg=files["background.js"],probeStart=bg.indexOf("async function probeDirectUploadControl("),probeEnd=bg.indexOf("\n// Page preparation",probeStart);
 check(probeStart>=0&&probeEnd>probeStart&&bg.slice(probeStart,probeEnd).includes("div[jsname='QdEQIc']")&&bg.slice(probeStart,probeEnd).includes("span[jsname='tAPGc'][role='button']")&&bg.slice(probeStart,probeEnd).includes("modal.querySelectorAll"),
  "background direct document binding scopes Google inputs to QdEQIc");n++;
  return n;
}
function realmNoHandoff(evidence){return require("../adapters/upload-confirmation.js").noHandoffEvidence(evidence);}

test("R3.6 scoped visual entries reject unrelated or ambiguous uploads",()=>assert.equal(testEntry(files),113));
test("R3.6 runtime distinguishes regional provider routing, file handoff and bounded Yandex panel timeout",async()=>assert.equal(await testRuntime(files),36));

function blankReloadFixture(bg,files,{mode="recover",id="baidu"}={}){
 const a=bg.indexOf("async function uploadSearchImage("),b=bg.indexOf("// Route categories contain",a);
 if(a<0||b<=a)throw Error("source boundary");
 const url=id==="bing-visual"?"https://www.bing.com/images":"https://graph.baidu.com/pcpage/index?tpl_from=pc",dataUrl="data:image/png;base64,AA==";
 let current=url,valid=true,reloads=0,attempts=0,injections=0;
 const blank={phase:"FAILED",errorCode:"UPLOAD_PAGE_BLANK",handoffAttempted:false,steps:[{stage:"FAILED"}]};
 class FixtureURL{
  constructor(raw){const m=/^(https?):\/\/([^/?#]+)([^?#]*)/.exec(raw);if(!m)throw Error("bad url");this.protocol=m[1]+":";this.hostname=m[2];this.origin=this.protocol+"//"+this.hostname;this.pathname=m[3]||"/";this.href=raw;}
 }
 const chrome={tabs:{reload:async()=>{reloads++;if(mode==="navigated")current="https://other.test/";if(mode==="cancelled")valid=false;}},
 scripting:{executeScript:async req=>{
  if(req.files){injections++;return [{frameId:0,documentId:"doc-1"}];}
  attempts++;
  const evidence=mode==="attempted"?{...blank,handoffAttempted:true}:mode==="uncertain"?{phase:"FAILED",errorCode:"UPLOAD_TARGET_CHANGED",handoffAttempted:true,steps:[{stage:"HANDOFF_ATTEMPTED"},{stage:"FAILED"}]}:mode==="not-blank"?{...blank,errorCode:"SITE_REJECTED_UPLOAD",handoffAttempted:true}:mode==="recover"&&attempts>1?{phase:"FILE_SET",handoffAttempted:true,steps:[{stage:"FILE_SET"}]}:blank;
  return [{frameId:0,documentId:"doc-1",result:{uploaded:evidence.phase==="FILE_SET",evidence}}];
 }}};
 const realm={};new Function("globalThis",files["adapters/upload-confirmation.js"])(realm);const deps={URL,chrome,ResourceCollector:{executeBound:async(_chrome,_tabId,expectedUrl,_func,_args,options={})=>({documentId:options.documentId||"doc-1",result:expectedUrl})},injectUploadAdapter:async()=>{},traceCollectorDocument:()=>{},requireCollectorTab:async()=>({id:10,url:current}),uploadHome:()=>url,
  isYandexSearchHost:()=>false,recordBugTraceBatch:()=>{},JingSouUploadConfirmation:realm.JingSouUploadConfirmation,
  isTransientFrameRemoved:()=>false,assertUploadTarget:async(_id,expected,isCurrent)=>{if(current!==expected||!await isCurrent())throw Error("UPLOAD_CANCELLED");},
  waitForTabReady:async()=>true};
 const fn=new Function(...Object.keys(deps),bg.slice(a,b)+"\nreturn uploadSearchImage;")(...Object.values(deps));
 return {run:()=>fn(10,{id,category:"reverse",name:id},dataUrl,"task",()=>valid),result:()=>({reloads,attempts,injections})};
}
async function testBlankReload(bg){
 let n=0;
 for(const mode of ["recover","persist","attempted","not-blank","navigated","cancelled"]){
  const f=blankReloadFixture(bg,files,{mode});let success=false,error="";
  try{const r=await f.run();success=r.status==="input-set"}catch(e){error=e.message}
  const r=f.result();
  if(success!==(mode==="recover"))throw Error("unexpected outcome "+mode+" "+error);
  if(r.reloads!==(["attempted","not-blank"].includes(mode)?0:1))throw Error("unexpected reload "+mode);
  if(r.attempts!==(["recover","persist"].includes(mode)?2:1))throw Error("unexpected upload attempt "+mode);
  n++;
 }
 const uncertain=blankReloadFixture(bg,files,{mode:"uncertain"});
 const outcome=await uncertain.run();
 if(outcome.status!=="unverified")throw Error("ambiguous post-handoff input mutation must continue as unverified read-only observation");
 if(uncertain.result().reloads!==0||uncertain.result().attempts!==1)throw Error("uncertain handoff must never replay the file write");
 n++;
 const f=blankReloadFixture(bg,files,{mode:"persist",id:"bing-visual"});try{await f.run()}catch{}
 if(f.result().reloads!==0)throw Error("unrelated provider reloaded");return n+1;
}
test("R3.6 blank Baidu reload is bounded and forbidden after ambiguous handoff or context change",async()=>assert.equal(await testBlankReload(files["background.js"]),8));
test("background direct selector registry stays aligned with regional runtime identities",()=>{
 const bg=files["background.js"],start=bg.indexOf("function directUploadSelector("),end=bg.indexOf("async function probeDirectUploadControl(",start);
 assert.ok(start>=0&&end>start,"background direct selector source boundary");
 const direct=new Function("allowedRegionalEntry","isYandexTrUploadRoute",bg.slice(start,end)+"\nreturn directUploadSelector;")(()=>true,engine=>engine?.id==="yandex-tr");
 const cases=[
  ...["bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk"].map(id=>[id,"#sb_fileinput[type=file],#sbi_file[type=file]"]),
  ...["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au"].map(id=>[id,"input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]"]),
  ...["pinterest-lens","pinterest-lens-us","pinterest-lens-uk","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"].map(id=>[id,"#lens-file-upload[data-test-id='lens-file-upload'][type='file']"]),
  ["yandex-tr","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"],["yandex-kz","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"],["yandex-kz-reverse-images","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"]
 ];
 for(const [id,selector] of cases)assert.equal(direct({id,category:"reverse"},"https://fixture.example/"),selector,id+" background selector mismatch");
});
test("Yandex KZ Images uses the exact regional route and hands off without clicking a native picker",async()=>{
 const f=makeRuntime(files,{id:"yandex-kz"});
 assert.equal(f.result().locationHost,"yandex.kz","the fixture must use the Kazakhstan host");
 assert.equal(f.result().locationPath,"/images/","the fixture must use the Images route");
 assert.equal(await f.run(),true);
 const r=f.result();
 assert.equal(r.clicks,0,"the exact file input is assigned directly; no native picker label is clicked");
 assert.equal(r.writes,1,"the exact provider file input is written once");
 assert.equal(r.changes,1,"one change event follows the file write");
 assert.equal(r.evidence.phase,"FILE_SET");
});
test("Yandex KZ waits for a delayed exact file input on the Kazakhstan Images route within the 60s budget",async()=>{
 for(const delay of [20000,30000,50000]){
  const f=makeRuntime(files,{id:"yandex-kz",mode:"kz-late-input-"+delay});
  assert.equal(f.result().locationHost,"yandex.kz");
  assert.equal(f.result().locationPath,"/images/");
  assert.equal(await f.run(),true,"exact input mounted at "+delay+"ms must be handed off");
  const r=f.result();assert.equal(r.clicks,0,"no camera or native picker click is inferred");assert.equal(r.writes,1,"one file assignment at "+delay+"ms");assert.equal(r.changes,1,"one change event at "+delay+"ms");assert.equal(r.evidence.phase,"FILE_SET");
 }
 const beyond=makeRuntime(files,{id:"yandex-kz",mode:"kz-late-input-65000"});
 assert.equal(beyond.result().locationHost,"yandex.kz");
 assert.equal(beyond.result().locationPath,"/images/");
 assert.equal(await beyond.run(),false,"exact input after the 60s provider budget must time out");
 assert.equal(beyond.result().clicks,0);assert.equal(beyond.result().writes,0);
 assert.equal(beyond.result().evidence.errorCode,"UPLOAD_CONTROL_INIT_TIMEOUT");
 assert.equal(uploadConfirmation.classify("UPLOAD_CONTROL_INIT_TIMEOUT"),"UPLOAD_CONTROL_INIT_TIMEOUT");
 const retry=uploadConfirmation.retry({errorCode:"UPLOAD_CONTROL_INIT_TIMEOUT",phase:"FAILED",attempt:0,taskCurrent:true});
 assert.equal(retry.allowed,false,"timeout must not trigger an automatic upload replay");
 assert.equal(retry.reason,"REQUIRES_USER_OR_CHANGED_SITE");
});
test("gallery grouped mode can select several collapsed site groups and dispatch them as one batch",()=>{
 const html=files["gallery.html"],js=files["gallery.js"];
 for(const id of ["engineGroupBatchControls","selectAllEngineGroups","invertEngineGroups","clearEngineGroups","batchSearchEngineGroups","engineGroupBatchStatus"])assert.ok(html.includes('id="'+id+'"'),"missing gallery group control "+id);
 assert.ok(js.includes("sourceConsoleSelectedGroups")&&js.includes("sourceConsoleGroupRows"),"group selection state is missing");
 assert.ok(js.includes("data-engine-group-select"),"collapsed group summaries must expose selection checkboxes");
 assert.ok(js.includes("function changeEngineGroupSelection(action)"),"select-all/invert/clear behavior is missing");
 assert.ok(js.includes("async function openSelectedEngineGroups()"),"batch action is missing");
 assert.match(js,/return openEngineGroup\("批量分组搜索"[\s\S]{0,260}engines\)/,"selected groups must flow into one shared batch dispatcher");
 assert.match(js,/const grouped=mode==="all"\|\|mode==="task"/,"batch controls must use existing grouped display modes");
 assert.equal(js.split("function sourceConsoleSignature(s){").length-1,1,"gallery source helper must not be duplicated");
});
test("regional Google, Bing and Pinterest direct selectors match the exact runtime engine identity",async()=>{
 const cases=[
  ...["bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk"].map(id=>[id,"#sb_fileinput[type=file],#sbi_file[type=file]"]),
  ...["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au"].map(id=>[id,"input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]"]),
  ...["pinterest-lens","pinterest-lens-us","pinterest-lens-uk","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"].map(id=>[id,"#lens-file-upload[data-test-id='lens-file-upload'][type='file']"]),
  ["yandex-tr","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"],
  ["yandex-kz","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"],["yandex-kz-reverse-images","input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"]
 ];
 for(const [id,directSelector] of cases){
  const f=makeRuntime(files,{id,directSelector});
  assert.equal(await f.run(),true,id+" direct handoff failed");
  const r=f.result();
  assert.equal(r.writes,1,id+" must set exactly one file");
  assert.equal(r.changes,1,id+" must dispatch one change event");
  assert.equal(r.evidence.phase,"FILE_SET",id+" must retain FILE_SET evidence");
 }
 const wrong=makeRuntime(files,{id:"bing-visual-us",directSelector:"input[type=file]"});
 assert.equal(await wrong.run(),false,"wrong regional selector must fail closed");
 assert.equal(wrong.result().writes,0,"wrong selector must not mutate file input");
 assert.equal(wrong.result().evidence.errorCode,"UPLOAD_TARGET_CHANGED");
});

test("regional upload routes preserve configured markets and reject cross-region entry pages",()=>{
 const bg=files["background.js"];
 const extract=(start,end,label)=>{
  const a=bg.indexOf(start),b=bg.indexOf(end,a);
  assert.ok(a>=0&&b>a,label+" source bounds");
  return bg.slice(a,b);
 };
 const helpers=[
  extract("function uploadHome(engine) {","\nfunction shouldAutoUploadLocalImage","uploadHome"),
  extract("function isYandexSearchHost(host) {","\nfunction safeInitFailureCode","Yandex host policy"),
  extract("function isYandexTrUploadRoute(engine,raw){","\nfunction directUploadSelector","Yandex TR route"),
  extract("function allowedRegionalEntry(engine,url){","\nasync function resolveQueuedEntry","regional entry policy"),
  extract("function directUploadSelector(engine,entryUrl){","\nasync function probeDirectUploadControl","direct upload selector")
 ].join("\n");
 const policy=require("../adapters/google-region-policy.js");
 const api=new Function("JingSouGoogleRegionPolicy","URL",helpers+
  "\nreturn {uploadHome,allowedRegionalEntry,directUploadSelector};")(policy,URL);
 const catalog=new Function("URL",fs.readFileSync("engines.js","utf8")+"\nreturn ENGINE_CATALOG;")(URL);
 const get=id=>{const row=catalog.find(x=>x.id===id);assert.ok(row,"catalog engine "+id);return row;};
 const googleIds=["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au"];
 const googleSelector="input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]";
 for(const id of googleIds){
  const engine=get(id),home=api.uploadHome(engine);
  assert.ok(home.startsWith("https://"),id+" regional home");
  assert.equal(api.allowedRegionalEntry(engine,home),true,id+" exact Google market home");
  assert.equal(api.directUploadSelector(engine,home),googleSelector,id+" exact Google upload selector");
  const unknown=new URL(home);unknown.searchParams.set("untrusted","1");
  assert.equal(api.allowedRegionalEntry(engine,unknown.href),false,id+" rejects unrecognized landing query");
 }
 const bingIds=["bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk"];
 const bingSelector="#sb_fileinput[type=file],#sbi_file[type=file]";
 for(const id of bingIds){
  const engine=get(id),home=api.uploadHome(engine);
  assert.equal(api.allowedRegionalEntry(engine,home),true,id+" exact Bing market home");
  assert.equal(api.directUploadSelector(engine,home),bingSelector,id+" exact Bing upload selector");
  const wrongMarket=new URL(home);wrongMarket.searchParams.set("mkt","zz-ZZ");
  assert.equal(api.allowedRegionalEntry(engine,wrongMarket.href),false,id+" rejects a different market");
  const unknown=new URL(home);unknown.searchParams.set("unexpected","1");
  assert.equal(api.allowedRegionalEntry(engine,unknown.href),false,id+" rejects unrelated query parameters");
  if(id==="bing-visual-uk")assert.equal(home,"https://www.bing.com/images?mkt=en-GB&setlang=en-gb","UK keeps the observed en-GB/en-gb pair");
  if(id==="bing-visual-au")assert.equal(home,"https://www.bing.com/images?mkt=en-AU&setlang=en","AU keeps the observed en-AU/en pair");
 }
 const pinterestIds=["pinterest-lens","pinterest-lens-us","pinterest-lens-uk","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"];
 const pinterestSelector="#lens-file-upload[data-test-id='lens-file-upload'][type='file']";
 for(const id of pinterestIds){
  const engine=get(id),home=api.uploadHome(engine);
  assert.equal(api.allowedRegionalEntry(engine,home),true,id+" exact Pinterest Lens page");
  assert.equal(api.directUploadSelector(engine,home),pinterestSelector,id+" exact Pinterest file identity");
  if(id!=="pinterest-lens"){
   const wrongHost=new URL(home);wrongHost.hostname=id==="pinterest-lens-jp"?"uk.pinterest.com":"jp.pinterest.com";
   assert.equal(api.allowedRegionalEntry(engine,wrongHost.href),false,id+" rejects a different Pinterest region");
  }
 }
 const yandexIds=["yandex","yandex-ru","yandex-by","yandex-uz","yandex-az","yandex-md","yandex-am"];
 for(const id of yandexIds){
  const engine=get(id),home=api.uploadHome(engine);
  assert.equal(api.allowedRegionalEntry(engine,home),true,id+" exact Yandex market home");
  const wrongHost=new URL(home);wrongHost.hostname=id==="yandex-by"?"yandex.uz":"yandex.by";
  assert.equal(api.allowedRegionalEntry(engine,wrongHost.href),false,id+" rejects another Yandex market");
 }
 const tr=get("yandex-tr"),trHome=api.uploadHome(tr);
 assert.equal(trHome,"https://www.yandex.com.tr/gorsel/search?rpt=imageview","Yandex TR stays on its Gorsel CBIR route");
 assert.equal(api.allowedRegionalEntry(tr,trHome),true,"Yandex TR Gorsel upload route");
 assert.equal(api.allowedRegionalEntry(tr,"https://www.yandex.com.tr/images/"),false,"Yandex TR must not switch to /images/");
 assert.equal(api.directUploadSelector(tr,trHome),"input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker");
 const kzCanonical=get("yandex-kz"),kzAlias=get("yandex-kz-reverse-images");
 assert.equal(api.uploadHome(kzCanonical),"https://yandex.kz/images/","KZ canonical entry uses Images");
 assert.equal(api.allowedRegionalEntry(kzCanonical,api.uploadHome(kzCanonical)),true,"KZ canonical Images upload route");
 assert.equal(api.directUploadSelector(kzCanonical,api.uploadHome(kzCanonical)),"input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker");
 assert.equal(api.allowedRegionalEntry(kzAlias,api.uploadHome(kzAlias)),true,"legacy KZ ID resolves to the same Images route");
 assert.equal(api.directUploadSelector(kzAlias,api.uploadHome(kzAlias)),"input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker");
});
