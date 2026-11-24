import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,existsSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const mime={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png"};
const server=createServer((req,res)=>{
 let pathname;
 try{pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);}
 catch{res.writeHead(400).end();return;}
 const file=resolve(root,"."+pathname);
 if(!file.startsWith(root+sep)||!existsSync(file)){res.writeHead(404).end();return;}
 res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream"});
 res.end(readFileSync(file));
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const page=await browser.newPage({viewport:{width:1360,height:950}});
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 const dialogs=["建筑素材","园林素材"];
 page.on("dialog",async dialog=>{
  if(dialog.type()==="prompt")await dialog.accept(dialogs.shift()||"园林素材");
  else await dialog.accept();
 });
 await page.addInitScript(()=>{
  const initial={
   customEngines:[{id:"custom-landscape",category:"design",mode:"keyword",
     name:"测试素材网",template:"https://example.test/search?q={query}",color:"#64748b"}],
   keywordGroups:[],keywordBuiltinGroups:{},shortcutEnabled:false
  };
  const key="jingsou-group-browser-fixture";
  const store=JSON.parse(localStorage.getItem(key)||JSON.stringify(initial));
  window.__testStore=store;
  const listeners=[];
  window.chrome={
   runtime:{getURL:path=>new URL(path,location.href).href,getManifest:()=>({version:"1.19.32"})},
   storage:{
    local:{
     get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,store[key]])),
     set:async values=>{
      const changes={};
      for(const [key,value] of Object.entries(values)){
       changes[key]={oldValue:store[key],newValue:value};store[key]=value;
      }
      localStorage.setItem(key,JSON.stringify(store));
      listeners.forEach(fn=>fn(changes,"local"));
     }
    },onChanged:{addListener:fn=>listeners.push(fn)}
   },
   permissions:{contains:async()=>false,request:async()=>false},
   scripting:{getRegisteredContentScripts:async()=>[],registerContentScripts:async()=>{},
     unregisterContentScripts:async()=>{}},
   management:{get:async()=>null},tabs:{query:async()=>[]}
  };
 });
 await page.goto(base+"/options.html",{waitUntil:"networkidle"});
 await page.locator('.site-candidate[data-engine-id="google-images"]').waitFor();
 const count=await page.locator(".site-candidate").count();
 assert.ok(count>=10,"built-in website candidate icons must be available before adding custom engines");
 assert.equal(await page.locator('.site-candidate[data-engine-id="custom-landscape"]').count(),1);
 assert.equal(await page.locator('.site-candidate[data-engine-id="google-images"] .candidate-site-icon').count(),1);
 await page.locator("#addKeywordGroup").click();
 await page.waitForFunction(()=>window.__testStore.keywordGroups.includes("建筑素材"));
 const folder=page.locator('.bookmark-folder[data-group-path="建筑素材"]').first();
 await folder.waitFor();
 await page.locator('.site-candidate[data-engine-id="google-images"]').dragTo(folder);
 await page.waitForFunction(()=>window.__testStore.keywordBuiltinGroups["google-images"]==="建筑素材");
 assert.equal(await folder.locator('.built-in-site[data-engine-id="google-images"]').count(),1);
 console.log("PASS Chromium settings: palette icon drag to new keyword group");

 const design=page.locator('.site-candidate[data-engine-id="custom-landscape"]');
 await design.locator("select").selectOption("建筑素材");
 await design.locator("button").click();
 await page.waitForFunction(()=>window.__testStore.customEngines[0].groupPath==="建筑素材");
 const builtInDesign=page.locator('.site-candidate[data-engine-id="bing-images"]');
 await builtInDesign.locator("select").selectOption("建筑素材");
 await builtInDesign.locator("button").click();
 await page.waitForFunction(()=>window.__testStore.keywordBuiltinGroups["bing-images"]==="建筑素材");
 assert.equal(await page.locator('.bookmark-folder[data-group-path="建筑素材"] [data-engine-id="bing-images"]').count(),1);
 console.log("PASS Chromium settings: custom site and second built-in icon join by accessible button");

 const rename=page.locator('.bookmark-folder[data-group-path="建筑素材"] button', {hasText:"重命名"});
 await rename.click();
 await page.waitForFunction(()=>window.__testStore.keywordGroups.includes("园林素材"));
 assert.equal(await page.evaluate(()=>window.__testStore.keywordBuiltinGroups["google-images"]),"园林素材");
 assert.equal(await page.evaluate(()=>window.__testStore.customEngines[0].groupPath),"园林素材");
 await page.reload({waitUntil:"networkidle"});
 await page.locator('.bookmark-folder[data-group-path="园林素材"]').waitFor();
 assert.equal(await page.locator('.bookmark-folder[data-group-path="园林素材"] .built-in-site').count(),2);
 console.log("PASS Chromium settings: group memberships persist after rename and settings reload");

 const remove=page.locator('.bookmark-folder[data-group-path="园林素材"] button', {hasText:"删除分组"});
 await remove.click();
 await page.waitForFunction(()=>window.__testStore.keywordGroups.length===0);
 assert.equal(await page.evaluate(()=>window.__testStore.customEngines.length),1);
 assert.equal(await page.evaluate(()=>window.__testStore.customEngines[0].groupPath),"");
 assert.equal(await page.evaluate(()=>Object.keys(window.__testStore.keywordBuiltinGroups).length),0);
 console.log("PASS Chromium settings: deleting group preserves both custom and built-in websites");
 const viewport=await page.locator(".site-palette-grid").evaluate(el=>({
  columns:getComputedStyle(el).gridTemplateColumns,
  visible:el.getBoundingClientRect().width>0
 }));
 assert.ok(viewport.visible);
 assert.equal(errors.length,0,"settings page must not throw runtime errors: "+errors.join(" | "));
 await page.close();

 const narrow=await browser.newPage({viewport:{width:390,height:920}});
 await narrow.addInitScript(()=>{
  window.chrome={
   runtime:{getURL:path=>new URL(path,location.href).href},
   storage:{local:{get:async()=>({customEngines:[],keywordGroups:["窄屏"],keywordBuiltinGroups:{},
      shortcutEnabled:false}),set:async()=>{}},onChanged:{addListener:()=>{}}},
   permissions:{contains:async()=>false},scripting:{getRegisteredContentScripts:async()=>[]}
  };
 });
 await narrow.goto(base+"/options.html",{waitUntil:"networkidle"});
 await narrow.locator(".site-palette-grid").waitFor();
 const narrowMetrics=await narrow.locator(".site-palette-grid").evaluate(el=>({
  columns:getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
  overflowing:el.scrollWidth>el.clientWidth+1
 }));
 assert.equal(narrowMetrics.columns,1);
 assert.equal(narrowMetrics.overflowing,false);
 console.log("PASS Chromium settings: responsive single-column website palette at 390px");
 await narrow.close();
}finally{
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
console.log("PASS v1.20 settings group palette browser regression.");
