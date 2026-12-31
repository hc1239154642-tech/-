'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(g,A){
 const end=g.indexOf("async function renderSourceConsole() {"),start=g.indexOf("function bindEngineTileGestures(");
 const oldStart=g.indexOf('    button.addEventListener("click", event => {',end),oldEnd=g.indexOf('    return button;',oldStart);
 if(end<0||start<0&&(oldStart<0||oldEnd<0))throw Error("source extraction");
 const src=start>=0?g.slice(start,end):'function bindEngineTileGestures(button,engine){'+g.slice(oldStart,oldEnd)+'}';
 const rows=[],test=(name,fn)=>{try{fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const scenarios=[['single',[['click',1]],['filter']],['double',[['click',1],['click',2],['dblclick',2]],['open']],['third click does not retry',[['click',1],['click',2],['dblclick',2],['click',3]],['open']],['four clicks do not retry',[['click',1],['click',2],['dblclick',2],['click',3],['click',4],['dblclick',4]],['open']],['right',[['contextmenu',0]],['retry']],['shift right',[['contextmenu',0,true]],[]],['ctrl right',[['contextmenu',0,false,true]],['collect-current']],['shift ctrl right',[['contextmenu',0,true,true]],[]],['shift ctrl left',[['click',1,true,true]],[]],['shift left',[['click',1,true]],['continue']],['shift double',[['click',1,true],['click',2,true],['dblclick',2,true]],['continue']],['shift right design',[['contextmenu',0,true]],[],'design'],['shift right custom',[['contextmenu',0,true]],[],'custom'],['shift left legacy formal design keyword',[['click',1,true]],['continue'],'design'],['shift left pending design candidate',[['click',1,true]],[],'design','candidate'],['keyboard activation',[['click',0]],['filter']],['generation switch',[['click',1]],[],'reverse','generation'],['task switch before delayed single',[['click',1]],[],'reverse','task'],['detached tile',[['click',1]],[],'reverse','detach']];
 for(const [name,events,expected,category='reverse',change] of scenarios)test(name,()=>{
  const state={taskId:'T',taskCreatedAt:1},calls=[],timers=new Map(),handlers={};let n=0;
  const button={isConnected:true,addEventListener:(k,f)=>handlers[k]=f},engine={id:'e',category};if(change==='candidate')Object.assign(engine,{registryClass:'candidate',registryStatus:'pending-review',enabled:false,executable:false});
  const env={state,setTimeout:f=>{timers.set(++n,f);return n},clearTimeout:id=>timers.delete(id),filterEngine:()=>calls.push('filter'),openEnginePage:()=>calls.push('open'),retryEngine:()=>calls.push('retry'),isCustomReverseEngine:e=>e.category==='custom',collectExistingEngineFromGallery:(_e,all)=>calls.push(all?'continue':'collect-current')};
  new Function(...Object.keys(env),'let engineClickTimer=null;\n'+src+'\nreturn bindEngineTileGestures;')(...Object.values(env))(button,engine);
  const observed=[];for(const [k,detail,shiftKey=false,ctrlKey=false] of events){const ev={detail,shiftKey,ctrlKey,prevented:false,preventDefault(){this.prevented=true;}};handlers[k](ev);observed.push({k,prevented:ev.prevented});}
  if(name==='shift right'||name==='shift ctrl right')A.equal(observed[0].prevented,false);
  if(name==='ctrl right'||name==='right')A.equal(observed[0].prevented,true);
  if(name==='double')A.equal(JSON.stringify(calls),JSON.stringify(['open']));
  if(change==='generation')state.taskCreatedAt++;
  if(change==='task')state.taskId='U';
  if(change==='detach')button.isConnected=false;
  for(const f of timers.values())f();
  A.equal(JSON.stringify(calls),JSON.stringify(expected));
 });
 return rows;
}
exercise(fs.readFileSync(process.env.GALLERY_SOURCE||'gallery.js','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
