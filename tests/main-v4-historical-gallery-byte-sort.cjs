'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),Q=require('../gallery-quality.js');
const original='https://example.org/original.jpg',preview='https://example.org/thumb.jpg';
const raw={id:'verified',url:preview,originalCandidateUrl:original,width:100,height:100,bytes:100};
const checked={url:original,width:6000,height:4000,status:'verified-large',byteEvidence:{byteLength:8000000,finalUrl:original,mimeType:'image/jpeg',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)}};
const verified={...raw,...Q.verificationPatch(raw,checked)};
A.equal(Q.verifiedOriginalMatches(verified),true);A.equal(Q.effectiveBytes(verified),8000000);
A.equal(Q.effectiveBytes({...verified,originalBytes:200}),8000000,'measured current original outranks old hints');
A.equal(Q.effectiveBytes({...verified,assetId:'asset:sha256:'+'b'.repeat(64)}),100,'wrong digest cannot carry measured byte count');
A.equal(Q.effectiveBytes({...verified,originalCandidateUrl:'https://example.org/changed.jpg',originalCandidateUrls:[]}),100,'changed candidate cannot carry old measured byte count');
A.equal(Q.effectiveBytes({originalBytes:Infinity,bytes:100}),100);A.equal(Q.effectiveBytes({bytes:true}),0);A.equal(Q.effectiveBytes({bytes:'123'}),123);A.equal(Q.effectiveBytes({bytes:-1}),0);
const gallery=fs.readFileSync('gallery.js','utf8'),start=gallery.indexOf('  if (sort !== "default" && sort !== "evidence") {'),end=gallery.indexOf('  if(!state.selectedOnly&&state.pixelView)',start);A.ok(start>=0&&end>start);
const sortBlock=new Function('state','sort','JingSouGalleryQuality',gallery.slice(start,end));
const images=[{id:'large',width:4000,height:3000,bytes:2000000},{id:'small',width:800,height:600,bytes:4000000},verified,{id:'unknown',width:0,height:0},{id:'equal',width:3000,height:4000,bytes:500000}];
for(const [sort,expected] of [['resolution-desc',['verified','large','equal','small','unknown']],['resolution-asc',['small','large','equal','verified','unknown']],['bytes-desc',['verified','small','large','equal','unknown']],['bytes-asc',['equal','large','small','verified','unknown']]]){const state={visible:images.slice()};sortBlock(state,sort,Q);A.deepEqual(state.visible.map(x=>x.id),expected);console.log('PASS',sort);}
const a=gallery.indexOf('const bytes = JingSouGalleryQuality.effectiveBytes(image);'),b=gallery.indexOf('    // "高清大图"',a);A.ok(a>=0&&b>a);const filter=new Function('image','minBytes','maxBytes','JingSouGalleryQuality',gallery.slice(a,b)+'return true;');A.equal(filter(verified,7000000,9000000,Q),true);A.equal(filter(verified,0,1000,Q),false);A.equal(filter(raw,0,1000,Q),true);A.equal(filter({bytes:true},1,Infinity,Q),false);
A.match(gallery,/const knownBytes = JingSouGalleryQuality\.effectiveBytes\(image\)/);A.match(gallery,/\$\("#resultSort"\)\.addEventListener\("change", render\)/);A.match(gallery,/JingSouGridReconcile\.render\(grid,budget\.items/);A.match(gallery,/#grid.*classList\.toggle\("sorted-order",sort!=="default"\)/);A.match(fs.readFileSync('gallery.css','utf8'),/#grid\.sorted-order\{display:grid;columns:auto/);console.log('PASS shared filter/sort/label, numeric order, proof identity and render wiring');
