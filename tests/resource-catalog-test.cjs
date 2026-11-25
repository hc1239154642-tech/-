const a=require('node:assert/strict'),c=require('../resource/catalog');let n=0;function t(f){f();n++;}
t(()=>a.equal(c.identity('book','0-306-40615-2'),'isbn:9780306406157'));t(()=>a.equal(c.identity('book','9780306406158'),null));t(()=>a.equal(c.identity('book','1234567890'),null));t(()=>a.equal(c.identity('film','tt1234567'),'imdb:tt1234567'));t(()=>a.equal(c.identity('paper','10.1234/ABC'),'doi:10.1234/abc'));t(()=>a.equal(c.identity('music','US-ABC-12-12345'),'isrc:USABC1212345'));
const b=(siteId,url,identifier,type='book',title='同名书')=>({siteId,site:'同名网站',items:[{url,identifier,type,title}]});
t(()=>{const r=c.aggregate([b('a','https://a.test/1','0306406152'),b('b','https://b.test/2','9780306406157')]);a.equal(r.length,1);a.equal(r[0].sources.length,2);});
t(()=>a.equal(c.aggregate([b('a','https://a.test/1',''),b('b','https://b.test/2','')]).length,2));t(()=>a.equal(c.aggregate([b('a','https://a.test/1#x',''),b('b','https://a.test/1#y','')]).length,2));t(()=>a.equal(c.aggregate([b('a','javascript:alert(1)','')]).length,0));t(()=>a.equal(c.aggregate([b('a','https://u:p@a.test/1','')]).length,0));t(()=>a.equal(c.filter(c.aggregate([b('a','https://a.test/1','')]),'film','').length,0));t(()=>a.equal(c.filter(c.aggregate([b('a','https://a.test/1','','book','ＰＰＴ')]),'all','ppt').length,1));console.log(n+' catalog checks PASS');
const snap={query:'书籍',requested:2,batches:[b('a','https://a.test/1','0306406152')],errors:['b: timeout'],createdAt:'2026-11-25T00:00:00Z'};
t(()=>a.deepEqual(c.restore(JSON.parse(JSON.stringify(snap))).errors,snap.errors));
t(()=>a.equal(c.restore({...snap,requested:0}),null));
t(()=>a.equal(c.restore({...snap,batches:[snap.batches[0],snap.batches[0]]}),null));
t(()=>a.equal(c.restore({...snap,batches:[b('a','javascript:alert(1)','')]}),null));
t(()=>a.equal(c.restore({...snap,createdAt:'bad'}),null));
t(()=>a.equal(c.restore({...snap,batches:[{...snap.batches[0],items:Array(201).fill(snap.batches[0].items[0])}]}),null));
console.log('6 persistence checks PASS');

let m=0;const r=fn=>{fn();m++};r(()=>a.deepEqual(c.aggregate([b('a','https://a.test/#/book/1',''),b('a','https://a.test/#/book/2','')]).map(x=>x.sources[0].url),['https://a.test/#/book/1','https://a.test/#/book/2']));r(()=>a.equal(c.aggregate([b('a','https://a.test/#/book/1','0306406152'),b('b','https://b.test/#/book/2','9780306406157')])[0].sources.length,2));r(()=>a.equal(c.restore({...snap,batches:[{...snap.batches[0],siteId:'a'.repeat(257)}]}),null));console.log(m+' source identity checks PASS');
