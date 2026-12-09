const a=require('node:assert/strict'),c=require('../resource/core'),r=require('../resource/collector'),g=require('../resource/catalog');let n=0;const t=(f)=>{f();n++};const site={url:'https://a.test/'};
for(const tpl of ['https://a.test/{query}','https://a.test/search/{query}','https://a.test/.{query}','https://a.test/{query}/end'])for(const q of ['.','..'])t(()=>a.throws(()=>c.searchUrl(site,tpl,q)));
for(const q of ['.','..','a/b','%2e%2e','\\','?','#','中文','😀','a&b','\u0000'])t(()=>a.equal(new URL(c.searchUrl(site,'https://a.test/search?q={query}',q)).searchParams.get('q'),q));
t(()=>a.equal(c.safeUrl({toString:()=>site.url}),null));
for(const type of ['alien',{},[],true,123])t(()=>a.throws(()=>r.rule({card:'a',title:'b',link:'c',type})));
t(()=>a.equal(r.merge([{site:'a',items:[{title:'a',url:'https://a.test/#1'},{title:'b',url:'https://a.test/#2'}]}]).length,2));
const snap={query:'x',requested:1,batches:[{siteId:'1',site:'a',items:[{title:'x',url:'https://a.test/'}]}],errors:[],createdAt:new Date().toISOString()};
t(()=>a.ok(g.restore(snap)));t(()=>a.equal(g.restore({...snap,batches:[{...snap.batches[0],items:[]}]}),null));t(()=>a.equal(g.restore({...snap,requested:2}),null));t(()=>a.equal(g.restore({...snap,requested:2,errors:[{}]}),null));
console.log(n+' R1 audit checks PASS');
const before=n,tree=c.normalize([{url:site.url},{url:site.url}]),rules={'0':'https://a.test/?q={query}','1':'https://a.test/?q={query}'},selected=new Set(['0','1']);
for(const q of ['', ' ', 'x'.repeat(513),null,42,'\ud800'])t(()=>a.throws(()=>c.plan(tree,selected,rules,q)));
t(()=>a.equal(c.plan(tree,selected,rules,'book').length,1));t(()=>a.deepEqual(c.plan(tree,selected,rules,'book',false).map(x=>x.id),['0','1']));
// Cartesian boundary matrix, actual parsed URL must preserve the query value and origin.
for(const base of ['https://a.test/','https://a.test:8443/','http://a.test/'])for(const q of ['.','..','a/b','%2e%2e','\\','?','#','中文','😀','a&b','\u0000','a+b',' x ','x=y'])for(const suffix of ['?q={query}','search?x=1&q={query}','search?q=prefix{query}suffix'])t(()=>{const u=new URL(c.searchUrl({url:base},base+suffix,q));a.equal(u.origin,new URL(base).origin);a.equal(u.searchParams.get('q'),suffix.includes('prefix')?'prefix'+q+'suffix':q);});
console.log((n-before)+' R2 audit checks PASS');
