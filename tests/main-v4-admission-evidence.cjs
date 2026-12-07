'use strict';
const A=require('node:assert/strict'),G=require('../tools/main-v4-admission-evidence.cjs');
function exercise(G,A,clone){
 const kinds={I02:['rollback-review'],I06:['host-review'],I10:['host-review'],I11:['independent-review'],I12:['host-review','independent-review','rollback-review','license-review','archive-review']};
 const ledger={rows:Array.from({length:12},(_,i)=>{const id='I'+String(i+1).padStart(2,'0');return {id,status:'PASS',review_evidence:(kinds[id]||['source-review']).map((kind,k)=>({kind,path:'docs/evidence/'+id+'-'+kind+'.json',sha256:String(i*5+k+1).padStart(64,'0')}))};})};
 const old=d=>Array.isArray(d.rows)&&d.rows.length===12&&new Set(d.rows.map(x=>x.id)).size===12&&Array.from({length:12},(_,i)=>'I'+String(i+1).padStart(2,'0')).every(id=>d.rows.some(x=>x.id===id))&&d.rows.every(x=>x.status==='PASS'&&x.review_evidence?.length);
 const cases=[
 ['valid structural control',()=>{},true],
 ['pending status',d=>d.rows[0].status='PARTIAL',false],
 ['empty evidence',d=>d.rows[0].review_evidence=[],false],
 ['string evidence',d=>d.rows[0].review_evidence='claimed',false],
 ['array of placeholder strings',d=>d.rows[0].review_evidence=['claimed'],false],
 ['path traversal',d=>d.rows[0].review_evidence[0].path='docs/evidence/../secret.json',false],
 ['missing file',d=>d.rows[0].review_evidence[0].path='docs/evidence/missing.json',false],
 ['wrong digest',d=>d.rows[0].review_evidence[0].sha256='f'.repeat(64),false],
 ['duplicate proof',d=>d.rows[0].review_evidence.push(clone(d.rows[0].review_evidence[0])),false],
 ['cross-group reused path and digest',d=>d.rows[2].review_evidence=[clone(d.rows[0].review_evidence[0])],false],
 ['cross-group same digest different path',d=>{d.rows[2].review_evidence[0].sha256=d.rows[0].review_evidence[0].sha256;},false],
 ['wrong review kind for source group',d=>d.rows[0].review_evidence[0].kind='host-review',false],
 ['unapproved type',d=>d.rows[0].review_evidence[0].kind='synthetic-pass',false],
 ['no host review',d=>d.rows[5].review_evidence[0].kind='source-review',false],
 ['no license review',d=>d.rows[11].review_evidence=d.rows[11].review_evidence.filter(x=>x.kind!=='license-review'),false],
 ['duplicate group',d=>d.rows[1].id=d.rows[0].id,false],
 ['unknown group',d=>d.rows[1].id='I99',false]
 ];
 const known=new Map(ledger.rows.flatMap(x=>x.review_evidence.map(e=>[e.path,e.sha256])));
 let prior=0,after=0;
 for(const [name,change,want] of cases){const d=clone(ledger);change(d);if(old(d)===want)prior++;const r=G.checkAdmission(d,(p,h)=>known.get(p)===h || (name==='cross-group same digest different path' && p===d.rows[2].review_evidence[0].path && h===d.rows[0].review_evidence[0].sha256));if(r.structuralPass===want)after++;else throw Error(name+': '+JSON.stringify(r));}
 A(after===cases.length);return {before:prior,after,total:cases.length};
}
const r=exercise(G,A,structuredClone);A.equal(r.after,r.total);
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jingsou-admission-'));
try{
 const dir=path.join(root,'docs','evidence');fs.mkdirSync(dir,{recursive:true});
 const bytes=Buffer.from('synthetic review summary');const digest=crypto.createHash('sha256').update(bytes).digest('hex');
 fs.writeFileSync(path.join(dir,'summary.json'),bytes);
 const verify=G.fileVerifier(root,fs,path,crypto);
 A.equal(verify('docs/evidence/summary.json',digest),true);
 A.equal(verify('docs/evidence/summary.json','f'.repeat(64)),false);
 fs.writeFileSync(path.join(dir,'empty.json'),'');A.equal(verify('docs/evidence/empty.json',crypto.createHash('sha256').update('').digest('hex')),false);
 A.throws(()=>verify('docs/evidence/nonexistent.json',digest));
 fs.writeFileSync(path.join(root,'outside.json'),bytes);
 fs.symlinkSync(path.join(root,'outside.json'),path.join(dir,'link.json'));
 A.equal(verify('docs/evidence/link.json',digest),false);
 console.log(JSON.stringify(r),'plus 5 filesystem contract cases; synthetic only, no host approval');
}finally{fs.rmSync(root,{recursive:true,force:true});}


// Independently check source-evidence references, including still-open groups.
const sourceRoot=path.resolve(__dirname,'..');
const sourceLedger=JSON.parse(fs.readFileSync(path.join(sourceRoot,'docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json'),'utf8'));
const verifySource=G.sourcePathVerifier(sourceRoot,fs,path);
const sourceCheck=G.checkSourcePaths(sourceLedger,verifySource);
A.deepEqual(sourceCheck.blocked,[],'actual functional ledger contains broken source references');
A.equal(sourceCheck.structuralPass,true);
const validPath='manifest.json';
const cases=[
 ['open but valid',{id:'I10',status:'OPEN',paths:[validPath]},true],
 ['missing even though OPEN',{id:'I10',status:'OPEN',paths:['docs/not-a-real-source-evidence-file-abcdef.json']},false],
 ['historical broken I10 link',{id:'I10',status:'OPEN',paths:['docs/M148D-104-ENGINE-BUG22-HOST-ACCEPTANCE.csv']},false],
 ['duplicate reference',{id:'I10',status:'PARTIAL',paths:[validPath,validPath]},false],
 ['empty paths',{id:'I10',status:'PARTIAL',paths:[]},false],
 ['missing paths',{id:'I10',status:'PARTIAL'},false],
 ['traversal',{id:'I10',status:'OPEN',paths:['docs/../manifest.json']},false],
 ['directory',{id:'I10',status:'OPEN',paths:['docs']},false],
 ['absolute',{id:'I10',status:'OPEN',paths:['/manifest.json']},false]
];
for(const [name,row,want] of cases)A.equal(G.checkSourcePaths({rows:[row]},verifySource).structuralPass,want,name);
A.equal(G.checkSourcePaths({rows:[{id:'I01',paths:[validPath]},{id:'I02',paths:[validPath]}]},verifySource).structuralPass,true,'legitimate shared source path across groups');
const linkRoot=fs.mkdtempSync(path.join(os.tmpdir(),'jingsou-source-link-'));
try{
 fs.writeFileSync(path.join(linkRoot,'target.json'),'source');
 fs.symlinkSync(path.join(linkRoot,'target.json'),path.join(linkRoot,'alias.json'));
 A.equal(G.sourcePathVerifier(linkRoot,fs,path)('alias.json'),false);
}finally{fs.rmSync(linkRoot,{recursive:true,force:true});}
console.log('PASS actual ledger source reference closure plus 11 source-path fault injections; no host admission inferred');
