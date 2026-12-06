'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
function exercise(bg,A){
 const cut=(a,b)=>{const i=bg.indexOf(a),j=bg.indexOf(b,i+1);if(i<0||j<=i)throw Error('missing source anchor');return bg.slice(i,j)};
 const src=cut('    if (rule.parser === "yandex" && /^','    // Bing SBIIRP result pages')+cut('    const bingCbir =','    const googleResults =');
 const run=new Function('rule','location','document','add',src);
 const rows=[];const test=(name,fn)=>{try{fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const original='https://cdn.example.com/original.jpg',preview='https://cdn.example.com/thumb.jpg',source='https://publisher.example.com/project';
 function probe(parser,payload,{attribute='data-state',path='/images/search',search=parser==='yandex'?'?rpt=imageview':'?bcid=fixture'}={}){
  const node={getAttribute:k=>k===attribute?JSON.stringify(payload):null},calls=[];
  run({parser},{hostname:parser==='yandex'?'yandex.ru':'www.bing.com',pathname:path,search},{querySelectorAll:sel=>sel==='[data-state]'&&attribute!=='data-state'?[]:[node]},(...args)=>calls.push(args));
  return calls.filter(x=>x[0]===preview&&x[1]===original);
 }
 const check=calls=>{A.ok(calls.length>0,'image candidate lost');for(const r of calls){A.equal(r[4]??0,0);A.equal(r[5]??0,0);A.ok(!r[2]||r[2]===source,'foreign source');}A.ok(calls.some(r=>r[2]===source),'publisher source lost');};
 for(const parser of ['bing','yandex'])for(const dims of [{width:6000,height:4000},{w:6000,h:4000},{width:'6000',height:'4000'},{}])test(parser+' serialized '+JSON.stringify(dims),()=>check(probe(parser,{result:{murl:original,turl:preview,purl:source,...dims}},{attribute:parser==='bing'?'m':'data-bem'})));
 for(const dims of [{width:6000,height:4000},{width:0,height:0}])test('Yandex cbirSites '+JSON.stringify(dims),()=>check(probe('yandex',{initialState:{cbirSites:{sites:[{originalImage:{url:original,...dims},thumb:{url:preview},url:source,title:'match'}]}}})));
 test('Yandex legacy serialized item retains candidate/source',()=>check(probe('yandex',{initialState:{serpList:{items:[{origUrl:original,image:{url:preview},detail_url:source,width:6000,height:4000,title:'match'}]}}})));
 test('Bing related-search records remain excluded',()=>A.equal(probe('bing',{relatedSearches:[{murl:original,turl:preview,purl:source,width:9000,height:9000}]},{attribute:'m'}).length,0));
 return rows;
}
const rows=exercise(fs.readFileSync(process.env.BACKGROUND_SOURCE||'background.js','utf8'),A);for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;
