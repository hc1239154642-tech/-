const A=require('node:assert/strict'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
// The historical reference is immutable. A missing old object must not
// prevent independent execution of the six current-source assertions.
const baseline='b8cb5d63cfb4fffa0b25586135d30163c065e736';
const read=(name,old)=>{if(!old)return require('../resource/'+name);const ctx={module:{exports:{}},URL,console};vm.runInNewContext(execFileSync('git',['show',`${baseline}:resource/${name}.js`],{encoding:'utf8'}),ctx);return ctx.module.exports;};
const m=old=>({core:read('core',old),collector:read('collector',old)});const site={url:'https://example.org/'},rule={card:'.card',title:'h2',link:'a'};
const rejects=fn=>{try{fn();return false}catch{return true}};
const tests=[['uppercase host/default port mismatch',x=>x.core.searchUrl(site,'https://EXAMPLE.org:443/?q={query}','book')==='https://example.org/?q=book'],['false cover silently accepted',x=>rejects(()=>x.collector.rule({...rule,cover:false}))],['numeric identifier silently accepted',x=>rejects(()=>x.collector.rule({...rule,identifier:0}))],['null type silently accepted',x=>rejects(()=>x.collector.rule({...rule,type:null}))],['normal Chinese query',x=>new URL(x.core.searchUrl(site,site.url+'?q={query}','景观 PPT')).searchParams.get('q')==='景观 PPT'],['valid no-cover rule',x=>x.collector.rule(rule).card==='.card']];
let probes=0;function failures(rows,modules){probes++;if(rows.every(x=>x[1](modules)))return [];if(rows.length===1)return [rows[0][0]];const mid=Math.floor(rows.length/2);return [...failures(rows.slice(0,mid),modules),...failures(rows.slice(mid),modules)]};const current=failures(tests,m(false));A.deepEqual(current,[]);const currentProbes=probes;
console.log('PASS Alpha4 current-source 6/6; probes',currentProbes);
try{execFileSync('git',['cat-file','-e',baseline+'^{commit}'],{stdio:'pipe'});}catch{
 console.error('HISTORICAL_BASELINE_BLOCKED: '+baseline+' is absent. Current 6/6 passed; historical four-defect replay NOT_RUN. Restore the exact original bundle/object. No substitute baseline.');
 process.exit(1);
}
probes=0;const before=failures(tests,m(true));A.deepEqual(before,tests.slice(0,4).map(x=>x[0]));console.log('Alpha4 pre-round differential baseline',baseline,'probes',probes,'failures',JSON.stringify(before),'patched probes',currentProbes,'6/6 PASS');
