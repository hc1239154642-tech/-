'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Hub=require('../resource/core.js');
const Scope=require('../resource/search-scope.js');
const tree=Hub.normalize([{title:'设计资料',children:[
 {title:'Hifini',url:'https://hifini.com/'},
 {title:'LoFi FM',url:'https://lofim.vercel.app/'},
 {title:'FreePD',url:'https://freepd.com/'},
 {title:'无效链接',url:'javascript:alert(1)'}
]}]);
const sites=Hub.flatten(tree),ids=sites.map(x=>x.id);
const rules={
 [ids[0]]:'https://hifini.com/search?q={query}',
 [ids[1]]:'https://lofim.vercel.app/search?query={query}'
};
const plan=Hub.plan(tree,new Set(ids),rules,'花艺',false);
A.equal(plan.length,3,'every valid selected bookmark retains its own site row');
A.equal(plan.filter(x=>x.status==='ready').length,2);
A.equal(plan.filter(x=>x.status==='unconfigured').length,1);
let targets=Scope.selectAll(plan);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),ids.slice(0,2));
targets=Scope.toggle(plan,targets,ids[0],false);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),[ids[1]],'individual site can be excluded');
targets=Scope.invert(plan,targets);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),[ids[0]],'invert only toggles configured sites');
targets=Scope.selectAll(plan);
A.equal(Scope.selectedRows(plan,targets).length,2,'select all never enables unconfigured sites');
A.throws(()=>Scope.toggle(plan,targets,ids[2],true),/已配置/,'unconfigured sites cannot be opened');
A.deepEqual(Scope.selectedRows(plan,new Set([ids[0],'not-in-plan'])).map(x=>x.id),[ids[0]],'stale IDs are ignored');
const signature=Scope.selectionKey(new Set(ids));
A.equal(Scope.validateSnapshot(plan,'花艺',signature,'花艺',signature),true);
A.equal(Scope.validateSnapshot(plan,'庭院',signature,'花艺',signature),false,'keyword change invalidates plan');
A.equal(Scope.validateSnapshot(plan,'花艺',Scope.selectionKey(new Set([ids[0]])),'花艺',signature),false,'bookmark selection change invalidates plan');
const hub=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../resource/hub.html'),'utf8');
A.match(hub,/ResourceHub\.plan\(tree,selected,rules,\$\('keyword'\)\.value,dedupe\)/);
A.match(hub,/ResourceSearchScope\.selectedRows\(plan,searchTargets\)/,'open action consumes only task-level checked site IDs');
A.match(hub,/validateSnapshot\(searchPlan,query,searchSelectionKey\(\),searchPlanQuery,searchPlanSelection\)/,'stale query and bookmark selection are fenced');
A.match(hub,/renderSearchPlan\(rows\)/);
A.match(hub,/searchPlan\.slice\(start,start\+100\)/,'large plans render at most 100 site rows per page');
for(const id of ['searchScopeStatus','searchSelectAll','searchInvert','searchClear','searchPlanPagination'])A.ok(html.includes('id="'+id+'"'),'missing '+id);
A.ok(html.includes('<script src="search-scope.js"></script>'),'shared search-scope module is loaded before hub');
console.log('TOTAL 23 PASS; explicit bookmark-to-site search scope and stale-plan fences');
