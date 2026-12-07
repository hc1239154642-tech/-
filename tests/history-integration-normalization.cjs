const A=require('node:assert/strict'),{fake,raw,H,C}=require('./history-alpha8-r1.cjs'),B=require('../resource/history-bridge'),crypto=require('node:crypto').webcrypto;
const empty={tasks:[],items:[],annotations:[]};
const fixture=(patch)=>{const r=structuredClone(raw);Object.assign(r.batches[0].items[0],patch);return r};
const cases=[];for(const [name,patch,accept] of [
 ['long unicode URL',{url:'https://example.org/'+ '界'.repeat(1000)},false],
 ['whitespace-only truncated title',{title:' '.repeat(512)+'X'},false],
 ['long unicode cover',{cover:'https://example.org/'+ '界'.repeat(1000)},true],
 ['metadata truncation ends in whitespace',{metadata:{author:'A'+' '.repeat(255)+'B'}},true],
 ['ordinary unicode URL',{url:'https://example.org/设计'},true],
 ['ordinary metadata',{metadata:{author:' A B '}},true],
 ['boundary URL below maximum',{url:'https://example.org/'+'界'.repeat(908)},true],
 ['boundary URL above maximum',{url:'https://example.org/'+'界'.repeat(909)},false],
 ['boundary title valid',{title:' '.repeat(511)+'X'},true],
 ['boundary title invalid',{title:' '.repeat(512)+'X'},false],
])for(const mode of ['catalog','append','bridge'])cases.push({name:name+' / '+mode,patch,accept,mode});
const extra=[['sparse failures',r=>{r.requested=2;r.errors=Array(1)},false],['expanded plan URL',r=>{r.plan=[{id:'s',url:'https://example.org/'+ '界'.repeat(1000),ruleKey:'{}'}]},false]];
for(const [name,mutate,accept] of extra)for(const mode of ['catalog','append','bridge'])cases.push({name:name+' / '+mode,mutate,accept,mode});
async function run(x){const r=fixture(x.patch||{});x.mutate?.(r);if(x.mode==='catalog'){const a=C.restore(r);if(!x.accept)A.equal(a,null);else{A.ok(a);A.deepEqual(C.restore(a),a);}return;}const db=fake(empty);const ctx={history:{...H,open:async()=>({...db,close(){}})},catalog:C,factory:{},crypto};const work=x.mode==='append'?()=>H.append(db,'test',r,C):()=>B.archive(r,ctx);if(!x.accept){await A.rejects(work());A.deepEqual(db.state,empty);}else{await work();const s=db.state;A.equal(H.audit(s.tasks,s.items,s.annotations,C).count,1);if(x.mode==='bridge')A.equal((await work()).duplicate,true);}}
(async()=>{const out=[];for(const x of cases){try{await run(x);out.push({name:x.name,pass:true});console.log('PASS '+x.name)}catch(e){out.push({name:x.name,pass:false,error:e.message});console.log('FAIL '+x.name+' '+e.message.split('\n')[0])}}console.log(JSON.stringify(out));const ok=out.filter(x=>x.pass).length;console.log(`${ok}/${out.length} normalization checks`);if(ok!==out.length)process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
