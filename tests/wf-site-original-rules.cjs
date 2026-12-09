const assert=require('node:assert/strict');const H=require(process.env.HD_RULES||'../gallery-hd-rules.js');let pass=0,fail=0;
function check(label,fn){try{fn();pass++;console.log('PASS',label)}catch(e){fail++;console.error('FAIL',label,e.message)}}
const P='https://images.pexels.com/photos/2014422/pexels-photo-2014422.jpeg',F='https://live.staticflickr.com/7372/12502775644_acfd415fa7';
const q=['auto=compress&cs=tinysrgb&dpr=2&h=650&w=940','auto=compress&cs=tinysrgb&h=650&w=940','auto=compress&cs=tinysrgb&h=350','auto=compress&cs=tinysrgb&h=130','auto=compress&cs=tinysrgb&fit=crop&h=1200&w=800','auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200','auto=compress&cs=tinysrgb&dpr=1&fit=crop&h=200&w=280'];
const expected=(url,rule)=>[{url,rule,status:'candidate'}];
for(const query of q)for(const reorder of [false,true])for(const bad of ['', '&token=abc','&h=350','&watermark=0']){const u=P+'?'+(reorder?query.split('&').reverse().join('&'):query)+bad;check(u,()=>assert.deepEqual(H.candidates(u),bad?[]:expected(P,'pexels-documented-public-src')))}
for(const suffix of ['', '_t','_m','_n','_w','_z','_c','_s','_q','_b','_h','_k','_3k','_o'])for(const tail of ['', '?token=x','#anchor']){const u=F+suffix+'.jpg'+tail;check(u,()=>assert.deepEqual(H.candidates(u),!tail&&['','_t','_m','_n','_w','_z','_c'].includes(suffix)?expected(F+'_b.jpg','flickr-public-1024'):[]))}
for(const u of [P.replace('2014422/','2014423/')+'?'+q[0],P.replace('images.pexels.com','images.pexels.com.evil.test')+'?'+q[0],P.replace('https:','http:')+'?'+q[0],P+'?auto=compress&cs=tinysrgb&h=999',P+'?auto=compress&cs=tinysrgb&h=%33%35%30',P+'?'+q[0]+'#x',F.replace('live.staticflickr.com','live.staticflickr.com.evil.test')+'_w.jpg',F.replace('https://','https://u:p@')+'_w.jpg'])check('reject '+u,()=>assert.deepEqual(H.candidates(u),[]));
check('gallery index Pexels integration',()=>assert.ok(H.candidateIndex([]).forImage({url:P+'?'+q[0]}).some(x=>x.url===P&&x.status==='candidate')));
check('gallery index Flickr integration',()=>assert.ok(H.candidateIndex([]).forImage({url:F+'_w.jpg'}).some(x=>x.url===F+'_b.jpg'&&x.status==='candidate')));
console.log('TOTAL',pass,'/',pass+fail);if(fail)process.exitCode=1;
