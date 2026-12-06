const a=require('node:assert/strict'),C=require('../resource/collector');let n=0;const t=f=>{f();n++};const urls=['https://example.org/search?q=a','https://example.org/search?q=b'];const row=x=>({title:x,url:'https://example.org/book/'+x});const good=[[row('a'),row('b')],[row('b'),row('c')]];
t(()=>a.deepEqual(C.verifyExtraction(urls,good),[{count:2},{count:2}]));
for(const bad of [[],[good[0]], [[],good[1]],[[row('a'),row('a')],good[1]],[good[0],good[0].slice().reverse()],[[...good[0],{title:'x',url:urls[1]}],good[1]],[[...good[0],{title:'x',url:'https://evil.invalid/'}],good[1]],[[...good[0],{title:' ',url:'https://example.org/other'}],good[1]]])t(()=>a.throws(()=>C.verifyExtraction(urls,bad)));
for(const bad of [[urls[0],urls[0]],[urls[0],'https://evil.invalid/search']])t(()=>a.throws(()=>C.verifyExtraction(bad,good)));
console.log(n+' dual extraction sample checks PASS');
