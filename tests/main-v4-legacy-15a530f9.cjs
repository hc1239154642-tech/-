const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("popup.html","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const group=fs.readFileSync("group-management.html","utf8");
const options=fs.readFileSync("options.js","utf8");
const css=fs.readFileSync("group-management.css","utf8");
test("exactly two search tabs plus resource and lab workspaces; design has no independent panel",()=>{
 assert.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]).filter(x=>["reverse","keyword","resource","lab","design"].includes(x)),["reverse","keyword","resource","lab"]);
 assert.match(html,/data-tab="reverse"/);
 assert.match(html,/data-tab="keyword"/);
 assert.doesNotMatch(html,/data-tab="design"/);
 assert.doesNotMatch(html,/id="designPanel"/);
 assert.doesNotMatch(html,/id="designKeyword"/);
});
test("keyword panel uses the unified engine-group selector and design material shortcuts",()=>{
 assert.match(html,/id="keywordPanel"/);
 assert.match(html,/id="popupEngineGroup"/);
 assert.match(html,/class="design-material-shortcuts"/);
 for(const value of ["SU 模型","CAD 图纸","3D 模型","材质贴图","设计案例"])assert.ok(html.includes(value));
 for(const value of ["SketchUp 模型","CAD 图纸","3D 模型","无缝材质贴图","景观设计案例"])assert.ok(html.includes('data-design-term="'+value+'"'));
 assert.match(popup,/function keywordSearchCatalog/);
 assert.match(popup,/function popupResourceCategory\(engine\)/);assert.match(popup,/popupResourceCategory\(engine\)/);
 assert.match(popup,/function renderPendingPopupCandidates/);
 assert.match(popup,/JingSouKeywordGroupOrder\?\.normalize/);
});
test("legacy design enabled keys migrate into keyword without losing reverse",()=>{
 const start=popup.indexOf("async function saveSelection() {"),end=popup.indexOf("\nasync function toggleAll()",start);
 assert.ok(start>=0&&end>start);
 const body=popup.slice(start,end);
 assert.match(body,/state\.enabled\[e\.category\]=\[\.\.\.ids\]/);
 assert.match(body,/engineListForCurrentTab\(\)\.filter\(engine=>shown\.has\(engine\.id\)\)/);
 assert.match(body,/const next=structuredClone\(normalized\.enabled\|\|DEFAULT_ENABLED\)/);
 assert.match(body,/live\.get\(e\.id\)!==e\.category/);
 assert.match(body,/next\[e\.category\]=\[\.\.\.ids\]/);
});
test("recognized design terms use same keyword search, not old design tab",()=>{
 assert.match(popup,/if\(target==="design"\)/);
 assert.match(popup,/\$\("#keyword"\)\.value=value/);
 assert.match(popup,/setKeywordSiteCategory\("design"\)/);
 assert.doesNotMatch(popup,/\$\("#designKeyword"\)/);
 assert.match(popup,/value = \$\("#keyword"\)\.value\.trim\(\)/);
});
test("group manager puts actions and icon palette before advanced custom forms",()=>{
 const main=group.indexOf('<section id="keywordSiteManager">');
 const actions=group.indexOf('id="groupSettingsManager"',main);
 const palette=group.indexOf('id="sitePaletteSection"',main);
 const form=group.indexOf('id="customForm"',main);
 assert.ok(main>=0&&actions>main&&palette>actions&&form>palette);
 assert.match(group,/id="clearSitePaletteSearch"/);
 assert.match(options,/clearSitePaletteSearch/);
 assert.match(options,/folder\.open=expandedManagedGroups\.has\(path\)\|\|[\s\S]*?path!=="未分组"/);
 assert.match(options,/siteTiles\.className="group-site-tiles"/);
 assert.match(css,/\.site-palette-grid\{[\s\S]*?grid-template-columns:repeat\(2/);
});

test("new group bar is rendered immediately, keeps a drop target and manages custom/builtin sites",()=>{
 const groupStart=group.indexOf('id="groupSettingsManager"');
 const bar=group.indexOf('id="customList"');
 const palette=group.indexOf('id="sitePaletteSection"');
 assert.ok(groupStart>=0&&bar>groupStart&&palette>bar,
   "group management bar must appear before candidate icon library");
 assert.match(options,/await createKeywordGroup\(path\);\s*focusManagedGroup\(path\)/);
 assert.match(options,/function focusManagedGroup\(path\)/);
 assert.match(options,/folder\.addEventListener\("dragover"/);
 assert.match(options,/folder\.addEventListener\("drop"/);
 assert.match(options,/await moveAnyKeywordSite\(id,path\);focusManagedGroup\(path\)/);
 assert.match(options,/folder\.dataset\.dropTarget="true"/);
 assert.match(options,/expandedManagedGroups\.has\(path\)/);
 assert.match(options,/group-drop-zone/);
 assert.match(css,/\.bookmark-folder\.drop-target/);
});
