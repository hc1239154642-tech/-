/* RC4.4 / RC6: privacy-scoped A/B measurements. No live network access and
 * no implied ImgScope source access. A matched environment and repeated trials
 * are mandatory before reporting comparative statistics. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouABMetrics=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const PROVIDERS=new Set(["jingsou","imgscope"]);
const ID=/^[a-z0-9_:-]{1,64}$/i;
const int=n=>Number.isSafeInteger(n)&&n>=0?n:null;
function observation(raw){
 if(!raw||typeof raw!=="object"||!PROVIDERS.has(raw.provider))return null;
 for(const key of ["caseId","engineId","environment","trial"]){
   if(typeof raw[key]!=="string"||!ID.test(raw[key]))return null;
 }
 const time=int(raw.firstVisibleMs),images=int(raw.actualImages),
  inspected=int(raw.inspectedOriginals),large=int(raw.verified4mp),
  downloads=int(raw.downloadCompleted),disk=int(raw.diskVerified);
 if([images,inspected,large,downloads,disk].some(x=>x===null))return null;
 if(large>inspected||disk>downloads)return null;
 if(time!==null&&time>900000)return null;
 return {provider:raw.provider,caseId:raw.caseId,engineId:raw.engineId,
   environment:raw.environment,trial:raw.trial,firstVisibleMs:time,
   actualImages:images,inspectedOriginals:inspected,verified4mp:large,
   downloadCompleted:downloads,diskVerified:disk};
}
function median(data){
 const sorted=data.filter(n=>Number.isFinite(n)).sort((a,b)=>a-b);
 if(!sorted.length)return null;
 const n=sorted.length;return n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
}
function compare(records,{minPairs=5}={}){
 const keys=new Map(),invalidCount={value:0};
 for(const raw of Array.isArray(records)?records:[]){
   const row=observation(raw);
   if(!row){invalidCount.value++;continue;}
   const key=[row.caseId,row.engineId,row.environment,row.trial].join("|");
   const pair=keys.get(key)||{caseId:row.caseId,engineId:row.engineId,
     environment:row.environment,trial:row.trial};
   if(pair[row.provider]){invalidCount.value++;continue;}
   pair[row.provider]=row;keys.set(key,pair);
 }
 const grouped=new Map();
 for(const pair of keys.values()){
   if(!pair.jingsou||!pair.imgscope)continue;
   const key=pair.engineId+"|"+pair.environment;
   if(!grouped.has(key))grouped.set(key,[]);
   grouped.get(key).push(pair);
 }
 const groups=[...grouped].map(([key,pairs])=>{
   const [engineId,environment]=key.split("|");
   const minimum=Math.max(5,Math.min(50,Math.floor(minPairs)||5));
   if(pairs.length<minimum)return {engineId,environment,pairs:pairs.length,
     status:"insufficient-paired-observations",minimum};
   function summarize(provider){
     const rows=pairs.map(pair=>pair[provider]);
     const times=rows.map(x=>x.firstVisibleMs).filter(x=>x!==null);
     const found=rows.filter(x=>x.actualImages>0).length;
     const originals=rows.reduce((n,x)=>n+x.inspectedOriginals,0);
     const verified=rows.reduce((n,x)=>n+x.verified4mp,0);
     const completed=rows.reduce((n,x)=>n+x.downloadCompleted,0);
     const disk=rows.reduce((n,x)=>n+x.diskVerified,0);
     return {firstVisibleMedianMs:times.length>=minimum?median(times):null,
       firstVisibleSamples:times.length,matchedCases:rows.length,
       imageHitCases:found,hitRate:Number((found/rows.length).toFixed(4)),
       inspectedOriginals:originals,verified4mp:verified,
       original4mpRate:originals?Number((verified/originals).toFixed(4)):null,
       downloadCompleted:completed,diskVerified:disk,
       diskVerificationRate:completed?Number((disk/completed).toFixed(4)):null};
   }
   const a=summarize("jingsou"),b=summarize("imgscope");
   return {engineId,environment,pairs:pairs.length,status:"paired-observations-only",
     jingSou:a,imgScope:b,
     firstVisibleDeltaMs:a.firstVisibleMedianMs!==null&&b.firstVisibleMedianMs!==null
       ?a.firstVisibleMedianMs-b.firstVisibleMedianMs:null};
 });
 return {schema:"jingsou-ab-v1",sourceEvidence:"user-supplied-manual-observations",
   sourceCodeComparison:false,liveWebsiteVerified:false,
   invalidOrDuplicate:invalidCount.value,matchedGroups:groups.length,groups};
}
return {observation,median,compare};
});
