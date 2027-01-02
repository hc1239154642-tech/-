'use strict';
const {test}=require('node:test');
const A=require('node:assert/strict');
const fs=require('node:fs');
require('../engines.js');
globalThis.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
globalThis.V4Expansion=require('../research/v4-visual-lab/expansion.js');
globalThis.V4CandidatesN=require('../visual-v4/candidates.js');
require('../engine-registry.js');
const popup=fs.readFileSync('popup.js','utf8');
const html=fs.readFileSync('popup.html','utf8');
const M=globalThis.JingSouResourceCategoryMigration;
test('multi-element selectors use the querySelectorAll wrapper and the popup exposes only two business tabs',()=>{
 const bad=popup.split('\n').map((line,i)=>({line:i+1,text:line}))
  .filter(({text})=>/(?<!\$)\$\([^)]*\)\.(forEach|map|filter|some|find|reduce)\(/.test(text));
 A.deepEqual(bad,[],JSON.stringify(bad));
 for(const selector of ['.tab','[data-site-category]','[data-keyword]','[data-design-term]'])
  A.ok(popup.includes('$$("'+selector+'").forEach'),'not bound: '+selector);
 A.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]).filter(x=>['reverse','keyword','resource','lab','design'].includes(x)),['reverse','keyword','resource','lab']);
 A.ok(popup.includes('function popupResourceCategory(engine)'));
 A.ok(popup.includes('category:popupResourceCategory(engine)'));
});
test('legacy design keyword engines and enabled IDs migrate into keyword without clearing reverse',()=>{
 const custom=[
  {id:'img-a',category:'keyword',mode:'keyword',template:'https://example.test/?q={query}'},
  {id:'design-a',category:'design',mode:'keyword',template:'https://design.test/?q={query}'},
  {id:'design-b',category:'design',mode:'keyword',template:'https://design.test/?q={query}'}
 ];
 const normalized=M.normalizeSettings({customEngines:custom,enabled:{keyword:['img-a'],design:['design-a'],reverse:['reverse-a']}});
 A.deepEqual(Array.from(normalized.enabled.keyword),['img-a','design-a']);
 A.deepEqual(Array.from(normalized.enabled.reverse),['reverse-a']);
 A.equal(Object.hasOwn(normalized.enabled,'design'),false);
 A.equal(normalized.customEngines.find(x=>x.id==='design-a').category,'keyword');
});
test('popup selection scope and writes use canonical categories, not a third design bucket',()=>{
 A.ok(popup.includes('const scope=engineListForCurrentTab().filter(engine=>shown.has(engine.id))'));
 A.ok(popup.includes('.map(engine=>({id:engine.id,category:popupResourceCategory(engine)}))'));
 A.ok(popup.includes('const ids=new Set(state.enabled[e.category]||[])'));
 A.ok(popup.includes('const ids=new Set(next[e.category]||[])'));
 A.ok(popup.includes('state.enabled=next;state.customEngines=normalized.customEngines'));
 A.ok(!popup.includes('catalogCounts.design'));
});
