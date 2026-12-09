'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(S,B,G,V,URL,A){
 const load=x=>{const m={exports:{}};new Function('module','URL',x)(m,URL);return m.exports;};const L=load(S),R=load(G);
 const rows=[];const t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const origin='https://www.example.com/search',img=(n,extra={})=>({url:'https://cdn.example.com/'+n+'.jpg',...extra}),E={id:'bing-visual',name:'Bing',category:'reverse'};
 for(const mode of ['final','intermediate','both'])for(const variant of ['foreign-only','mixed','legacy','own'])await t('continuation '+mode+' '+variant,async()=>{
  const good=img('good',variant==='legacy'?{}:{engineId:E.id}),bad=img('wrong',{engineId:'yandex'}),batch=variant==='foreign-only'?[bad]:variant==='mixed'?[bad,good]:[good],receipts=[];
  const api={currentUrl:async()=>origin,collect:async(_t,_e,c)=>{if(mode!=='final')await c.onIntermediate(batch);return mode==='intermediate'?(variant==='foreign-only'?[bad]:[good]):batch},pagination:async()=>[]};
  const out=await L.collect(7,E,api,{maxPages:1,onPage:async r=>receipts.push(r)});
  A.equal(out.images.length,variant==='foreign-only'?0:1);A.ok(out.images.every(x=>!x.engineId||x.engineId===E.id));A.equal(receipts.flatMap(r=>r.newImages).some(x=>x.engineId==='yandex'),false);A.equal(out.stoppedReason,variant==='foreign-only'?'RESULT_PARSE_EMPTY':'PAGE_LIMIT');
 });
 await t('late intermediate cannot publish after final producer resolution during page assertion',async()=>{
  let callback,late,reads=0;const published=[];
  const api={currentUrl:async()=>{if(++reads===2){late=callback([img('late')]);await late;}return origin;},collect:async(_t,_e,c)=>{callback=c.onIntermediate;return [img('final')]}};
  const out=await L.collect(7,E,api,{maxPages:1,onPage:async r=>published.push(...r.newImages)});
  A.equal(out.images.length,1);A.equal(published.length,1);A.equal(out.images[0].url,img('final').url);
 });

 // Stop while binding a document, hashing the final page, or rechecking the
 // document after hashing. Only already published intermediate slices survive.
 for(const boundary of ['bind','digest','post-digest'])for(const intermediate of [false,true])await t('stop during '+boundary+' intermediate='+intermediate,async()=>{
  let stopped=false,binds=0,collects=0,hashes=0;
  const mod={exports:{}},receipts=[];
  const mockRoot={crypto:{subtle:{digest:async()=>{hashes++;if(boundary==='digest')stopped=true;return new Uint8Array(32).buffer;}}}};
  new Function('module','globalThis','URL','TextEncoder',S)(mod,mockRoot,URL,TextEncoder);
  const api={currentUrl:async()=>origin,bindPage:async()=>{binds++;if(boundary==='bind'&&binds===1||boundary==='post-digest'&&hashes>0)stopped=true;return 'd1';},
   collect:async(_tab,_engine,c)=>{collects++;if(intermediate)await c.onIntermediate([img('early')]);return intermediate?[img('early',{sourcePage:'https://example.com/late'}),img('final')]:[img('final')];}};
  const out=await mod.exports.collect(7,E,api,{maxPages:1,captureReplayProof:true,isStopped:()=>stopped,onPage:async r=>receipts.push(r)});
  A.equal(out.stoppedReason,'USER_STOPPED');A.equal(collects,boundary==='bind'?0:1);
  A.equal(out.images.length,boundary==='bind'||!intermediate?0:1);
  A.equal(receipts.filter(r=>!r.intermediate).length,0);
  if(out.images.length){A.equal(out.images[0].url,img('early').url);A.ok(!out.images[0].sourcePages.includes('https://example.com/late'));A.equal(out.pages[0].partial,true);}
 });
 const cut=(a,b)=>{const i=B.indexOf(a),j=B.indexOf(b,i+1);if(i<0||j<0)throw Error('source anchor '+a);return B.slice(i,j)};
 const source=cut('async function collectLensViewportBatches(','async function getActiveTab(');
 for(const id of ['google-lens','bing-visual','yandex-tr','pinterest-lens-de','google-images','sogou-images'])await t('sampling preserves later provenance '+id,async()=>{
  let reads=0;const p1='https://publisher.example.com/a',p2='https://publisher.example.com/b',key='https://cdn.example.com/full.jpg',candidate='https://cdn.example.com/variant.jpg';
  const first=img('preview',{originalUrl:key,sourcePage:p1}),second={...first,sourcePage:p2,originalCandidateUrls:[candidate]};
  const env={JingSouSearchContinuation:L,JingSouResultReadiness:{resultRoute:()=>true},requireCollectorTab:async()=>({url:origin}),collectImagesFromTab:async()=>[++reads===1?first:second],executePageScript:async()=>[{result:{moved:false,atEnd:true}}],executeReadAfterNavigation:async(_t,fn)=>fn(),setTimeout:fn=>fn()};
  const run=new Function(...Object.keys(env),source+'\nreturn collectImagesWithStability;')(...Object.values(env));
  const intermediate=[];const out=await run(7,{id,name:id},{primeScroll:true,expectedUrl:origin,documentId:'d1',onIntermediate:async b=>intermediate.push(...b)});
  A.equal(out.length,1);A.equal(intermediate.length,1);A.ok(out[0].sourcePages?.includes(p1));A.ok(out[0].sourcePages?.includes(p2));A.ok(out[0].originalCandidateUrls?.includes(candidate));
 });
 function grid(){const children=[];return {children,insertBefore(node,ref){const old=children.indexOf(node);if(old>=0)children.splice(old,1);children.splice(ref?children.indexOf(ref):children.length,0,node)},get lastElementChild(){return children.at(-1)}}}
 for(const [name,scope1,scope2,index1,index2,reuse] of [['same task/context','T1:1','T1:1',0,0,true],['different task','T1:1','T2:1',0,0,false],['same id new generation','T1:1','T1:2',0,0,false],['large filter context','T1:normal','T1:large',0,0,false],['virtual absolute index','T1:1','T1:1',2,8,false]])await t('gallery '+name,async()=>{
  const host=grid(),selected=new Set(),image=img('same',{resultId:'same'});let current=scope1,idx=index1;
  const make=()=>({dataset:{},owner:current,index:idx,querySelector:()=>null,classList:{toggle(){}},remove(){host.children.splice(host.children.indexOf(this),1)}});
  R.render(host,[image],make,x=>x.resultId,selected,{scope:scope1,indexAt:()=>index1});const first=host.children[0];current=scope2;idx=index2;
  R.render(host,[{...image}],make,x=>x.resultId,selected,{scope:scope2,indexAt:()=>index2});A.equal(host.children[0]===first,reuse);A.equal(host.children[0].owner,scope2);A.equal(host.children[0].index,index2);
 });
 await t('all three actual gallery render entries pass context',()=>{A.equal(V.split('JingSouGridReconcile.render(').length-1,3);A.equal(V.split('\n').filter(l=>l.includes('JingSouGridReconcile.render(')&&l.includes('galleryCardRenderContext(')).length,3)});
 return rows;
}
exercise(...['search-continuation.js','background.js','gallery-grid-reconcile.js','gallery.js'].map(p=>fs.readFileSync(p,'utf8')),URL,A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});


