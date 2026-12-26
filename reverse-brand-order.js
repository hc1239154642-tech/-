/* Brand-first reverse-image ordering and evidence-based regional recommendations. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouReverseBrand=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const BRANDS=Object.freeze([
  Object.freeze({id:"google",name:"Google",primary:"google-lens"}),
  Object.freeze({id:"bing",name:"Bing",primary:"bing-visual"}),
  Object.freeze({id:"yandex",name:"Yandex",primary:"yandex-kz"}),
  Object.freeze({id:"pinterest",name:"Pinterest",primary:"pinterest-lens"})
 ]);
 const IDS=new Set(BRANDS.map(x=>x.id));
 function brandOf(value){
  const id=typeof value==="string"?value:value?.id;
  if(typeof id!=="string")return null;
  if(id==="google-lens"||id.startsWith("google-lens-"))return "google";
  if(id==="bing-visual"||id.startsWith("bing-visual-"))return "bing";
  if(id==="yandex"||id.startsWith("yandex-"))return "yandex";
  if(id==="pinterest-lens"||id.startsWith("pinterest-lens-"))return "pinterest";
  return null;
 }
 function normalize(order){
  const out=[],seen=new Set();
  for(const id of Array.isArray(order)?order:[])if(IDS.has(id)&&!seen.has(id)){seen.add(id);out.push(id);}
  for(const b of BRANDS)if(!seen.has(b.id))out.push(b.id);
  return out;
 }
 function flatten(engines,engineOrder,brandOrder){
  const list=Array.isArray(engines)?engines:[],ids=Array.isArray(engineOrder)?engineOrder:[];
  const rank=new Map(ids.map((id,i)=>[id,i])),brands=normalize(brandOrder),out=[];
  for(const brand of brands)for(const e of list)if(brandOf(e)===brand)out.push(e.id);
  for(const e of list)if(!brandOf(e))out.push(e.id);
  return out.sort((a,b)=>{
   const ea=list.find(x=>x.id===a),eb=list.find(x=>x.id===b);
   const ba=brandOf(ea),bb=brandOf(eb);
   if(!ba&&!bb)return (rank.get(a)??1e9)-(rank.get(b)??1e9);
   if(!ba)return 1;if(!bb)return -1;
   const d=brands.indexOf(ba)-brands.indexOf(bb);
   return d||((rank.get(a)??1e9)-(rank.get(b)??1e9));
  });
 }
 function moveBrand(order,id,direction){
  const list=normalize(order),from=list.indexOf(id),to=from+direction;
  if(from<0||!Number.isInteger(direction)||Math.abs(direction)!==1||to<0||to>=list.length)return list;
  [list[from],list[to]]=[list[to],list[from]];return list;
 }
 function movePreferred(engineOrder,engines,brand,engineId){
  const list=[...(Array.isArray(engineOrder)?engineOrder:[])],valid=new Set((engines||[]).filter(e=>brandOf(e)===brand).map(e=>e.id));
  if(!IDS.has(brand)||!valid.has(engineId))return list;
  const old=list.indexOf(engineId);if(old<0)return list;
  list.splice(old,1);
  const first=list.findIndex(id=>brandOf(id)===brand);
  list.splice(first<0?list.length:first,0,engineId);
  return list;
 }
 function moveSelectedWithinBrands(order,engines,selection,side){
  const list=[...(Array.isArray(order)?order:[])],chosen=new Set(selection||[]);
  if(!["top","bottom"].includes(side))return list;
  for(const brand of [...BRANDS.map(x=>x.id),null]){
   const indexes=list.map((id,i)=>brandOf(id)===brand?i:-1).filter(i=>i>=0);
   if(!indexes.length)continue;
   const group=indexes.map(i=>list[i]),block=group.filter(id=>chosen.has(id)),rest=group.filter(id=>!chosen.has(id));
   const next=side==="top"?[...block,...rest]:[...rest,...block];
   indexes.forEach((at,i)=>{list[at]=next[i];});
  }
  return list;
 }
 function shiftSelectedWithinBrands(order,engines,selection,direction){
  const list=[...(Array.isArray(order)?order:[])],chosen=new Set(selection||[]);
  if(![-1,1].includes(direction))return list;
  for(const brand of [...BRANDS.map(x=>x.id),null]){
   const indexes=list.map((id,i)=>brandOf(id)===brand?i:-1).filter(i=>i>=0);
   if(direction===-1){
    for(let n=1;n<indexes.length;n++){
     const a=indexes[n-1],b=indexes[n];
     if(chosen.has(list[b])&&!chosen.has(list[a]))[list[a],list[b]]=[list[b],list[a]];
    }
   }else{
    for(let n=indexes.length-2;n>=0;n--){
     const a=indexes[n],b=indexes[n+1];
     if(chosen.has(list[a])&&!chosen.has(list[b]))[list[a],list[b]]=[list[b],list[a]];
    }
   }
  }
  return list;
 }
 function summarize(health,engines,minAttempts=5){
  const result={};
  for(const brand of BRANDS){
   const candidates=(engines||[]).filter(e=>brandOf(e)===brand.id&&e.regionCandidate!==true&&!e.legacyAliasOf).map(engine=>{
    const row=health?.[engine.id]||{},attempts=Number(row.attempts)||0;
    const successes=Number(row.counts?.success??row.successes)||0;
    const firstSamples=Number(row.firstSamples??row.firstResultSamples)||0;
    const totalFirst=Number(row.totalFirstResultMs)||0,totalDuration=Number(row.totalDurationMs)||0;
    const avgFirst=row.avgFirstResultMs??(firstSamples?Math.round(totalFirst/firstSamples):null);
    const avgDuration=row.avgDurationMs??(attempts?Math.round(totalDuration/attempts):null);
    const avgResults=row.avgResults??(attempts?Number((Number(row.totalResults||0)/attempts).toFixed(2)):0);
    const successRate=Number.isFinite(row.fullHitRate)?row.fullHitRate:(attempts?successes/attempts:0);
    return {engineId:engine.id,attempts,successes,successRate,
     firstSamples,avgFirstResultMs:avgFirst,avgDurationMs:avgDuration,avgResults};
   }).filter(x=>x.attempts>=minAttempts&&x.firstSamples>=minAttempts&&x.avgFirstResultMs>0&&x.successRate>=0.5);
   candidates.sort((a,b)=>a.avgFirstResultMs-b.avgFirstResultMs||b.successRate-a.successRate||
    b.avgResults-a.avgResults||(a.avgDurationMs??1e9)-(b.avgDurationMs??1e9)||a.engineId.localeCompare(b.engineId));
   result[brand.id]=candidates[0]?{...candidates[0],state:"recommended"}:{engineId:null,state:"insufficient"};
  }
  return result;
 }
 return {BRANDS,brandOf,normalize,flatten,moveBrand,movePreferred,moveSelectedWithinBrands,shiftSelectedWithinBrands,summarize};
});
