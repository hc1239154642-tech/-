'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const selectionSource=fs.readFileSync(path.join(root,'selection.js'),'utf8');
const popupSource=fs.readFileSync(path.join(root,'popup.js'),'utf8');
const backgroundSource=fs.readFileSync(path.join(root,'background.js'),'utf8');
function target(extra={}){
 const listeners=new Map();
 return Object.assign({listeners,
  addEventListener(type,handler){const rows=listeners.get(type)||[];rows.push(handler);listeners.set(type,rows);},
  removeEventListener(type,handler){const rows=listeners.get(type)||[];listeners.set(type,rows.filter(x=>x!==handler));},
  async dispatch(type,values={}){const event=Object.assign({target:this,currentTarget:this,preventDefault(){this.defaultDefaulted=true;}},values);for(const fn of [...(listeners.get(type)||[])])await fn(event);return event;}
 },extra);
}
function fixture({response={ok:true},reject=false}={}){
 const sent=[],children=[],timers=[];
 const rootNode=target({children,append(...nodes){children.push(...nodes);nodes.forEach(n=>n.parent=rootNode);}});
 const document=target({visibilityState:'visible',documentElement:rootNode,createElement(tag){
  return target({tag,style:{},textContent:'',removed:false,captured:null,
   append(...nodes){this.children??=[];this.children.push(...nodes);},
   remove(){this.removed=true;if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},
   setPointerCapture(id){this.captured=id;},hasPointerCapture(id){return this.captured===id;},
   releasePointerCapture(id){if(this.captured===id)this.captured=null;}
  });
 }});
 const window=target({__jingsouSelecting:false,innerWidth:1280,innerHeight:720,setTimeout(fn){timers.push(fn);return timers.length;}});
 const chrome={runtime:{sendMessage:async msg=>{sent.push(msg);if(reject)throw Error('receiver unavailable');return response;}}};
 vm.runInNewContext(selectionSource,{window,document,chrome,console:{warn(){}}});
 return {window,document,overlay:children[0],sent,children,timers};
}
const pointer=(id,x,y,extra={})=>({pointerId:id,pointerType:'mouse',isPrimary:true,button:0,clientX:x,clientY:y,...extra});
async function down(f){await f.overlay.dispatch('pointerdown',pointer(7,10,20));}
async function testPointerLifecycle(){
 const f=fixture();A.equal(f.window.__jingsouSelecting,true);await down(f);
 await f.document.dispatch('pointermove',pointer(7,110,150));
 A.equal(f.overlay.children[0].style.width,'100px');A.equal(f.overlay.children[0].style.height,'130px');
 await f.document.dispatch('pointerup',pointer(7,110,150));
 A.equal(f.sent.length,1);A.equal(f.sent[0].type,'areaSelected');
 A.equal(JSON.stringify(f.sent[0].rect),JSON.stringify({x:10,y:20,width:100,height:130,viewportWidth:1280,viewportHeight:720}));
 A.equal(f.overlay.removed,true);A.equal(f.window.__jingsouSelecting,false);
 console.log('PASS pointer drag emits exact viewport receipt and cleans listeners/overlay');
}
async function testCancellation(){
 for(const [name,action] of [
  ['pointercancel',f=>f.document.dispatch('pointercancel',pointer(7,30,40))],
  ['lostpointercapture',f=>f.overlay.dispatch('lostpointercapture',pointer(7,30,40))],
  ['blur',f=>f.window.dispatch('blur')],
  ['pagehide',f=>f.window.dispatch('pagehide')],
  ['visibilitychange',async f=>{f.document.visibilityState='hidden';await f.document.dispatch('visibilitychange');}],
  ['Escape',f=>f.document.dispatch('keydown',{key:'Escape'})]
 ]){
  const f=fixture();await down(f);await action(f);A.equal(f.window.__jingsouSelecting,false,name);A.equal(f.overlay.removed,true,name);A.equal(f.sent.length,0,name);
 }
 console.log('PASS pointercancel/lost capture/blur/pagehide/hidden tab/Escape all cancel without partial screenshot');
}
async function testGuardsAndFailureFeedback(){
 const right=fixture();await right.overlay.dispatch('pointerdown',pointer(7,10,20,{button:2}));await right.document.dispatch('pointerup',pointer(7,100,100));A.equal(right.sent.length,0);
 const mismatch=fixture();await down(mismatch);await mismatch.document.dispatch('pointerup',pointer(8,100,100));A.equal(mismatch.sent.length,0);await mismatch.document.dispatch('pointercancel',pointer(7,10,20));
 const tiny=fixture();await down(tiny);await tiny.document.dispatch('pointerup',pointer(7,15,25));A.equal(tiny.sent.length,0);
 const denied=fixture({response:{ok:false,error:'capture permission denied'}});await down(denied);await denied.document.dispatch('pointerup',pointer(7,100,100));A.ok(denied.children.some(n=>n.textContent.includes('capture permission denied')));
 const rejected=fixture({reject:true});await down(rejected);await rejected.document.dispatch('pointerup',pointer(7,100,100));A.ok(rejected.children.some(n=>n.textContent.includes('receiver unavailable')));
 console.log('PASS secondary/mismatched/tiny selection rejected; message failures are visible');
}
async function testPopupAndBackgroundBridge(){
 const start=popupSource.indexOf('async function startAreaCapture()'),end=popupSource.indexOf('async function extractImages()',start);A.ok(start>=0&&end>start);
 const code=popupSource.slice(start,end);
 async function popupRun({response={ok:true},reject=false}={}){
  const calls=[],status=[],closed=[];
  const ctx=vm.createContext({setStatus:x=>status.push(String(x)),chrome:{runtime:{sendMessage:async m=>{calls.push(m);if(reject)throw Error('background unavailable');return response;}}},window:{close:()=>closed.push(true)}});
  vm.runInContext(code,ctx);await ctx.startAreaCapture();return {calls,status,closed};
 }
 const success=await popupRun();A.equal(JSON.stringify(success.calls),JSON.stringify([{type:'startAreaCapture'}]));A.equal(success.closed.length,1);
 const denied=await popupRun({response:{ok:false,error:'permission denied'}});A.ok(denied.status.at(-1).includes('permission denied'));A.equal(denied.closed.length,0);
 const rejected=await popupRun({reject:true});A.ok(rejected.status.at(-1).includes('background unavailable'));A.equal(rejected.closed.length,0);
 A.ok(backgroundSource.includes('files: ["selection.js"]'));A.ok(backgroundSource.includes('if (message.type === "areaSelected")'));A.ok(backgroundSource.includes('finishAreaCapture(message.rect, _sender.tab)'));
 console.log('PASS popup startAreaCapture receipts and background sender-tab bridge');
}
async function testCropHandoff(){
 const start=backgroundSource.indexOf('async function finishAreaCapture(rect, tab) {'),end=backgroundSource.indexOf('\nasync function blobToDataUrl',start);A.ok(start>=0&&end>start);
 const calls=[],saved=[],draws=[],blob={type:'image/png',arrayBuffer:async()=>new Uint8Array([1]).buffer};
 class Canvas{constructor(w,h){this.width=w;this.height=h;}getContext(){return {drawImage:(...args)=>draws.push(args)};}async convertToBlob(){return blob;}}
 const ctx=vm.createContext({chrome:{tabs:{captureVisibleTab:async(id,opt)=>{calls.push(['capture',id,opt]);return 'data:image/png;base64,AA==';},create:async opt=>calls.push(['tab',opt])},action:{openPopup:async()=>calls.push(['popup'])},runtime:{getURL:p=>'chrome-extension://test/'+p},storage:{local:{set:async x=>saved.push(x)}}},fetch:async()=>({blob:async()=>blob}),createImageBitmap:async()=>({width:1280,height:720}),OffscreenCanvas:Canvas,blobToDataUrl:async()=> 'data:image/png;base64,BB==',Date:{now:()=>1234}});
 vm.runInContext(backgroundSource.slice(start,end),ctx);
 await ctx.finishAreaCapture({x:10,y:20,width:100,height:80,viewportWidth:1280,viewportHeight:720},{windowId:44});
 A.equal(JSON.stringify(calls),JSON.stringify([['capture',44,{format:'png'}],['popup']]));
 A.equal(JSON.stringify(draws[0].slice(1)),JSON.stringify([10,20,100,80,0,0,100,80]));
 A.equal(JSON.stringify(saved),JSON.stringify([{pendingCapture:{dataUrl:'data:image/png;base64,BB==',createdAt:1234}}]));
 console.log('PASS visible-tab crop, durable pendingCapture and popup handoff');
}
(async()=>{await testPointerLifecycle();await testCancellation();await testGuardsAndFailureFeedback();await testPopupAndBackgroundBridge();await testCropHandoff();console.log('TOTAL 5 PASS');})().catch(error=>{console.error(error);process.exitCode=1;});
