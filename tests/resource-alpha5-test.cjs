const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.RESOURCE_ROOT||path.resolve(__dirname,'../resource');const C=require(path.join(root,'collector.js')),H=require(path.join(root,'core.js')),R=require(path.join(root,'catalog.js'));
const site={url:'https://example.org/'},rule={card:'.card',title:'h2',link:'a',pagination:{param:'page',pages:3}};
const cases=[];const test=(name,fn)=>cases.push({name,fn});
// Preserve unrelated URL bytes, not just decoded values (e.g. signed or opaque query fields).
for(const q of ['中文 PPT','a b','a&b=+#%','~!()*','🎵'])for(const extra of ['tag=%20&tag=+','opaque=%7e%2f%2B','empty=&flag','order=a&order=b'])for(const page of ['page','p.index'])test('pagination raw preservation '+JSON.stringify([q,extra,page]),()=>{const tpl=`https://example.org/search?q={query}&${extra}&${page}=1#result`;const u=H.searchUrl(site,tpl,q);const result=C.pageUrls(u,{...rule,pagination:{param:page,pages:3}},tpl);assert.deepEqual(result,[u,u.replace('&'+page+'=1#','&'+page+'=2#'),u.replace('&'+page+'=1#','&'+page+'=3#')]);});
test('encoded page name and literal question-mark unrelated parameter',()=>{const tpl='https://example.org/?q={query}&?page=9&%70age=1';const u=H.searchUrl(site,tpl,'book');assert.deepEqual(C.pageUrls(u,rule,tpl),[u,u.replace('%70age=1','%70age=2'),u.replace('%70age=1','%70age=3')]);});
const snap={query:'book',requested:1,createdAt:'2026-11-25T00:00:00Z',errors:[],batches:[{siteId:'0',site:'A',items:[{title:'A',url:'https://example.org/item'}]}],plan:[{id:'0',url:'https://example.org/?q=book',ruleKey:'{}'}]};
test('valid snapshot',()=>assert.ok(R.restore(snap)));
for(const origin of ['https://evil.invalid','http://example.org','https://example.org:444'])test('snapshot source origin '+origin,()=>assert.equal(R.restore({...snap,batches:[{...snap.batches[0],items:[{title:'X',url:origin+'/item'}]}]}),null));
// Preserve legacy no-plan snapshots; exact plan validation is only possible when present.
test('legacy snapshot without plan',()=>{const {plan,...legacy}=snap;assert.ok(R.restore(legacy));});
let probes=0;const failures=[];function probe(rows){probes++;return rows.filter(c=>{try{c.fn();return false}catch(e){return true}})}
function bisect(rows){const bad=probe(rows);if(!bad.length)return;if(rows.length===1){failures.push(rows[0].name);return;}const m=Math.floor(rows.length/2);bisect(rows.slice(0,m));bisect(rows.slice(m));}
if(process.env.BISECT==='1')bisect(cases);else failures.push(...probe(cases).map(x=>x.name));
console.log(JSON.stringify({total:cases.length,pass:cases.length-failures.length,fail:failures.length,probes,failures},null,2));if(failures.length)process.exitCode=1;
