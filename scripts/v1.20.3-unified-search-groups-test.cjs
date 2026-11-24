const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("popup.html","utf8");
const popup=fs.readFileSync("popup.js","utf8");
const group=fs.readFileSync("group-management.html","utf8");
const options=fs.readFileSync("options.js","utf8");
const css=fs.readFileSync("group-management.css","utf8");
test("exactly two top-level search tabs; design has no independent panel",()=>{
 assert.equal((html.match(/class="tab(?: active)?"/g)||[]).length,2);
 assert.match(html,/data-tab="reverse"/);
 assert.match(html,/data-tab="keyword"/);
 assert.doesNotMatch(html,/data-tab="design"/);
 assert.doesNotMatch(html,/id="designPanel"/);
 assert.doesNotMatch(html,/id="designKeyword"/);
});
test("keyword panel integrates design-site filters and material shortcuts",()=>{
 assert.match(html,/id="keywordSiteFilters"/);
 for(const value of ["all","keyword","design"])assert.match(html,new RegExp('data-site-category="'+value+'"'));
 for(const value of ["SU 模型","CAD 图纸","3D 模型","材质贴图","设计案例"])assert.ok(html.includes(value));
 assert.match(popup,/function keywordSearchCatalog/);
 assert.match(popup,/engine\.category==="keyword"\|\|engine\.category==="design"/);
 assert.match(popup,/function setKeywordSiteCategory/);
 assert.match(popup,/state\.keywordSiteCategory==="all"/);
});
test("legacy keyword and design enabled keys remain separately preserved",()=>{
 assert.match(popup,/for\(const category of \["keyword","design"\]\)/);
 assert.match(popup,/const previous=new Set\(state\.enabled\[category\]\|\|\[\]\)/);
 assert.match(popup,/state\.enabled\[category\]=\[\.\.\.previous\]/);
 const start=popup.indexOf("async function saveSelection() {"),end=popup.indexOf("\nasync function toggleAll()",start);
 assert.ok(start>=0&&end>start);
 const body=popup.slice(start,end);
 assert.match(body,/const previous=new Set\(state\.enabled\.reverse\|\|\[\]\)/);
 assert.match(body,/for\(const id of shown\)/);
 assert.match(body,/if\(checked\.has\(id\)\)previous\.add\(id\);else previous\.delete\(id\)/);
 assert.match(body,/state\.enabled\.reverse=\[\.\.\.previous\]/);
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
