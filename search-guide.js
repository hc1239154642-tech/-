/* Adapted from hc1239154642-tech/google-search-guide (index.html).
 * Search preparation only: no web requests, no third-party site assumptions.
 * Google operators are explicitly limited to Google query mode.
 */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouSearchGuide=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const ALLOWED_TYPES=new Set(["pdf","pptx","docx","xlsx","txt","html","svg","dwg","dxf","jpg","png","webp"]);
function tokens(value){
 return String(value||"").trim().split(/[\s,，；;]+/).filter(Boolean).slice(0,20);
}
function domain(value){
 const raw=String(value||"").trim().toLowerCase();
 if(!raw)return "";
 if(raw.length>180||! /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\.[a-z]{2,})?$/.test(raw)||raw.includes(".."))
  throw Error("网站范围只能填写域名，如 gov.cn 或 github.com");
 return raw;
}
function date(value){
 const v=String(value||"");
 if(!v)return "";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("日期必须为 YYYY-MM-DD");
 const d=new Date(v+"T00:00:00Z");
 if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==v)throw Error("日期不是有效日历日期");
 return v;
}
function quote(value){
 const raw=String(value||"").trim().replace(/["“”]+/g,"").replace(/\s+/g," ");
 return raw?'"'+raw+'"':"";
}
function compile(input={}){
 const base=String(input.keywords||"").replace(/\s+/g," ").trim();
 if(!base)throw Error("请输入需要优化的关键词");
 if(base.length>350)throw Error("关键词不能超过 350 字");
 const mode=input.mode==="google"?"google":"basic";
 const exact=Boolean(input.exact);
 const text=exact?quote(base):base;
 if(mode==="basic"){
   if(input.site||input.filetype||input.after||input.before||input.title||input.intext||input.inurl||input.alternatives)
     throw Error("site/filetype/日期/标题/正文/OR 只在 Google 高级模式提供");
   const exclusions=tokens(input.exclude).map(t=>"-"+t.replace(/^-+/,"").replace(/["]/g,"")).filter(x=>x!=="-");
   return {query:[text,...exclusions].join(" "),mode,googleOnly:false,features:exclusions.length?["exclude"]:[]};
 }
 const site=domain(input.site);
 const filetype=String(input.filetype||"").toLowerCase().trim();
 if(filetype&&!ALLOWED_TYPES.has(filetype))throw Error("不支持此文件格式筛选");
 const after=date(input.after),before=date(input.before);
 if(after&&before&&after>=before)throw Error("起始日期必须早于结束日期");
 const options=[];
 if(input.alternatives){
   const alts=String(input.alternatives).split(/\r?\n|[；;|]/).map(x=>x.trim()).filter(Boolean).slice(0,5);
   if(alts.length)options.push("("+[text,...alts.map(quote)].join(" OR ")+")");
 }
 const query=[options[0]||text,
   site?"site:"+site:"",
   filetype?"filetype:"+filetype:"",
   after?"after:"+after:"",
   before?"before:"+before:"",
   input.title?"intitle:"+quote(input.title):"",
   input.inurl?"inurl:"+String(input.inurl).trim().replace(/\s+/g,""):"",
   input.intext?"intext:"+quote(input.intext):"",
   ...tokens(input.exclude).map(x=>"-"+x.replace(/^-+/,"").replace(/["]/g,"")).filter(x=>x!=="-")
 ].filter(Boolean).join(" ");
 if(query.length>1000)throw Error("优化后搜索语句过长（超过 1000 字）");
 return {query,mode,googleOnly:true,features:["exact","site","filetype","date","title","inurl","intext","OR","exclude"].filter(k=>
  k==="exact"?exact:k==="date"?Boolean(after||before):k==="exclude"?Boolean(input.exclude):k==="OR"?Boolean(input.alternatives):Boolean(input[k])
 )};
}
function isGoogleSearchEngine(engine){
 if(!engine||engine.category!=="keyword")return false;
 if(!/^google(?:-|$)/.test(String(engine.id||"")))return false;
 try{return /(^|\.)google\.[a-z.]+$/.test(new URL(String(engine.template||"").replace("{query}","test")).hostname);}catch{return false;}
}
return {compile,isGoogleSearchEngine,domain,date};
});
