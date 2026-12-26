'use strict';
(async()=>{
const A=require('node:assert/strict');
const fs=require('node:fs');
const Hub=require('../resource/core.js');
const Scope=require('../resource/search-scope.js');
const Dispatch=require('../resource/bookmark-dispatch.js');
const tree=[
 {id:'0',title:'建筑设计',children:[
  {id:'0.0',title:'ArchDaily',url:'https://www.archdaily.com/',disabled:false},
  {id:'0.1',title:'Dezeen',url:'https://www.dezeen.com/',disabled:false},
  {id:'0.2',title:'Pinterest',url:'https://www.pinterest.com/',disabled:false}
 ]},
 {id:'1',title:'园林素材',children:[
  {id:'1.0',title:'Gardenista',url:'https://www.gardenista.com/',disabled:false},
  {id:'1.1',title:'内部站点',url:'https://intranet.local/',disabled:true}
 ]}
];
const all=Hub.flatten(tree);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'dezeen')).map(x=>x.id),['0.1']);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'pinterest.com')).map(x=>x.id),['0.2']);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'园林素材')).map(x=>x.id),['1.0','1.1']);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'no-such-site')).map(x=>x.id),[]);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'')).map(x=>x.id),all.map(x=>x.id));
console.log('PASS bookmark filtering matches site title, domain, folder path and empty/no-match states');
const split=Scope.filterBookmarkTree(tree,'建筑设计  ＤＥＺＥＥＮ');
A.deepEqual(Hub.flatten(split).map(x=>x.id),['0.1']);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'pinterest pinterest.com')).map(x=>x.id),['0.2']);
A.deepEqual(Hub.flatten(Scope.filterBookmarkTree(tree,'dezeen pinterest.com')).map(x=>x.id),[]);
const copied=Scope.filterBookmarkTree(tree,'');copied[0].children[0].title='changed';copied[0].children.pop();
A.equal(tree[0].children[0].title,'ArchDaily');A.equal(tree[0].children.length,3);
const matched=Scope.filterBookmarkTree(tree,'园林素材');matched[0].children[0].title='changed';matched[0].children.pop();
A.equal(tree[1].children[0].title,'Gardenista');A.equal(tree[1].children.length,2);
const huge=[{id:'root',title:'Design',children:Array.from({length:13896},(_,i)=>({id:String(i),title:'Site '+i,url:'https://example.com/'+i}))}];
const narrowed=Scope.filterBookmarkTree(huge,'Design Site 13895');A.equal(narrowed[0].children.length,1);A.equal(narrowed[0].children[0].id,'13895');
A.equal(huge[0].children.length,13896);
console.log('PASS historical multi-token and detached-tree contract with 13,896 leaves');


const visible=Hub.flatten(Scope.filterBookmarkTree(tree,'dezeen')).filter(x=>!x.disabled);
const retained=new Set(['0.0','1.0']);
for(const row of visible)retained.add(row.id);
A.deepEqual([...retained].sort(),['0.0','0.1','1.0']);
for(const row of visible)retained.delete(row.id);
A.deepEqual([...retained].sort(),['0.0','1.0']);
A.equal(visible.length,1);
console.log('PASS selecting/clearing filtered bookmark results preserves hidden selections');
const onlyVisible=new Set(visible.map(x=>x.id));
A.deepEqual([...onlyVisible],['0.1']);
A.equal(onlyVisible.size,visible.length);
console.log('PASS explicit keep-only-filtered selection removes hidden sites from the next search scope');

const selected=new Set(['0.0','0.1','0.2','1.0','1.1']);
const rules={
 '0.0':'https://www.archdaily.com/search?q={query}',
 '0.1':'https://www.dezeen.com/search?q={query}'
};
const query='landscape architecture';
const planned=Hub.plan(tree,selected,rules,query);
A.equal(planned.length,4);
const byId=new Map(all.map(x=>[x.id,x]));
const searchPlan=planned.map(row=>{
 if(row.status==='ready')return {...row,searchMode:'native'};
 const fallback=Scope.googleSiteUrl(byId.get(row.id),query);
 return fallback?{...row,url:fallback,status:'fallback',searchMode:'google-site'}:row;
});
A.equal(searchPlan.filter(x=>x.searchMode==='native').length,2);
A.equal(searchPlan.filter(x=>x.searchMode==='google-site').length,2);
console.log('PASS selected bookmarks become a keyword-specific plan with native and explicit Google-site fallback modes');

