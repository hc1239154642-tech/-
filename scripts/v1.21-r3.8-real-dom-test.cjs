const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
function run(entrySource,gallerySource,bgSource){
 const mod={exports:{}};new Function("module",entrySource)(mod);
 const api=mod.exports;let n=0;
 const check=(ok,msg)=>{if(!ok)throw Error(msg);n++;};
 const fixtures=[
 ["google-lens-hk",{name:"encoded_image",accept:"image/png",style:"display: none"}],
 ["google-lens-uk",{name:"encoded_image",accept:"image/png",style:"display: none"}],
 ["google-lens-jp",{name:"encoded_image",accept:"image/png",style:"display: none"}],
 ["bing-visual",{id:"sb_fileinput",class:"fileinput",accept:"image/gif, image/jpeg, image/png, image/webp",multiple:""}],
 ["pinterest-lens",{id:"lens-file-upload","data-test-id":"lens-file-upload",accept:"image/png",style:"opacity: 0"}],
 ["pinterest-lens-uk",{id:"lens-file-upload","data-test-id":"lens-file-upload",accept:"image/png",style:"opacity: 0"}],
 ["pinterest-lens-jp",{id:"lens-file-upload","data-test-id":"lens-file-upload",accept:"image/png",style:"opacity: 0"}],
 ["yandex-tr",{class:"CbirCore-FileInput",accept:"image/*",hidden:""}],
 ["yandex-kz",{id:"image-search",class:"image-search__picker"}],
 ["lenso",{class:"upload-input",accept:".jpeg,.jpg,.png,.webp"}],
 ["3d66-image",{id:"newNavUploaderInput",class:"input-uploader",accept:".jpg,.jpeg,.png",multiple:"multiple"}]];
 const make=(attrs,disabled=false)=>({disabled,getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k),parentElement:{id:"",className:"",getAttribute:()=>null},textContent:"",matches:()=>false,closest:()=>null,getBoundingClientRect:()=>({width:0,height:0})});
 const root=(files=[],url="https://example.test")=>({location:{origin:url},querySelectorAll:s=>s==="input[type='file']"?files:[]});
 const globals=new Function("module","location",entrySource+"\nreturn module.exports;");
 const locator=globals({exports:{}},{pathname:"/lens-search/"});
 for(const [id,a] of fixtures){
   const exact=make(a),noise=make({id:"avatar-upload",accept:"image/*"}),generic=make({id:"random",accept:"image/*"}),ai=make({id:"aiNavUploaderInput",class:"ai-upload-input",accept:".jpg,.png"});
   for(const order of [[exact,noise,generic,ai],[ai,generic,noise,exact]])check(locator.scan(id,root(order)).input===exact,id+" exact priority");
   check(locator.scan(id,root([exact,make(a)])).status==="ambiguous",id+" duplicate");
   check(locator.scan(id,root([make(a,true),generic])).status!=="input-ready",id+" disabled");
   check(locator.scan(id,root([make({...a,capture:""}),generic])).status!=="input-ready",id+" capture");
 }
 check(locator.scan("bing-visual",root([make({id:"newNavUploaderInput",accept:"image/png"})])).status!=="input-ready","no 3D66 in Bing");
 check(locator.scan("3d66-image",root([make({id:"aiNavUploaderInput",class:"ai-upload-input",accept:".jpg"})])).status!=="input-ready","no AI substitute");
 const extract=(src,a,b,ret)=>{let i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<i)throw Error("source boundaries");return new Function("URL",src.slice(i,j)+"\nreturn "+ret)(class FixtureURL{constructor(s){const m=/^https:\/\/([^/?]+)([^?]*)/.exec(s);if(!m)throw Error("invalid URL");this.hostname=m[1];this.origin="https://"+m[1];const params={};for(const part of (s.split("?")[1]||"").split("&")){let [k,v]=part.split("=");params[k]=v;}this.searchParams={get:k=>params[k],set:(k,v)=>params[k]=v};Object.defineProperty(this,"href",{get:()=>this.origin+"/"+(Object.keys(params).filter(k=>params[k]).length?"?"+Object.entries(params).filter(x=>x[1]).map(x=>x.join("=")).join("&"):"")});}});};
 const region=extract(gallerySource,"function galleryRegionIdentity(","async function renderSourceConsole","galleryRegionIdentity");
 for(const [id,expected] of [["google-lens-hk","HK"],["google-lens-uk","GB"],["google-lens-jp","JP"],["google-lens","INT"],["bing-visual","INT"],["bing-visual-uk","GB"],["yandex-kz","KZ"],["yandex-tr","TR"],["pinterest-lens","IN"],["pinterest-lens-uk","UK"],["pinterest-lens-jp","JP"],["yandex-kz-images","KZ"],["google-hk-images","HK"],["custom",""]])check(region({id,home:"https://example.test/"}).region===expected,id+" region");
 const home=extract(bgSource,"function uploadHome(","function asLocalUploadEngine(","uploadHome");
 for(const [id,h] of [["google-lens-hk","https://www.google.com.hk/"],["google-lens-uk","https://www.google.com.hk/"],["google-lens-jp","https://www.google.com.hk/"],["google-lens","https://www.google.com/"],["yandex-kz","https://yandex.kz/"],["yandex-tr","https://yandex.com.tr/gorsel/search?rpt=imageview"]])check(home({id,template:"https://lens.google.com/uploadbyurl?hl=ja&gl=JP"}).startsWith(h),id+" local route");
 return n;
}
test("R3.8 real DOM fixtures and configured region identity",()=>assert.equal(run(fs.readFileSync("adapters/visual-entry.js","utf8"),fs.readFileSync("gallery.js","utf8"),fs.readFileSync("background.js","utf8")),77));
