'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const code=["let selectionAnchorId=null;",cut("function selectImageByClick(","function reportFirstVisibleImageReady("),cut("function selectVisible()","function syncGalleryLoading()"),cut("function bindBoxSelection()","function exportDownloadLinks("),"return {selectImageByClick,selectVisible,invertVisible,bindBoxSelection};"].join("\n");
 for(const action of ["click","shift","all","invert","box"])for(const mode of ["stable","stale","duplicate","generation"]){
  const name=action+" "+mode;
  try{
   const initial=[{resultId:"a"},{resultId:"b"}],state={taskId:"T",taskCreatedAt:1,images:initial,visible:initial,selected:new Set(),selectionViewImages:initial,selectionViewIds:new Set(["a","b"])};
   const cards=initial.map((x,i)=>{const check={dataset:{url:x.resultId},checked:false},classes=new Set();return {classList:{remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},querySelector:()=>check,getBoundingClientRect:()=>({top:0,left:i*10,right:i*10+8,bottom:8})};});
   const handlers={},grid={querySelectorAll:q=>q.includes("box-hit")?cards.filter(x=>x.classList.contains("box-hit")):cards},main={contains:()=>true,addEventListener:(k,f)=>handlers["m:"+k]=f},selection={style:{}};
   const doc={querySelector:()=>main,querySelectorAll:()=>cards,body:{style:{userSelect:""}},addEventListener:(k,f)=>handlers[k]=f};
   const nodes={"#grid":grid,"#selectionBox":selection,"#selectionHint":{}},$=id=>nodes[id]??(nodes[id]={});
   const logic={visualOrder:rs=>rs.map(r=>r.id),apply:(sel,ids,anchor,id,shift)=>({selected:new Set(shift?ids:[id]),anchorId:id,range:shift,count:ids.length}),intersects:()=>true};
   const env={state,document:doc,$,JingSouGallerySelection:logic,resultSelectionId:x=>x.resultId,updateSelectionBar:()=>{},render:()=>{},window:{addEventListener(){}}};
   const api=new Function(...Object.keys(env),code)(...Object.values(env));
   const ev={pointerId:1,button:0,pointerType:"mouse",clientX:0,clientY:0,target:{closest:()=>null},preventDefault(){},shiftKey:action==="shift"};
   if(action==="box"){api.bindBoxSelection();handlers["m:pointerdown"](ev);handlers.pointermove({...ev,clientX:20,clientY:20});}
   if(mode==="stale")state.images=[{resultId:"a"},{resultId:"b"}];
   if(mode==="generation"){state.taskCreatedAt=2;state.images=[...initial];}
   if(mode==="duplicate"){initial.push({resultId:"b"});state.selectionViewIds.delete("b");}
   if(action==="click"||action==="shift")api.selectImageByClick(initial[action==="click"?1:0],ev,"T",1);
   if(action==="all")api.selectVisible();
   if(action==="invert")api.invertVisible();
   if(action==="box")handlers.pointerup(ev);
   const expected=mode==="stale"||mode==="generation"?[]:mode==="duplicate"?(action==="click"?[]:["a"]):action==="click"?["b"]:["a","b"];
   eq([...state.selected].sort(),expected);
   if(action==="box"){eq(selection.style.display,"none");eq(doc.body.style.userSelect,"");}
   rows.push({name,pass:true});
  }catch(e){rows.push({name,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
