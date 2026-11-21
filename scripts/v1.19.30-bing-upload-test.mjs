import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf("function inspectVisualSearchResults(");
const end=bg.indexOf("\nasync function waitForVisualSearchResults(",start);
assert.ok(start>0&&end>start);
const code=bg.slice(start,end);
const example="https://www.bing.com/search?q=%E4%BF%9D%E5%88%A9%E7%86%99%E5%9B%AD&bcid=T8fk9TOFT54KAJS9B2OqatUKYqrwYjhrkzU&FORM=SBIIRP&hq=1";
function inspect(url,{text="",visual=false,images=15,cards=0,trustedUploadConfirmed=false}={}){
 const location=new URL(url);
 const document={
  images:Array.from({length:images},()=>({naturalWidth:400,naturalHeight:300})),
  body:{innerText:text},
  querySelector:selector=>visual?({}):null,
  querySelectorAll:()=>Array.from({length:cards},()=>({}))
 };
 const ctx=vm.createContext({location,document,URLSearchParams,Boolean,Math,Array});
 vm.runInContext(code,ctx);
 return ctx.inspectVisualSearchResults("bing-visual","https://www.bing.com/images",trustedUploadConfirmed);
}
const ordinary=inspect(example,{text:"保利熙园 - 搜索结果",images:30});
assert.equal(ordinary.imageSearchRoute,false,"bcid alone must not count as a verified visual-search page");
assert.equal(ordinary.ready,false,"30 generic images must not prove uploaded image was used");
const afterConfirmedUpload=inspect(example,{text:"保利熙园 - 搜索结果",images:30,trustedUploadConfirmed:true});
assert.equal(afterConfirmedUpload.imageSearchRoute,true,"Bing SBIIRP after a confirmed file-input upload must be recognized");
assert.equal(afterConfirmedUpload.ready,true,"real uploaded image plus SBIIRP with result images must not stay empty");
const onlyOne=inspect(example,{text:"图片结果",images:1,cards:1,trustedUploadConfirmed:true});
assert.equal(onlyOne.ready,true,"one Bing result card after upload must pass without visual matches label");
assert.equal(onlyOne.bingResultEvidence,true);
const home=inspect("https://www.bing.com/images",{images:20,cards:5,trustedUploadConfirmed:true});
assert.equal(home.ready,false,"Bing upload home must not be mistaken for results");
const falseUploaded=inspect("https://www.bing.com/search?q=buildings",{images:30,trustedUploadConfirmed:true});
assert.equal(falseUploaded.ready,false,"upload evidence alone cannot admit unrelated ordinary text search");
const verified=inspect(example,{text:"Visual matches",images:30});
assert.equal(verified.ready,true,"Bing's actual visual-match surface with results can be accepted");
assert.equal(verified.bingVisualSurface,true);
const generic=inspect("https://www.bing.com/search?q=buildings",{images:30});
assert.equal(generic.ready,false);
assert.match(bg,/async function openVisualUploadPicker\(tabId,engineId=""/);
assert.match(bg,/BING_VISUAL_SEARCH_TRIGGER_NOT_FOUND/);
assert.match(bg,/newNavUploaderInput/);
assert.match(bg,/async function setTrustedFileInput\(tabId, filePath, engineId=""/);
assert.match(bg,/ranked\[0\]\?\.score>=5/);
assert.match(bg,/handoffTrustedUpload\(workerTab.id, engine.id, trustedUploadFile.path\)/);
assert.match(bg,/handoffTrustedUpload\(tab.id,engine.id,trustedUploadFile.path\)/);
console.log("PASS Bing SBIIRP: generic keyword results rejected, verified visual matches accepted, uploader targeted");
