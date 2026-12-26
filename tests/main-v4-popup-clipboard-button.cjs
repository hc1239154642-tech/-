'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(process.env.PASTE_SOURCE||path.join(root,'popup.js'),'utf8'),manifest=JSON.parse(fs.readFileSync(process.env.PASTE_MANIFEST||path.join(root,'manifest.json'),'utf8'));
const code=source.slice(source.indexOf('function handlePaste('),source.indexOf('async function captureVisible('));
const pickerCode=source.slice(source.indexOf('function openLocalImagePicker('),source.indexOf('function bindEvents('));
function fixture({allow=true,items,fail=false,unsupported=false,permissionFail=false,readHook,getHook}={}){
 const state={imageInputRevision:1,loadingImage:false,rotating:false},button={disabled:false},search={disabled:false},calls=[],loaded=[],status=[];
 const blob=new Blob(['fixture'],{type:'image/png'});
 const image={types:['text/plain','image/png'],getType:async type=>{calls.push('get:'+type);getHook?.(state);return blob}};
 const ctx=vm.createContext({state,File,$:id=>id==='#pasteImage'?button:search,setStatus:v=>status.push(v),loadFile:async f=>{loaded.push(f);state.imageInputRevision++},chrome:{permissions:{request:async x=>{calls.push('request:'+x.permissions.join(','));if(permissionFail)throw Error('denied');return allow}}},navigator:unsupported?{}:{clipboard:{read:async()=>{calls.push('read');readHook?.(state);if(fail)throw Error('read failed');return items??[image]}}}});
 vm.runInContext(code,ctx);return {ctx,state,button,search,calls,loaded,status,blob,run:()=>ctx.pasteFromClipboard()};
}
function pickerElement(){
 const element={handlers:Object.create(null),files:[],value:"",showCalls:0,clickCalls:0,classes:[],
  classList:{add(name){element.classes.push("+"+name)},remove(name){element.classes.push("-"+name)}},
  addEventListener(type,handler){(this.handlers[type]??=[]).push(handler)},
  click(){this.clickCalls++},
  showPicker(){this.showCalls++},
  dispatch(type,extra={}){const event={target:this,currentTarget:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},stopPropagation(){this.propagationStopped=true},...extra};for(const handler of this.handlers[type]||[])handler(event);return event;}
 };
 return element;
}
function pickerFixture({showPicker=true,showFail=false,clickFail=false}={}){
 const dropZone=pickerElement(),chooseFile=pickerElement(),fileInput=pickerElement();
 if(!showPicker)fileInput.showPicker=undefined;
 else fileInput.showPicker=function(){this.showCalls++;if(showFail)throw Error("showPicker blocked");};
 fileInput.click=function(){this.clickCalls++;if(clickFail)throw Error("click blocked");};
 const elements={"#dropZone":dropZone,"#chooseFile":chooseFile,"#fileInput":fileInput};
 const status=[],loaded=[];
 const ctx=vm.createContext({$:selector=>elements[selector],setStatus:value=>status.push(String(value)),loadFiles:files=>loaded.push([...files]),console:{warn(){},error(){}}});
 vm.runInContext(pickerCode,ctx);
 const ready=ctx.bindLocalImagePickerEvents();
 return {ctx,dropZone,chooseFile,fileInput,status,loaded,ready};
}
function extractionFixture({reject=false,response={ok:true,count:3}}={}){
 const status=[],calls=[];
 const ctx=vm.createContext({
  setStatus:value=>status.push(String(value)),
  chrome:{runtime:{sendMessage:async message=>{calls.push(message);if(reject)throw Error("Receiving end does not exist");return response;}}},
  console:{error(){}}
 });
 const code=source.slice(source.indexOf('async function extractImages()'),source.indexOf('async function gatherAllPages()'));
 if(!code.startsWith('async function extractImages()')||!code.includes('async function extractImages'))throw Error('extractImages source boundary');
 vm.runInContext(code,ctx);
 return {ctx,status,calls,run:()=>ctx.extractImages()};
}
function bitmapFixture({context=true,encodeFail=false,drawFail=false}={}) {
 const bitmap={width:2,height:3,closeCalls:0,close(){this.closeCalls++}},state={draws:0};
 class Canvas {
  constructor(width,height){this.width=width;this.height=height;}
  getContext(){return context?{drawImage(image,x,y){state.draws++;if(drawFail)throw Error('draw failed');}}:null;}
  async convertToBlob(options){if(encodeFail)throw Error('encode failed');return {type:options.type,width:this.width,height:this.height};}
 }
 const start=source.indexOf('async function toPng('),end=source.indexOf('\nfunction setStatus',start);
 if(start<0||end<=start)throw Error('toPng source boundary');
 const ctx=vm.createContext({createImageBitmap:async()=>bitmap,OffscreenCanvas:Canvas});
 vm.runInContext(source.slice(start,end),ctx);
 return {bitmap,state,run:()=>ctx.toPng(new Blob(['fixture'],{type:'image/jpeg'}))};
}
const cases={
 'read permission is optional only':async()=>{A.ok(manifest.optional_permissions.includes('clipboardRead'));A.ok(!manifest.permissions.includes('clipboardRead'));},
 'explicit click requests permission and loads same file path':async()=>{const f=fixture();await f.run();A.deepEqual(f.calls,['request:clipboardRead','read','get:image/png']);A.equal(f.loaded.length,1);A.equal(f.loaded[0].type,'image/png');A.equal(f.button.disabled,false);},
 'denied permission never reads':async()=>{const f=fixture({allow:false});await f.run();A.deepEqual(f.calls,['request:clipboardRead']);A.equal(f.loaded.length,0);A.match(f.status.at(-1),/未授权/);},
 'permission error retains Ctrl+V fallback':async()=>{const f=fixture({permissionFail:true});await f.run();A.equal(f.loaded.length,0);A.match(f.status.at(-1),/Ctrl\+V/);A.equal(f.button.disabled,false);},
 'clipboard read failure retains preview':async()=>{const f=fixture({fail:true});await f.run();A.equal(f.loaded.length,0);A.equal(f.state.imageInputRevision,1);A.match(f.status.at(-1),/Ctrl\+V/);},
 'empty or text-only clipboard not imported':async()=>{const f=fixture({items:[{types:['text/plain'],getType:async()=>{throw Error('must not read text')}}]});await f.run();A.equal(f.loaded.length,0);A.match(f.status.at(-1),/没有图片/);},
 'unsupported browser fallback':async()=>{const f=fixture({unsupported:true});await f.run();A.equal(f.calls.length,0);A.match(f.status.at(-1),/Ctrl\+V/);},
 'new image during clipboard read is not overwritten':async()=>{const f=fixture({readHook:s=>s.imageInputRevision++});await f.run();A.equal(f.loaded.length,0);A.equal(f.calls.includes('get:image/png'),false);},
 'new image during blob read is not overwritten':async()=>{const f=fixture({getHook:s=>s.imageInputRevision++});await f.run();A.equal(f.loaded.length,0);},
 'search or preprocessing blocks new clipboard read':async()=>{const f=fixture();f.search.disabled=true;await f.run();f.search.disabled=false;f.state.loadingImage=true;await f.run();A.equal(f.calls.length,0);},
 'double-click shares one read':async()=>{const f=fixture();await Promise.all([f.run(),f.run()]);A.equal(f.calls.filter(x=>x==='read').length,1);A.equal(f.loaded.length,1);},
 'Ctrl+V existing path does not request permission':async()=>{const f=fixture({allow:false});const file=new File([f.blob],'paste.png',{type:'image/png'});f.ctx.handlePaste({clipboardData:{items:[{type:'image/png',getAsFile:()=>file}]}});A.equal(f.loaded[0],file);A.equal(f.calls.length,0);},
 'file picker listeners are registered before async popup initialization':async()=>{const bind=source.indexOf('bindLocalImagePickerEvents();'),init=source.indexOf('void init().catch');A.ok(bind>=0&&init>bind);const f=pickerFixture();A.equal(f.ready,true);},
 'choose button calls showPicker synchronously':async()=>{const f=pickerFixture();f.chooseFile.dispatch('click');A.equal(f.fileInput.showCalls,1);A.equal(f.fileInput.clickCalls,0);A.match(f.status.at(-1),/Windows/);},
 'preview surface calls the same native picker':async()=>{const f=pickerFixture();f.dropZone.dispatch('click',{target:{id:'preview'}});A.equal(f.fileInput.showCalls,1);},
 'drop zone does not recursively open picker for input target':async()=>{const f=pickerFixture();f.dropZone.dispatch('click',{target:f.fileInput});A.equal(f.fileInput.showCalls,0);},
 'older browser falls back to input click':async()=>{const f=pickerFixture({showPicker:false});f.chooseFile.dispatch('click');A.equal(f.fileInput.clickCalls,1);A.match(f.status.at(-1),/Windows/);},
 'showPicker exception falls back to input click':async()=>{const f=pickerFixture({showFail:true});f.chooseFile.dispatch('click');A.equal(f.fileInput.showCalls,1);A.equal(f.fileInput.clickCalls,1);A.match(f.status.at(-1),/回退/);},
 'both picker APIs failing gives explicit error':async()=>{const f=pickerFixture({showFail:true,clickFail:true});f.chooseFile.dispatch('click');A.match(f.status.at(-1),/无法打开 Windows 本地文件选择窗口/);},
 'file change forwards every selected file and resets input':async()=>{const f=pickerFixture(),one={name:'one.png'},two={name:'two.png'};f.fileInput.files=[one,two];f.fileInput.value='C:\\fakepath\\one.png';f.fileInput.dispatch('change');A.equal(f.loaded.length,1);A.equal(f.loaded[0].length,2);A.equal(f.loaded[0][0],one);A.equal(f.loaded[0][1],two);A.equal(f.fileInput.value,'');},
 'empty file change preserves current reference':async()=>{const f=pickerFixture();f.fileInput.dispatch('change');A.equal(f.loaded.length,0);A.match(f.status.at(-1),/当前参考图保持不变/);},
 'cancel leaves current reference untouched':async()=>{const f=pickerFixture();f.fileInput.dispatch('cancel');A.equal(f.loaded.length,0);A.match(f.status.at(-1),/已取消选择图片/);},
 'drag and drop remains wired to the same loadFiles path':async()=>{const f=pickerFixture(),files=[{name:'drop.png'}];const over=f.dropZone.dispatch('dragover');A.equal(over.defaultPrevented,true);A.ok(f.dropZone.classes.includes('+drag'));f.dropZone.dispatch('drop',{dataTransfer:{files}});A.ok(f.dropZone.classes.includes('-drag'));A.equal(f.loaded.length,1);A.equal(f.loaded[0][0],files[0]);},
 'webpage extraction success reports the returned image count':async()=>{const f=extractionFixture();await f.run();A.equal(f.calls.length,1);A.equal(f.calls[0].type,'extractPageImages');A.match(f.status[0],/正在分析/);A.match(f.status.at(-1),/已提取 3 张图片/);},
 'webpage extraction backend rejection is caught and surfaced':async()=>{const f=extractionFixture({reject:true});await f.run();A.match(f.status[0],/正在分析/);A.match(f.status.at(-1),/网页图片提取失败：Receiving end does not exist/);},
 'webpage extraction negative acknowledgement is surfaced':async()=>{const f=extractionFixture({response:{ok:false,error:'网页图片提取已关闭'}});await f.run();A.match(f.status.at(-1),/网页图片提取已关闭/);},
 'bitmap closes after successful PNG conversion':async()=>{const f=bitmapFixture(),out=await f.run();A.equal(out.type,'image/png');A.equal(f.state.draws,1);A.equal(f.bitmap.closeCalls,1);},
 'bitmap closes when canvas context is unavailable':async()=>{const f=bitmapFixture({context:false});let error;try{await f.run();}catch(e){error=e;}A.ok(error);A.match(error.message,/无法建立图片转换画布/);A.equal(f.bitmap.closeCalls,1);},
 'bitmap closes when drawing throws':async()=>{const f=bitmapFixture({drawFail:true});let error;try{await f.run();}catch(e){error=e;}A.equal(error?.message,'draw failed');A.equal(f.bitmap.closeCalls,1);},
 'bitmap closes when PNG encoding rejects':async()=>{const f=bitmapFixture({encodeFail:true});let error;try{await f.run();}catch(e){error=e;}A.equal(error?.message,'encode failed');A.equal(f.bitmap.closeCalls,1);}
};
(async()=>{let failed=0;for(const [name,run] of Object.entries(cases)){try{await run();console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}}console.log('TOTAL',Object.keys(cases).length-failed,'/',Object.keys(cases).length);if(failed)process.exitCode=1;})();