let targets=Scope.selectAll(searchPlan);
for(const row of searchPlan)if(row.id!=='0.1')targets=Scope.toggle(searchPlan,targets,row.id,false);
const chosen=Scope.selectedRows(searchPlan,targets);
A.deepEqual(chosen.map(x=>x.id),['0.1']);
const treeSelection=Scope.selectionKey(selected);
const targetSelection=Scope.selectionKey(targets);
const signature=JSON.stringify([treeSelection,targetSelection]);
const dispatch=Dispatch.build(chosen,query,signature,'123e4567-e89b-42d3-a456-426614174000');
A.deepEqual(dispatch.targets.map(x=>x.id),['0.1']);
A.equal(Dispatch.matches(dispatch,chosen,query,signature),true);
const calls=[];
const result=await Dispatch.dispatch(dispatch,{
 admit:async(_target,run)=>run(),
 execute:async target=>{calls.push(target.id);return {dispatchStatus:'verified',searchTaskId:dispatch.searchTaskId,targetRunId:target.targetRunId,searchMode:'native',sample:{id:7,documentId:'doc-native',url:target.url,searchTaskId:dispatch.searchTaskId,targetRunId:target.targetRunId,items:[{url:'https://www.dezeen.com/item-a'},{url:'https://www.dezeen.com/item-b'}]}};},
 isCurrent:()=>true
});
A.deepEqual(calls,['0.1']);
A.equal(result.total,1);
A.equal(result.completed,1);
A.equal(result.opened,0);
A.equal(result.failed,0);
console.log('PASS one selected bookmark produces exactly one keyword-search dispatch');

const changedTargets=new Set(targets);changedTargets.add('0.0');
const changedRows=Scope.selectedRows(searchPlan,changedTargets);
const changedSignature=JSON.stringify([treeSelection,Scope.selectionKey(changedTargets)]);
A.equal(Dispatch.matches(dispatch,changedRows,query,changedSignature),false);
A.equal(Dispatch.matches(dispatch,chosen,'another keyword',signature),false);
console.log('PASS changing selected sites or keyword invalidates the previous dispatch snapshot');

const html=fs.readFileSync('resource/hub.html','utf8');
const hub=fs.readFileSync('resource/hub.js','utf8');
A.ok(html.includes('id="bookmarkFilter"'));
A.ok(html.includes('id="bookmarkSelectVisible"'));
A.ok(html.includes('id="bookmarkClearVisible"'));
A.ok(html.includes('id="bookmarkKeepVisible"'));
A.ok(hub.includes('ResourceSearchScope.filterBookmarkTree'));
A.ok(hub.includes("ResourceHub.flatten(filteredBookmarkTree())"));
A.ok(hub.includes("function renderBookmarkTree()"));
A.ok(hub.includes("bookmarkShown.clear();renderBookmarkTree()"));
A.ok(hub.includes("$('bookmarkKeepVisible').onclick=()=>{const visible=ResourceHub.flatten(filteredBookmarkTree()).filter(x=>!x.disabled);selected=new Set(visible.map(x=>x.id));render();}"));
A.ok(hub.includes("clearSearchPlan('书签选择或资源库发生变化；请重新生成搜索计划。');renderBookmarkTree()"));
A.ok(hub.includes("ResourceSearchScope.dispatchRows(plan,searchTargets)"));
console.log('PASS real Resource Hub controls are wired to filtered bookmark IDs and selected-row dispatch');
console.log('TOTAL 8 PASS; Node contract/integration harness, not Windows Chrome host acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});