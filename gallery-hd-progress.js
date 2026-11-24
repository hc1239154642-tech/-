/* JingSou v1.20 RC2: a real, accessible original-image verification progress bar.
 * Display-only. Never claim a candidate URL has been verified until loaded pixels are read.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouHDProgress=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const phases=["running","done","cancelled","error","empty"];
 function safeInteger(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.floor(n):0;}
 function normalize(data={}){
  const total=safeInteger(data.total);
  const completed=Math.min(total,safeInteger(data.completed));
  const phase=phases.includes(data.phase)?data.phase:"running";
  const percent=total?Math.round(completed*100/total):0;
  return {phase,total,completed,percent,
   large:safeInteger(data.large),below:safeInteger(data.below),
   noOriginal:safeInteger(data.noOriginal),failed:safeInteger(data.failed),
   attempted:safeInteger(data.attempted),recovered:safeInteger(data.recovered),
   label:phase==="done"?"核验完成":phase==="cancelled"?"核验已中止":
     phase==="error"?"核验异常":phase==="empty"?"无可核验图片":"正在核验",
   message:typeof data.message==="string"?data.message.slice(0,180):""
  };
 }
 function update(container,data){
  if(!container)return normalize(data);
  const result=normalize(data);
  container.hidden=false;
  container.dataset.phase=result.phase;
  const bar=container.querySelector("#highResolutionProgressBar");
  const title=container.querySelector("#highResolutionProgressTitle");
  const count=container.querySelector("#highResolutionProgressCount");
  const numbers=container.querySelector("#highResolutionProgressDetails");
  if(!bar||!title||!count||!numbers)throw new Error("HD_PROGRESS_ELEMENTS_MISSING");
  bar.max=Math.max(1,result.total);
  bar.value=result.percent;
  bar.setAttribute("aria-valuetext",result.label+" "+result.completed+"/"+result.total+" · "+result.percent+"%");
  title.textContent=result.label;
  count.textContent=result.completed+"/"+result.total+" · "+result.percent+"%";
  numbers.textContent="≥4MP "+result.large+" · 未达4MP "+result.below+
    " · 无独立原图 "+result.noOriginal+" · 无法核验 "+result.failed+
    " · 候选尝试 "+result.attempted+
    (result.recovered?" · 回退成功 "+result.recovered:"")+
    (result.message?" · "+result.message:"");
  return result;
 }
 return {normalize,update};
});
