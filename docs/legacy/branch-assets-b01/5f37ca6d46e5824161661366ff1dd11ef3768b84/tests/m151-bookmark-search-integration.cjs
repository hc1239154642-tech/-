'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const hub=fs.readFileSync(require('node:path').join(__dirname,'../resource/hub.js'),'utf8');
const bg=fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
const dispatch=fs.readFileSync(require('node:path').join(__dirname,'../resource/search-dispatch.js'),'utf8');
test('resource hub dispatches only task-selected bookmark rows and syncs the same target set for collection',()=>{
 assert.match(hub,/ResourceSearchScope\.selectedRows\(plan,searchTargets\)/);
 assert.match(hub,/ResourceSearchDispatcher\.createRequest\(\{plan,selectedIds,query/);
 assert.match(hub,/selected=new Set\(selectedIds\);render\(\)/);
 assert.match(hub,/searchMode==='google-site'/);
});
test('dispatch status distinguishes formal result evidence from opened-only navigation',()=>{
 assert.match(hub,/ResourceSearchDispatcher\.classifyResult\(x\)/);
 assert.match(hub,/dispatchVerified/);assert.match(hub,/dispatchOpened/);
 assert.match(dispatch,/result\.kind==='google-site'\)return 'opened'/);
 assert.match(dispatch,/receipt\.items\.length>=2\)return 'verified'/);
});
test('bookmark search persists one task identity before dispatch and restores without replay',()=>{
 assert.match(hub,/startBookmarkSearchTask\(request\)/);
 assert.match(hub,/resourceHubBookmarkSearchTaskV1/);
 assert.match(hub,/collectionStatus==='pending'/);
 assert.match(hub,/不会自动重放搜索提交/);
});
test('successful resource collection hands the same task to the existing gallery and history receipts',()=>{
 assert.match(hub,/finalizeBookmarkSearchTask\(checkpoint,collection\)/);
 assert.match(hub,/JingSouBookmarkGalleryBridge\.build/);
 assert.match(hub,/JingSouBookmarkGalleryBridge\.persist/);
 assert.match(hub,/resourceBookmarkSearchHistoryComplete/);
 assert.match(bg,/function updateSearchHistoryReceipt\(/);
 assert.match(bg,/resourceBookmarkSearchHistoryStart/);
});
test('no collection or gallery success is claimed without gallery and history readback',()=>{
 assert.match(hub,/const historyReady=task\.historySaved\?historyReceipt\?\.saved===true:task\.historyStatus==='disabled'/);
 assert.match(hub,/built\.complete&&galleryResult\?\.saved&&galleryOpened&&historyReady/);
 assert.match(hub,/尚未全部闭环，未标记成功/);
});
console.log('M151 bookmark search integration wiring tests registered');
