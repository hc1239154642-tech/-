'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),R=require('../image-rotation');
let n=0;function pass(name){console.log('PASS',++n,name);}
function expectEvent(source,start,end,ids,state,fnName,spy){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 A.ok(a>=0&&b>a,'handler snippet exists: '+start);
 const els=new Map();
 for(const id of ids)els.set(id,{value:'',listeners:{},addEventListener(type,fn){this.listeners[type]=fn;}});
 const ctx={$:id=>els.get(id),$$:()=>[],state,[fnName]:spy,selectRotationBatch:value=>spy(value),Number};
 vm.runInNewContext(source.slice(a,b),ctx);
 return els;
}
async function main(){
 A.equal(R.normalize(-450),270);A.equal(R.normalize(360),0);A.equal(R.normalize(23.5),23.5);A.throws(()=>R.normalize(NaN));A.throws(()=>R.normalize(Infinity));
 A.deepEqual(R.bounds(1664,1108,90),{width:1108,height:1664});A.deepEqual(R.bounds(1664,1108,180),{width:1664,height:1108});
 const angled=R.bounds(1664,1108,23.5);A.ok(angled.width>1664&&angled.height>1108);pass('rotation normalization and geometric bounds cover negative, full-turn, quarter-turn and arbitrary angles');
 function env(width,height,decodeFails=false){
  let canvasCreated=false,draw=[];
  class FakeImage{constructor(){this.naturalWidth=width;this.naturalHeight=height;this.src='';}async decode(){if(decodeFails)throw Error('decode failed');}}
  const ctx2d={fillRect:(...x)=>draw.push(['fillRect',...x]),translate:(...x)=>draw.push(['translate',...x]),rotate:x=>draw.push(['rotate',x]),drawImage:(...x)=>draw.push(['drawImage',...x])};
  const document={createElement(name){A.equal(name,'canvas');canvasCreated=true;return {width:0,height:0,getContext:()=>ctx2d,toDataURL:()=>'data:image/png;base64,rotated'};}};
  const context=vm.createContext({Image:FakeImage,document});
  vm.runInContext(fs.readFileSync('image-rotation.js','utf8'),context,{filename:'image-rotation.js'});
  return {api:context.JingSouImageRotation,created:()=>canvasCreated,draw};
 }
 const zero=env(1664,1108),source='data:image/jpeg;base64,original';
 const unchanged=await zero.api.rotate(source,360);A.equal(unchanged.dataUrl,source);A.equal(unchanged.angle,0);A.equal(zero.created(),false);pass('zero/full-turn rotation preserves original bytes without canvas re-encoding');
 const quarter=env(1664,1108),out=await quarter.api.rotate(source,90);
 A.equal(out.width,1108);A.equal(out.height,1664);A.equal(out.dataUrl,'data:image/png;base64,rotated');A.ok(quarter.created());A.ok(quarter.draw.some(x=>x[0]==='rotate'&&Math.abs(x[1]-Math.PI/2)<1e-9));pass('real rotate path creates non-cropped canvas, rotates and exports image');
 const invalid=env(100,100);await A.rejects(()=>invalid.api.rotate('https://example.com/a.jpg',90),/请先读取图片/);
 const decode=env(100,100,true);await A.rejects(()=>decode.api.rotate(source,90),/decode failed/);
 const huge=env(16384,16384);await A.rejects(()=>huge.api.rotate(source,45),/安全上限/);pass('non-data URL, decode failure and oversized canvas are rejected');
 const popup=fs.readFileSync('popup.js','utf8'),popupCalls=[];
 const pe=expectEvent(popup,'$("#batchRotationIndex").onchange','$$(".top-tab")',['#batchRotationIndex','#popupLeft','#popupRight','#popupAngle','#popupReset'],{rotationAngle:90},'rotatePopup',v=>popupCalls.push(v));
 pe.get('#batchRotationIndex').value='2';pe.get('#batchRotationIndex').onchange();A.equal(popupCalls.at(-1),2);
 pe.get('#popupLeft').onclick();A.equal(popupCalls.at(-1),0);
 pe.get('#popupRight').onclick();A.equal(popupCalls.at(-1),180);
 pe.get('#popupReset').onclick();A.equal(popupCalls.at(-1),0);
 pe.get('#popupAngle').value='23.5';let prevented=false,stopped=false;pe.get('#popupAngle').listeners.keydown({key:'Enter',currentTarget:pe.get('#popupAngle'),preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
 A.equal(popupCalls.at(-1),'23.5');A.equal(prevented,true);A.equal(stopped,true);
 const popupBefore=popupCalls.length;pe.get('#popupAngle').listeners.keydown({key:'Escape',currentTarget:pe.get('#popupAngle'),preventDefault(){throw Error('unexpected preventDefault');},stopPropagation(){throw Error('unexpected stopPropagation');}});A.equal(popupCalls.length,popupBefore);pass('popup rotate controls and Enter commit are wired; non-Enter keys do not rotate');
 const gallery=fs.readFileSync('gallery.js','utf8'),galleryCalls=[];
 const ge=expectEvent(gallery,'$("#galleryLeft").onclick','$("#newSearch")',['#galleryLeft','#galleryRight','#galleryAngle','#galleryReset'],{rotationDraft:null,initialRotation:{rotationAngle:180}},'rotateGallery',v=>galleryCalls.push(v));
 ge.get('#galleryLeft').onclick();A.equal(galleryCalls.at(-1),90);
 ge.get('#galleryRight').onclick();A.equal(galleryCalls.at(-1),270);
 ge.get('#galleryReset').onclick();A.equal(galleryCalls.at(-1),0);
 ge.get('#galleryAngle').value='37.5';prevented=false;stopped=false;ge.get('#galleryAngle').listeners.keydown({key:'Enter',currentTarget:ge.get('#galleryAngle'),preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
 A.equal(galleryCalls.at(-1),'37.5');A.equal(prevented,true);A.equal(stopped,true);
 const galleryBefore=galleryCalls.length;ge.get('#galleryAngle').listeners.keydown({key:'Escape',currentTarget:ge.get('#galleryAngle'),preventDefault(){throw Error('unexpected preventDefault');},stopPropagation(){throw Error('unexpected stopPropagation');}});A.equal(galleryCalls.length,galleryBefore);pass('gallery rotate controls and Enter commit are wired; non-Enter keys do not rotate');
 console.log('TOTAL',n,'PASS; source-level handler execution with mocked DOM, no native Chrome interaction');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
