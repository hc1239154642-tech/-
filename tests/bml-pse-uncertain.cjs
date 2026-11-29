'use strict';const A=require('node:assert/strict'),B=require('../bookmark-import');
// Minimal DOM-shaped fixture: tests parser policy, not XML syntax.
const node=(localName,attrs={},children=[])=>({localName,children,getAttribute:k=>Object.hasOwn(attrs,k)?attrs[k]:null,getElementsByTagName:k=>children.flatMap(x=>[...(x.localName===k?[x]:[]),...x.getElementsByTagName(k)])});
const label=(name,mode)=>node('Label',{name,...(mode?{mode}:{})});const ann=(about,names)=>node('Annotation',{about},names.map(x=>label(x)));const annotations=nodes=>node('Annotations',{},nodes),context=labels=>node('CustomSearchEngine',{},[node('BackgroundLabels',{},labels)]);
function parse(a,c){const docs={a:annotations(a),c:context(c||[])};class Parser{parseFromString(t){const root=docs[t];return {documentElement:root,getElementsByTagName:k=>root.getElementsByTagName(k)}}}return B.googlePseEntries([{text:'a'},...(c?[{text:'c'}]:[])],Parser)}
const include=ann('www.example.com/design/*',['_include_']);let n=0,fail=0;function t(name,fn){try{fn();console.log('PASS',++n,name)}catch(e){fail++;console.error('FAIL',name,e.message)}}
t('unknown annotation label blocks lossy fallback for all filters',()=>{const r=parse([include,ann('www.example.com/design/private/*',['unknown'])]);A.equal(r.entries.length,1);A.equal(r.entries[0].scopeBlocked,true);A.equal(r.unresolved,1);});
t('known FILTER mixed with unknown label is still blocked',()=>{const r=parse([ann('www.example.com/*',['_include_','unknown'])]);A.equal(r.entries[0].scopeBlocked,true);A.equal(r.unresolved,1);});
t('unknown context mode cannot silently vanish',()=>{const r=parse([include,ann('www.example.com/private/*',['restricted'])],[label('_include_','FILTER'),label('restricted','FUTURE_MODE')]);A.equal(r.entries[0].scopeBlocked,true);A.equal(r.unresolved,1);});
t('known boost only retains approximate scope option',()=>{const r=parse([include,ann('www.example.com/*',['boost'])],[label('_include_','FILTER'),label('boost','BOOST')]);A.equal(r.boosted,1);A.equal(r.unresolved,0);A.ok(!r.entries[0].scopeBlocked);});
t('exclusion still blocks all filters',()=>{const r=parse([include,ann('www.example.com/private/*',['_exclude_'])]);A.equal(r.excluded,1);A.equal(r.entries[0].scopeBlocked,true);});
t('unlabelled annotation cannot be interpreted as safe',()=>{const r=parse([include,ann('www.example.com/private/*',[])]);A.equal(r.unresolved,1);A.equal(r.entries[0].scopeBlocked,true);});
t('conflicting unknown and known context definitions fail closed',()=>{A.throws(()=>parse([include],[label('_include_','FILTER'),label('_include_','UNSUPPORTED')]));});
t('empty label mixed with FILTER remains blocked',()=>{const r=parse([ann('www.example.com/*',['_include_',''])]);A.equal(r.unresolved,1);A.equal(r.entries[0].scopeBlocked,true);});
console.log('TOTAL',n,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
