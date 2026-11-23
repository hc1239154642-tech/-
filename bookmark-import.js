/* JingSou local bookmark HTML importer. No remote requests, no script execution. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouBookmarks=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const QUERY_KEYS=["q","query","keyword","keywords","wd","word","search","term","search_query","searchterm"];
function inferTemplate(raw){
  let u;try{u=new URL(String(raw||"").trim());}catch{return "";}
  if(u.protocol!=="https:"||u.username||u.password)return "";
  if(u.href.includes("{query}")||/%7Bquery%7D/i.test(u.href))return u.href.replace(/%7Bquery%7D/gi,"{query}");
  for(const key of QUERY_KEYS){
    const actual=[...u.searchParams.keys()].find(k=>k.toLowerCase()===key);
    if(!actual)continue;
    u.searchParams.set(actual,"__JINGSOU_QUERY__");
    return u.href.replace("__JINGSOU_QUERY__","{query}");
  }
  return "";
}
function parse(html,Parser=globalThis.DOMParser){
  if(typeof html!=="string"||html.length>2*1024*1024)throw Error("书签 HTML 不能超过 2 MB");
  if(typeof Parser!=="function")throw Error("当前环境不支持 HTML 书签解析");
  const doc=new Parser().parseFromString(html,"text/html");
  const root=doc.querySelector("dl");
  if(!root)throw Error("找不到浏览器书签文件夹结构（DL）");
  const entries=[];
  function walk(dl,path,depth){
    if(depth>20)throw Error("书签文件夹嵌套过深");
    let pending=null;
    for(const node of dl.children){
      const tag=node.tagName.toLowerCase();
      if(tag==="dt"){
        const heading=[...node.children].find(child=>child.tagName==="H3");
        const anchor=[...node.children].find(child=>child.tagName==="A");
        if(heading){pending=heading.textContent.trim().slice(0,100);const nested=[...node.children].find(child=>child.tagName==="DL");if(nested){walk(nested,[...path,pending],depth+1);pending=null;}continue;}
        if(anchor){
          const href=anchor.getAttribute("href")||"";
          if(entries.length>=1000)throw Error("书签数量超过 1000，请分批导入");
          let u;try{u=new URL(href);}catch{continue;}
          if(u.protocol!=="https:"||u.username||u.password)continue;
          entries.push({name:(anchor.textContent||u.hostname).trim().slice(0,100),url:u.href,groupPath:path.join(" / "),template:inferTemplate(u.href)});
        }
        pending=null;
      }else if(tag==="dl"){
        walk(node,pending?[...path,pending]:path,depth+1);
        pending=null;
      }else if(tag==="p"){
        // Netscape bookmark exports often wrap DT / DL with optional <p>.
        for(const inner of node.children)if(inner.tagName==="DL")walk(inner,pending?[...path,pending]:path,depth+1);
      }
    }
  }
  walk(root,[],0);
  return entries;
}
return {inferTemplate,parse};
});