async function exerciseProvenanceIsolation(B,S,URL){
 const m={exports:{}};new Function('module','URL',S)(m,URL);const L=m.exports;
 const cut=(a,b)=>{const i=B.indexOf(a),j=B.indexOf(b,i+1);if(i<0||j<0)throw Error('source anchor '+a);return B.slice(i,j)};
 const engine={id:'bing-visual',category:'reverse'},p1='https://publisher.example.com/a',p2='https://publisher.example.com/b',p3='https://publisher.example.com/c',foreign='https://publisher.example.com/foreign',u='https://cdn.example.com/full.jpg';
 const row={resultId:'own',engineId:engine.id,url:u,sourcePage:p1,sourcePages:[p1],originalCandidateUrls:[u],originalVerified:true,originalWidth:3000};
 const updates=[{...row,sourcePage:p2,sourcePages:[p2],originalCandidateUrls:['https://cdn.example.com/b.jpg']},{...row,sourcePage:p3,sourcePages:[p3],originalCandidateUrls:['https://cdn.example.com/c.jpg']}],bad={...row,engineId:'other',sourcePage:foreign,sourcePages:[foreign],originalCandidateUrls:['https://cdn.example.com/foreign.jpg']};
 const apply=new Function('JingSouSearchContinuation','imageSourcePages',cut('function applyContinuationProvenance(','// Persistent, privacy-minimized download state.')+';return applyContinuationProvenance')(L,x=>x.sourcePages);
 const out=[],test=async(name,fn)=>{try{out.push({name,pass:!!(await fn())})}catch(e){out.push({name,pass:false,error:String(e.message||e)})}};
 for(const [name,values,want] of [['multiple own updates',updates,[p1,p2,p3]],['mixed updates',[...updates,bad],[p1,p2,p3]],['foreign only',[bad],[p1]],['legacy update',[{...updates[0],engineId:undefined}],[p1,p2]]])await test(name,()=>{const map=new Map([['own',row],['other',{...row,engineId:'other',resultId:'other'}]]);apply(map,values,engine.id);const v=map.get('own');return JSON.stringify(v.sourcePages)===JSON.stringify(want)&&v.originalVerified===true&&v.originalWidth===3000&&v.resultId==='own'&&map.get('other').sourcePages.length===1&&!v.originalCandidateUrls.includes('https://cdn.example.com/foreign.jpg');});
 await test('merge rejects foreign cards',()=>{const r=L.mergePageResults([],[bad,updates[0]],2,engine.id);return r.added===1&&r.items[0].sourcePages.includes(p2)&&!r.items[0].sourcePages.includes(foreign)});
 await test('merge rejects non-array batches',()=>L.mergePageResults([row],{},2,engine.id).added===0);
 for(const id of ['bing-visual','google-lens','google-images'])await test('sampling rejects foreign first row '+id,async()=>{
  let reads=0;const e={id,name:id},first={...bad},good={...updates[0],engineId:id};
  const env={JingSouSearchContinuation:L,JingSouResultReadiness:{resultRoute:()=>true},requireCollectorTab:async()=>({url:'https://www.example.com/search'}),collectImagesFromTab:async()=>[++reads===1?first:good],executePageScript:async()=>[{result:{moved:false,atEnd:true}}],executeReadAfterNavigation:async(_t,fn)=>fn(),setTimeout:fn=>fn()};
  const run=new Function(...Object.keys(env),cut('async function collectLensViewportBatches(','async function getActiveTab(')+';return collectImagesWithStability')(...Object.values(env));
  const published=[];const rows=await run(7,e,{primeScroll:true,expectedUrl:'https://www.example.com/search',documentId:'d1',onIntermediate:async b=>published.push(...b)});
  return rows.length===1&&rows[0].engineId===id&&rows[0].sourcePage===p2&&!published.some(x=>x.engineId==='other');
 });
 return out;
}
exerciseProvenanceIsolation(fs.readFileSync('background.js','utf8'),fs.readFileSync('search-continuation.js','utf8'),URL).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1});
