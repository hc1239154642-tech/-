'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const A=require('node:assert/strict');
function parseCSV(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
  else if(c==='"')quoted=true;
  else if(c===','){row.push(field);field='';}
  else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
  else if(c!=='\r')field+=c;
 }
 if(field.length||row.length){row.push(field);rows.push(row);}
 return rows;
}
const matrix=parseCSV(fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8'));
const header=matrix.shift();
const rows=matrix.map(v=>Object.fromEntries(header.map((k,i)=>[k,v[i]])));
const sandbox={};
vm.runInNewContext(fs.readFileSync('engines.js','utf8')+'\n;globalThis.__ENGINE_CATALOG=ENGINE_CATALOG;',sandbox);
const catalog=Array.from(sandbox.__ENGINE_CATALOG||[]).map(x=>({id:x.id,name:x.name,category:x.category,mode:x.mode,template:x.template,home:x.home,market:x.market}));
A.equal(catalog.length,104,'production ENGINE_CATALOG must contain exactly 104 entries');
A.equal(rows.length,104,'evidence matrix must contain exactly 104 rows');
A.equal(new Set(catalog.map(x=>x.id)).size,104,'production catalog IDs must be unique');
A.equal(new Set(rows.map(x=>x.id)).size,104,'matrix IDs must be unique');
const matrixById=new Map(rows.map(x=>[x.id,x]));
for(const engine of catalog){
 const row=matrixById.get(engine.id);
 A.ok(row,'production engine missing from evidence matrix: '+engine.id);
 A.equal(row.name,engine.name,'name drift: '+engine.id);
 A.equal(row.category,engine.category,'category drift: '+engine.id);
}
const catalogIds=new Set(catalog.map(x=>x.id));
for(const row of rows)A.ok(catalogIds.has(row.id),'matrix row missing from production catalog: '+row.id);
A.deepEqual(catalog.reduce((o,x)=>(o[x.category]=(o[x.category]||0)+1,o),{}),{reverse:44,keyword:54,design:6});
const popup=fs.readFileSync('popup.js','utf8');
A.ok(popup.includes('以图搜图 '+'' )===false || popup.includes('catalogCounts.reverse'),'popup must derive image-search count from production catalog');
A.ok(popup.includes('catalogCounts.keyword')&&popup.includes('catalogCounts.design'),'popup must distinguish keyword and design engines');
A.ok(popup.includes('pendingCandidates')&&popup.includes('不计入可用引擎'),'40 review-only candidates must not be counted as formal executable engines');
function family(prefix,expected){
 const list=catalog.filter(x=>x.id===prefix||x.id.startsWith(prefix+'-'));
 A.equal(list.length,expected,prefix+' regional entry count');
 const templates=list.map(x=>x.template).filter(Boolean);
 A.equal(new Set(templates).size,templates.length,prefix+' URL templates must be unique');
 return list;
}
const google=family('google-lens',8);
A.ok(google.every(x=>x.mode==='url'&&x.template?.includes('{imageUrl}')),'Google Lens regional records must retain URL image-search contract');
const bing=family('bing-visual',9);
A.ok(bing.every(x=>x.mode==='url'&&x.template?.includes('{imageUrl}')),'Bing Visual regional records must retain URL image-search contract');
const yandex=catalog.filter(x=>x.id==='yandex'||x.id.startsWith('yandex-'));
A.equal(yandex.length,20,'Yandex reverse + keyword regional records');
const yandexManual=yandex.filter(x=>x.id==='yandex-ge'||x.id==='yandex-ge-images');
A.equal(yandexManual.length,2,'Yandex Georgia entries must remain represented');
A.ok(yandexManual.every(x=>x.mode==='assist'&&x.home==='https://yandex.com.ge/'&&!x.template),'Yandex Georgia must remain a manual official-home handoff until a regional image endpoint is verified');
const yandexTemplates=yandex.filter(x=>x.template);
A.equal(yandexTemplates.length,18,'only 18 Yandex entries currently have verified URL templates');
A.equal(new Set(yandexTemplates.map(x=>x.template)).size,18,'remaining Yandex URL templates must be unique');
const pinterest=family('pinterest-lens',6);
A.ok(pinterest.every(x=>x.mode==='assist'),'Pinterest Lens records remain assist mode until each regional entry is verified');
for(const x of catalog){
 if(x.template){
  A.ok(x.template.startsWith('https://'),'engine template must use HTTPS: '+x.id);
  if(x.category==='reverse'&&x.mode==='url')A.ok(x.template.includes('{imageUrl}'),'reverse URL engine missing image placeholder: '+x.id);
  if(x.category==='keyword'&&x.mode==='keyword')A.ok(x.template.includes('{query}'),'keyword engine missing query placeholder: '+x.id);
 }
}
console.log('PASS 104-engine production catalog parity: 104 IDs, names and categories match evidence matrix');
console.log('PASS regional isolation: Google Lens 8, Bing Visual 9, Yandex 20, Pinterest Lens 6');
console.log('NOTE all regional checks are static catalog integrity only; liveVerified remains unchanged');
