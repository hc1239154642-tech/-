import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const unpacked=resolve(process.env.JINGSOU_UNPACKED_PATH||"");
assert.ok(process.env.JINGSOU_UNPACKED_PATH);
const manifest=JSON.parse(readFileSync(unpacked+"/manifest.json","utf8"));
assert.equal(manifest.version,"1.20.2");
assert.equal(manifest.name,"镜搜");
const context=await chromium.launchPersistentContext("",{
 channel:"chromium",headless:true,
 args:["--no-sandbox","--disable-dev-shm-usage",
 "--disable-extensions-except="+unpacked,"--load-extension="+unpacked]
});
const errors=[];
try{
 const worker=context.serviceWorkers()[0]||
   await context.waitForEvent("serviceworker",{timeout:25000});
 const id=await worker.evaluate(()=>chrome.runtime.id);
 assert.match(id,/^[a-p]{32}$/);
 const origin="chrome-extension://"+id;
 async function view(path){
  const page=await context.newPage();
  page.on("pageerror",e=>errors.push({path,error:e.message}));
  await page.goto(origin+"/"+path,{waitUntil:"domcontentloaded"});
  return page;
 }
 const popup=await view("popup.html");
 await popup.locator("#manageGroups").waitFor({timeout:12000});
 assert.equal(await popup.locator("#keywordAddImage").count(),1);
 const settings=await view("options.html");
 assert.equal(await settings.locator("body[data-page='settings']").count(),1);
 assert.equal(await settings.locator("#keywordSiteManager").isVisible(),false);
 const group=await view("group-management.html");
 await group.locator("#sitePalette .site-candidate").first().waitFor({timeout:12000});
 assert.equal(await group.locator("#keywordSiteManager").isVisible(),true);
 assert.equal(await group.locator("#exportGroupSettings").count(),1);
 const gallery=await view("gallery.html");
 await gallery.locator("#resultSort").waitFor({timeout:12000});
 assert.equal(await gallery.locator("#verifyHighResolution").textContent(),"核验原图尺寸");
 const html=await gallery.locator("body").innerHTML();
 assert.ok(html.includes("jingsouEvidencePopover")===false); // lazy dialog
 const diag=await view("diagnostics.html");
 await diag.locator("#exportBugChain").waitFor({timeout:12000});
 await group.waitForTimeout(600);
 assert.deepEqual(errors,[],JSON.stringify(errors));
 console.log("PASS: MV3 worker, popup, settings, independent group manager, gallery and diagnostics opened in Chromium");
}finally{await context.close();}
