import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../options.js",import.meta.url),"utf8");
const popup=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../options.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../options.css",import.meta.url),"utf8");
const start=source.indexOf("function groupPathName("),end=source.indexOf('$("#addKeywordGroup").addEventListener',start);
assert.ok(start>=0&&end>start,"group mutation functions must exist");
const storage={customEngines:[
 {id:"custom-landscape",category:"design",name:"测试素材网",template:"https://example.test/search?q={query}"}
],keywordGroups:[],keywordBuiltinGroups:{}};
const chrome={storage:{local:{
 get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,storage[key]])),
 set:async update=>Object.assign(storage,update)
}}};
const navigator={locks:{request:async(_key,fn)=>fn()}};
const context=vm.createContext({
 chrome,navigator,customEngines:[],keywordGroups:[],keywordBuiltinGroups:{},
 ENGINE_CATALOG:[
  {id:"google-images",category:"keyword",name:"Google 图片",template:"https://www.google.com?q={query}"},
  {id:"design-builtin",category:"design",name:"设计网站",template:"https://design.test?q={query}"},
  {id:"google-lens",category:"reverse",name:"图片反搜",template:"https://lens.google.com"}
 ],render:()=>{},Error,Object,Set,String,Array
});
const functions=vm.runInContext(source.slice(start,end)+
 "\n({createKeywordGroup,renameKeywordGroup,removeKeywordGroup,moveAnyKeywordSite,moveBuiltinKeywordEngine,moveKeywordEngine,availableKeywordGroups})",context);
await functions.createKeywordGroup("建筑素材");
assert.deepEqual([...storage.keywordGroups],["建筑素材"]);
await functions.moveAnyKeywordSite("google-images","建筑素材");
await functions.moveAnyKeywordSite("custom-landscape","建筑素材");
assert.equal(storage.keywordBuiltinGroups["google-images"],"建筑素材");
assert.equal(storage.customEngines[0].groupPath,"建筑素材");
assert.ok([...functions.availableKeywordGroups()].includes("建筑素材"));
await functions.renameKeywordGroup("建筑素材","园林 / 设计");
assert.deepEqual([...storage.keywordGroups],["园林 / 设计"]);
assert.equal(storage.keywordBuiltinGroups["google-images"],"园林 / 设计");
assert.equal(storage.customEngines[0].groupPath,"园林 / 设计");
await assert.rejects(()=>functions.moveBuiltinKeywordEngine("google-lens","园林 / 设计"),/内置网站不存在/);
await assert.rejects(()=>functions.moveAnyKeywordSite("not-in-catalog","园林 / 设计"),/找不到可移动/);
await functions.moveAnyKeywordSite("google-images","未分组");
assert.equal(storage.keywordBuiltinGroups["google-images"],undefined);
await functions.moveAnyKeywordSite("design-builtin","园林 / 设计");
assert.equal(storage.keywordBuiltinGroups["design-builtin"],"园林 / 设计");
await functions.removeKeywordGroup("园林 / 设计");
assert.equal(storage.keywordGroups.length,0);
assert.equal(storage.keywordBuiltinGroups["design-builtin"],undefined);
assert.equal(storage.customEngines[0].groupPath,"");
assert.equal(storage.customEngines.length,1,"removing a group cannot delete its website");
console.log("PASS site groups: built-in/custom assignment, rename, delete, ungroup and reverse exclusion");

assert.ok(html.includes('id="sitePalette"')&&html.includes('id="sitePaletteSearch"'));
assert.ok(html.includes('id="sitePaletteCategory"'));
assert.ok(source.includes('event.dataTransfer.setData("application/x-jingsou-keyword-site",engine.id)'));
assert.ok(source.includes('try{await moveAnyKeywordSite(id,path);'));
assert.ok(source.includes('row.prepend(makeSiteIcon(engine))'));
assert.ok(source.includes('const builtinKeywordSites=ENGINE_CATALOG.filter'));
assert.ok(source.includes('select.replaceChildren(...groups.map(path=>new Option(path,path)))'));
assert.ok(source.includes('img.src=chrome.runtime.getURL(path)'));
assert.ok(css.includes(".site-palette-grid")&&css.includes(".candidate-site-icon"));
assert.ok(popup.includes("state.keywordBuiltinGroups[engine.id]"));
assert.ok(popup.includes('changes.keywordBuiltinGroups'));
console.log("PASS site groups: candidate icon palette, drag/drop and popup builtin grouping wiring");
