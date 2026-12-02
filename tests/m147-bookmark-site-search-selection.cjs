'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Hub=require('../resource/core.js');
const Scope=require('../resource/search-scope.js');
const tree=Hub.normalize([{title:'设计资料',children:[
 {title:'Hifini',url:'https://hifini.com/'},
 {title:'LoFi FM',url:'https://www.lofim.vercel.app/'},
 {title:'FreePD',url:'https://freepd.com/'},
 {title:'本地地址不支持外部定向',url:'http://localhost/'}
]}]);
const sites=Hub.flatten(tree),ids=sites.map(x=>x.id);
const rules={[ids[0]]:'https://hifini.com/search?q={query}'};
const rawPlan=Hub.plan(tree,new Set(ids),rules,'花艺');
const plan=rawPlan.map(row=>{
 if(row.status==='ready')return {...row,searchMode:'native'};
 const fallback=Scope.googleSiteUrl(sites.find(x=>x.id===row.id),'花艺');
 return fallback?{...row,url:fallback,status:'fallback',searchMode:'google-site'}:row;
});
A.equal(plan.length,4,'each valid selected bookmark has a search-plan row');
A.equal(plan.filter(x=>x.status==='ready').length,1,'configured native search remains preferred');
A.equal(plan.filter(x=>x.status==='fallback').length,2,'unconfigured public sites receive Google site-scoped fallback');
A.equal(plan.filter(x=>x.status==='unconfigured').length,1,'unsupported local host remains non-searchable');
A.equal(Scope.openableRows(plan).length,3,'native and fallback entries are selectable');
let targets=Scope.selectAll(plan);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),ids.slice(0,3));
targets=Scope.toggle(plan,targets,ids[0],false);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),[ids[1],ids[2]],'individual native site can be excluded');
targets=Scope.invert(plan,targets);
A.deepEqual(Scope.selectedRows(plan,targets).map(x=>x.id),[ids[0]],'invert toggles only openable sites');
targets=Scope.selectAll(plan);
A.equal(Scope.selectedRows(plan,targets).length,3,'select all includes native and fallback but not unsupported');
A.throws(()=>Scope.toggle(plan,targets,ids[3],true),/可用/,'unsupported site cannot be opened');
A.deepEqual(Scope.selectedRows(plan,new Set([ids[0],'not-in-plan'])).map(x=>x.id),[ids[0]],'stale IDs are ignored');
A.ok(Scope.googleSiteUrl({url:'https://www.example.com/design/page.html?token=secret'},'花艺').includes(encodeURIComponent('site:example.com 花艺')),'Google fallback scopes to normalized host and keyword');
A.equal(Scope.googleSiteUrl({url:'http://localhost/'},'花艺'),null,'localhost does not get an external site search');
A.equal(Scope.googleSiteUrl({url:'https://user:pass@example.com/'},'花艺'),null,'credential-bearing URLs are rejected');
const signature=Scope.selectionKey(new Set(ids));
A.equal(Scope.validateSnapshot(plan,'花艺',signature,'花艺',signature),true);
A.equal(Scope.validateSnapshot(plan,'庭院',signature,'花艺',signature),false,'keyword change invalidates plan');
A.equal(Scope.validateSnapshot(plan,'花艺',Scope.selectionKey(new Set([ids[0]])),'花艺',signature),false,'bookmark selection change invalidates plan');
const hub=fs.readFileSync(path.join(__dirname,'../resource/hub.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../resource/hub.html'),'utf8');
const dispatcher=fs.readFileSync(path.join(__dirname,'../resource/search-dispatch.js'),'utf8');
A.match(hub,/ResourceHub\.plan\(tree,selected,rules,keyword,dedupe\)/);
A.match(hub,/ResourceSearchScope\.selectedRows\(plan,searchTargets\)/,'open action consumes only task-level checked site IDs');
A.match(hub,/validateSnapshot\(searchPlan,query,searchSelectionKey\(\),searchPlanQuery,searchPlanSelection\)/,'stale query and bookmark selection are fenced');
A.match(hub,/renderSearchPlan\(rows\)/);
A.match(dispatcher,/mode==='native'&&row\.status!=='ready'\|\|mode==='google-site'&&row\.status!=='fallback'/,'native and Google site fallback remain separate capability classes');
A.match(hub,/runFallback:async row=>/,'Google fallback is routed through the isolated dispatcher callback');
A.match(hub,/openable=ResourceSearchScope\.openableRows\(searchPlan\)\.length/,'toolbar enablement counts native and fallback rows');
A.match(hub,/searchPlan\.slice\(start,start\+100\)/,'large plans render at most 100 site rows per page');
for(const id of ['searchScopeStatus','searchSelectAll','searchInvert','searchClear','searchPlanPagination'])A.ok(html.includes('id="'+id+'"'),'missing '+id);
A.ok(html.includes('<script src="search-scope.js"></script>'),'shared search-scope module is loaded before hub');
console.log('TOTAL 30 PASS; native + Google site fallback + per-site selection and stale-plan fences');

A.match(dispatcher,/\['verified','results-read','opened'\]/,'dispatch outcomes must distinguish verified, observed results and tab-open only');
A.match(hub,/evidence\?\.searchReceiptProof\?'verified':'results-read'/,'formal result capture is not promoted to verified without explicit receipt proof');
A.match(hub,/已打开 .*已读取结果 .*已验证 .*失败 .*未执行/,'UI exposes separate opened, observed, verified, failed and not-run counts');
A.ok(!/status==='completed'/.test(hub),'generic completed status must not disguise tab opening as search success');
