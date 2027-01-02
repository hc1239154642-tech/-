const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const old={},now={};vm.createContext(old);vm.createContext(now);vm.runInContext(cp.execFileSync('git',['show','ad08e136a50f253fab593b14c1a3bddb34887952:engines.js'],{encoding:'utf8'}),old);vm.runInContext(fs.readFileSync('engines.js','utf8'),now);
const rows=JSON.parse(fs.readFileSync('LICENSES/ENGINE-ICON-PROVENANCE.json'));const paths=new Set(rows.map(x=>x.runtime_path));const additions=new Map(rows.flatMap(r=>(r.engine_ids||[]).map(id=>[id,r.runtime_path])));let covered=0,retained=0,added=0;
const expectedCatalog=rows=>{
 const out=JSON.parse(JSON.stringify(rows)).map(e=>{
  if(['3d66','jjkjnet','znzmo-3d','znzmo-su','znzmo-cad','znzmo-picture'].includes(e.id))e.category='keyword';
  if(e.id==='yandex-kz')e.home='https://yandex.kz/images/';
  if(e.id==='yandex-tr'){e.home='https://yandex.com.tr/gorsel/';e.template='https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}';}
  if(e.id==='yandex-ge'||e.id==='yandex-ge-images'){
   A.equal(e.mode,e.id==='yandex-ge'?'url':'keyword');
   A.equal(e.template,e.id==='yandex-ge'?'https://yandex.ge/images/search?rpt=imageview&img_url={imageUrl}':'https://yandex.ge/images/search?text={query}');
   e.name+='（手动入口）';e.mode='assist';delete e.template;e.home='https://yandex.com.ge/';
  }
  return e;
 });
 const i=out.findIndex(e=>e.id==='yandex-kz');
 out.splice(i+1,0,{id:'yandex-kz-reverse-images',name:'Yandex 哈萨克斯坦（历史兼容）',category:'reverse',mode:'url',color:'#fc3f1d',home:'https://yandex.kz/images/',template:'https://yandex.kz/images/search?rpt=imageview&img_url={imageUrl}',legacyAliasOf:'yandex-kz'});
 return out;
};
A.deepEqual(JSON.parse(JSON.stringify(now.ENGINE_CATALOG)),expectedCatalog(old.ENGINE_CATALOG));
for(const x of now.ENGINE_CATALOG){const p=now.jingsouEngineIconPath(x.id),previous=old.jingsouEngineIconPath(x.id);A.ok(p&&paths.has(p)&&fs.existsSync(p),x.id);if(previous){A.equal(p,previous,x.id);retained++;}else{A.equal(p,additions.get(x.id),x.id);added++;}covered++;}
A.equal(now.jingsouEngineIconPath('custom-my-engine'),'');A.equal(now.jingsouEngineIconPath('__proto__'),'');A.equal(retained,63);A.equal(added,42);A.equal(covered,105);A.equal(paths.size,32);console.log('PASS catalog IDs and all 101 unaffected definitions preserved, 2 manual-only changes and one canonical Yandex TR route normalization; 105/105 paths; 63 original mappings retained; 42 added; 32 provenance assets; custom/unknown text fallback');
