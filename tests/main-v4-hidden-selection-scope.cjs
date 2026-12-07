'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('gallery.js','utf8');
const start=s.indexOf('function updateSelectionBar()'),end=s.indexOf('\nfunction resolutionLevel(',start);
A.ok(start>=0&&end>start);
for(const [total,folded,other] of [[0,0,0],[3,0,2],[5,1,2]]){
 const nodes={};for(const k of ['#showSelectedOnly','#selectedCount','#selectionHint'])nodes[k]={setAttribute(){}};
 const ctx=vm.createContext({state:{visible:[],selected:new Set(),selectedOnly:false},JingSouCrossEngine:{selectionSummary:()=>({total,folded,otherHidden:other})},$:k=>nodes[k]});
 vm.runInContext(s.slice(start,end)+'\nupdateSelectionBar();',ctx);
 if(total){A.match(nodes['#selectionHint'].textContent,/下载所选及重新搜索包含全部已选图片（含隐藏项）/);A.equal(nodes['#selectedCount'].textContent.includes('隐藏 '+(folded+other)),folded+other>0)}
 else A.match(nodes['#selectionHint'].textContent,/选择图片/);
}
A.match(s,/const selectedImages = state\.images\.filter\(\(image\) => state\.selected\.has/);
A.match(s,/const selected = state\.images\.filter\(image=>state\.selected\.has/);
console.log('PASS hidden and folded selection count and download/research scope (3 cases)');
