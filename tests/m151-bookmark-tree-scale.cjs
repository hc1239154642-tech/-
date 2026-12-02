'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Scope=require('../resource/search-scope.js');
const Dispatcher=require('../resource/search-dispatch.js');
// Scale shape mirrors the user's exported bookmark corpus: 13,878 URLs across 291 folders.
// Rows are synthetic; this is a selection/dispatch stress test, not live-site acceptance.
const rows=Array.from({length:13878},(_,i)=>({
 id:'bookmark-'+i,title:'收藏网站 '+i,path:['总收藏','分类 '+(i%291),'子分类 '+(i%17)],
 status:i%11===0?'unconfigured':i%7===0?'fallback':'ready',
 searchMode:i%7===0?'google-site':'native',
 url:'https://site-'+i+'.example/search?q={query}'
}));
test('13,878-bookmark tree supports exact partial selection across 291 folders',()=>{
 const ids=new Set([0,145,290,291,292,700,2048,4096,8192,13877].map(i=>'bookmark-'+i));
 const selected=Scope.selectedRows(rows,ids);
 assert.equal(selected.length,10);assert.deepEqual(selected.map(x=>x.id),[...ids]);
 assert.equal(new Set(selected.map(x=>x.path[1])).size,10);
 assert.equal(selected.some(x=>x.status==='unconfigured'),false);
});
test('unselected bookmarks never enter the dispatch request and Google fallback remains distinct',()=>{
 const ids=new Set(['bookmark-0','bookmark-7','bookmark-145','bookmark-13877']);
 const selected=Scope.selectedRows(rows,ids);
 const signature=Scope.selectionKey(ids);
 const request=Dispatcher.createRequest({plan:rows,selectedIds:ids,query:'red house',selectionSignature:signature,expectedSelection:signature});
 assert.deepEqual(request.targets.map(x=>x.id),selected.map(x=>x.id));
 assert.equal(request.targets.length,4);
 assert.equal(request.targets.find(x=>x.id==='bookmark-7').searchMode,'google-site');
 assert.ok(request.targets.every(x=>ids.has(x.id)));
});
test('more than ten selected targets is rejected rather than silently truncated',()=>{
 const ids=new Set(Array.from({length:11},(_,i)=>'bookmark-'+i));
 assert.throws(()=>Dispatcher.createRequest({plan:rows,selectedIds:ids,query:'q',selectionSignature:'s',expectedSelection:'s'}),/最多选择|10/);
});
test('duplicate bookmark IDs across folder paths cannot create duplicate dispatch targets',()=>{
 const duplicated=[...rows.slice(0,3),{...rows[0],path:['另一个文件夹']}];
 const ids=new Set(['bookmark-0','bookmark-1','bookmark-2']);
 const selected=Scope.selectedRows(duplicated,ids);
 assert.equal(selected.length,3);assert.equal(new Set(selected.map(x=>x.id)).size,3);
});
console.log('M151 bookmark tree scale tests registered');
