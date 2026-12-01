'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),Scope=require('../resource/search-scope');
const rows=[
 {id:'pinterest-jp',title:'Pinterest Japan',url:'https://jp.pinterest.com/lens-search/',path:['设计资料','图片搜索','Pinterest'] ,status:'ready'},
 {id:'yandex-tr',title:'Yandex Turkey',url:'https://yandex.com.tr/gorsel/search',path:['图片搜索','Yandex'] ,status:'ready'},
 {id:'hifini',title:'Hifini',url:'https://hifini.com/',path:['音乐','Hifini'],status:'fallback'},
 {id:'local',title:'本地地址',url:'http://localhost/',path:['测试'],status:'unconfigured'}
];
A.deepEqual(Scope.filterRows(rows,'pinterest').map(x=>x.id),['pinterest-jp']);
A.deepEqual(Scope.filterRows(rows,'yandex.com.tr').map(x=>x.id),['yandex-tr']);
A.deepEqual(Scope.filterRows(rows,'图片搜索').map(x=>x.id),['pinterest-jp','yandex-tr']);
A.deepEqual(Scope.filterRows(rows,'DESIGN').map(x=>x.id),[]);
A.deepEqual(Scope.filterRows(rows,'设计资料').map(x=>x.id),['pinterest-jp']);
A.deepEqual(Scope.filterRows(rows,'no-match'),[]);
A.equal(Scope.filterRows(rows,'').length,4);
let selected=new Set(['pinterest-jp','hifini']);
selected=Scope.selectVisible(Scope.filterRows(rows,'yandex'),selected,rows);
A.deepEqual([...selected].sort(),['hifini','pinterest-jp','yandex-tr']);
selected=Scope.invertVisible(Scope.filterRows(rows,'yandex'),selected,rows);
A.deepEqual([...selected].sort(),['hifini','pinterest-jp']);
selected=Scope.selectVisible(Scope.filterRows(rows,'Hifini'),selected,rows);
A.deepEqual([...selected].sort(),['hifini','pinterest-jp']);
selected=Scope.invertVisible(Scope.filterRows(rows,'Pinterest'),selected,rows);
A.deepEqual([...selected].sort(),['hifini']);
A.deepEqual(Scope.selectedRows(rows,selected).map(x=>x.id),['hifini']);
A.throws(()=>Scope.filterRows(null,'x'),/计划无效/);
A.throws(()=>Scope.selectVisible(rows,[],rows),/选择无效/);
A.throws(()=>Scope.invertVisible(rows,[],rows),/选择无效/);
const hub=fs.readFileSync('resource/hub.js','utf8'),html=fs.readFileSync('resource/hub.html','utf8');
A.match(hub,/ResourceSearchScope\.filterRows\(searchPlan/);
A.match(hub,/searchSiteFilter'\)\.oninput/);
A.match(hub,/ResourceSearchScope\.selectVisible\(filteredSearchPlan\(\),searchTargets,searchPlan\)/);
A.match(hub,/ResourceSearchScope\.invertVisible\(filteredSearchPlan\(\),searchTargets,searchPlan\)/);
A.match(hub,/当前筛选显示/);
A.ok(html.includes('id="searchSiteFilter"'));
A.ok(html.includes('全选当前筛选'));
A.ok(html.includes('反选当前筛选'));
A.ok(html.includes('只过滤列表，不改变已选范围'));
console.log('TOTAL 20 PASS; bookmark-site filtering preserves hidden selections and only toggles visible matches');
