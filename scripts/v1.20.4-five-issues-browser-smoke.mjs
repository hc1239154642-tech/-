import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");
const unpacked=resolve(process.env.JINGSOU_UNPACKED_PATH||"");
assert.ok(process.env.JINGSOU_UNPACKED_PATH);
const manifest=JSON.parse(readFileSync(unpacked+"/manifest.json","utf8"));
assert.equal(manifest.version,"1.20.4");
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
 assert.equal(await popup.locator(".tabs .tab").count(),2);
 // In the default reverse tab, saved custom engine order must be reflected
 // immediately and after popup reload, without changing enabled preferences.
 const reverseIds=await popup.locator("#engineList input").evaluateAll(nodes=>nodes.map(n=>n.value));
 assert.ok(reverseIds.length>=3);
 const lastReverse=reverseIds[reverseIds.length-1];
 const previousEnabled=await popup.evaluate(()=>chrome.storage.local.get("enabled"));
 await popup.evaluate(async id=>chrome.storage.local.set({reverseEngineOrder:[id]}),lastReverse);
 await popup.waitForFunction(id=>document.querySelector('#engineList input')?.value===id,lastReverse);
 const afterReorderEnabled=await popup.evaluate(()=>chrome.storage.local.get("enabled"));
 assert.deepEqual(afterReorderEnabled.enabled,previousEnabled.enabled);
 await popup.reload({waitUntil:"domcontentloaded"});
 await popup.waitForFunction(id=>document.querySelector('#engineList input')?.value===id,lastReverse);

 assert.equal(await popup.locator('.tab[data-tab="design"]').count(),0);
 await popup.locator('.tab[data-tab="keyword"]').click();
 assert.equal(await popup.locator("#keywordSiteFilters").isVisible(),true);
 await popup.locator('[data-site-category="design"]').click();
 const designIds=await popup.locator('#engineList input').evaluateAll(nodes=>nodes.map(n=>n.value));
 assert.ok(designIds.length>=4,"design engines must be available inside keyword search");
 await popup.locator('[data-site-category="keyword"]').click();
 const keywordIds=await popup.locator('#engineList input').evaluateAll(nodes=>nodes.map(n=>n.value));
 assert.ok(keywordIds.length>=10,"keyword engines must remain available");
 assert.equal(keywordIds.some(id=>designIds.includes(id)),false,"keyword and design categories must remain distinguishable");
 const before=await popup.evaluate(()=>chrome.storage.local.get("enabled"));
 await popup.locator('[data-site-category="design"]').click();
 await popup.locator('#engineList input').first().evaluate(input=>{
   input.checked=!input.checked;
   input.dispatchEvent(new Event("change",{bubbles:true}));
 });
 const firstId=designIds[0];
 await popup.waitForTimeout(250); 
 const after=await popup.evaluate(()=>chrome.storage.local.get("enabled"));
 assert.deepEqual(after.enabled.keyword||[],before.enabled.keyword||[],
   "editing design site selection must not delete keyword site preferences");
 assert.deepEqual(after.enabled.reverse||[],before.enabled.reverse||[],
   "editing design site selection must not change reverse site preferences");
 await popup.locator('[data-site-category="all"]').click();
 const combined=await popup.locator('#engineList input').count();
 assert.ok(combined>=keywordIds.length+designIds.length);
 await popup.locator('[data-design-term="CAD 图纸"]').click();
 assert.match(await popup.locator("#keyword").inputValue(),/CAD 图纸/);
 assert.equal(await popup.locator('[data-site-category="design"]').getAttribute("aria-pressed"),"true");

 const settings=await view("options.html");
 assert.equal(await settings.locator("body[data-page='settings']").count(),1);
 assert.equal(await settings.locator("#keywordSiteManager").isVisible(),false);
 const group=await view("group-management.html");
 await group.locator("#sitePalette .site-candidate").first().waitFor({timeout:12000});
 assert.equal(await group.locator("#keywordSiteManager").isVisible(),true);
 assert.equal(await group.locator("#exportGroupSettings").count(),1);
 const exportConfig=group.locator("#exportGroupSettings");
 assert.equal(await exportConfig.count(),1);
 assert.match(await exportConfig.textContent(),/完整网站配置/);
 const orderRows=group.locator("#reverseOrderList .reverse-order-item");
 await orderRows.first().waitFor({timeout:12000});
 assert.equal(await orderRows.count(),reverseIds.length);
 const firstReverseBefore=await orderRows.first().getAttribute("data-engine-id");
 await orderRows.first().locator("button").last().click();
 await group.waitForFunction(id=>document.querySelector('#reverseOrderList .reverse-order-item')?.dataset.engineId!==id,firstReverseBefore);
 const reordered=await group.locator("#reverseOrderList .reverse-order-item").first().getAttribute("data-engine-id");
 await group.reload({waitUntil:"domcontentloaded"});
 await group.locator("#reverseOrderList .reverse-order-item").first().waitFor({timeout:12000});
 assert.equal(await group.locator("#reverseOrderList .reverse-order-item").first().getAttribute("data-engine-id"),reordered);

 const ungrouped=group.locator('#customList .bookmark-folder[data-group-path="未分组"]');
 assert.equal(await ungrouped.count(),1);
 assert.equal(await ungrouped.evaluate(el=>el.open),false,
   "unassigned 47-site list must be collapsed by default");
 await group.locator("#sitePaletteSearch").fill("nonexistent-987654");
 assert.equal(await group.locator("#sitePalette .site-candidate").count(),0);
 await group.locator("#clearSitePaletteSearch").click();
 assert.ok(await group.locator("#sitePalette .site-candidate").count()>0);
 // The group bar must be created and visible immediately, not only stored.
 group.once("dialog",dialog=>dialog.accept("景观设计参考"));
 await group.locator("#addKeywordGroup").click();
 const folder=group.locator('#customList .bookmark-folder[data-group-path="景观设计参考"]');
 await folder.waitFor({state:"visible",timeout:10000});
 assert.equal(await folder.evaluate(el=>el.open),true);
 assert.match(await folder.locator(".group-drop-zone").textContent(),/拖入搜索引擎/);
 const dragEngine=group.locator("#sitePalette .site-candidate").first();
 const engineId=await dragEngine.getAttribute("data-engine-id");
 assert.ok(engineId);
 await dragEngine.dragTo(folder.locator("summary"),{timeout:10000});
 await group.waitForFunction(async ({id,path})=>{
   const state=await chrome.storage.local.get(["keywordBuiltinGroups","customEngines"]);
   return state.keywordBuiltinGroups?.[id]===path||
    state.customEngines?.some(engine=>engine.id===id&&engine.groupPath===path);
 },{id:engineId,path:"景观设计参考"},{timeout:10000});
 await folder.waitFor({state:"visible"});
 assert.equal(await folder.evaluate(el=>el.open),true);


 const gallery=await view("gallery.html");
 await gallery.locator("#resultSort").waitFor({timeout:12000});
 assert.equal(await gallery.locator("#verifyHighResolution").textContent(),"核验原图尺寸");
 const html=await gallery.locator("body").innerHTML();
 assert.ok(html.includes("jingsouEvidencePopover")===false); // lazy dialog
 const diag=await view("diagnostics.html");
 await diag.locator("#exportBugChain").waitFor({timeout:12000});
 await group.waitForTimeout(600);
 assert.deepEqual(errors,[],JSON.stringify(errors));
 console.log("PASS: unified 2-tab UI, keyword/design sites, independent legacy selection, group manager reset, gallery, diagnostics");
}finally{await context.close();}
