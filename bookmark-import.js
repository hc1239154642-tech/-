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
function treeFromRoot(root,{limit=10000,depthLimit=32}={}){
  const tag=n=>String(n?.tagName||'').toUpperCase();
  const nodes=n=>Array.from(n?.children||[]);
  const excluded=new Set(['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','EMBED','NOSCRIPT','SVG','MATH']);
  const output=[];let count=0;
  const add=(list,item)=>{if(++count>limit)throw Error('书签数量超过 '+limit+'，请分批导入');list.push(item);return item;};
  function walk(parent,list,depth){
    if(depth>depthLimit)throw Error('书签文件夹嵌套过深');
    let pending=null;
    for(const n of nodes(parent)){
      const t=tag(n);if(excluded.has(t))continue;
      if(t==='DT'){
        const kids=nodes(n),h=kids.find(x=>tag(x)==='H3'),a=kids.find(x=>tag(x)==='A'),d=kids.filter(x=>tag(x)==='DL');
        pending=null;
        if(h){pending=add(list,{title:String(h.textContent||'').trim().slice(0,512),children:[]});for(const dl of d)walk(dl,pending.children,depth+1);if(d.length)pending=null;}
        else if(a){walk({children:[a]},list,depth+1);for(const dl of d)walk(dl,list,depth+1);}
        else walk(n,list,depth+1);
      }else if(t==='DL'||t==='UL'||t==='OL'){
        walk(n,pending?pending.children:list,depth+1);pending=null;
      }else if(t==='A'){
        const raw=n.getAttribute('href')||'';let u;try{u=new URL(raw);}catch{continue;}
        if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192)continue;
        add(list,{title:(String(n.textContent||'').trim()||u.hostname).slice(0,512),url:u.href});pending=null;
      }else if(t==='P'&&pending){if(nodes(n).length){walk(n,pending.children,depth+1);pending=null;}}
      else if(t==='DD'){continue;}
      else if(nodes(n).length){walk(n,list,depth+1);pending=null;}
    }
  }
  walk(root,output,0);
  if(!count||!flattenTree(output).length)throw Error('HTML 中没有可导入的 HTTP(S) 书签链接');
  return output;
}
function flattenTree(tree){const out=[];function visit(items,path){for(const n of items){if(n.children)visit(n.children,[...path,n.title].filter(Boolean));else out.push({name:n.title,url:n.url,groupPath:path.join(' / ').slice(0,300),template:inferTemplate(n.url)});}}visit(tree,[]);return out;}
function readTree(html,doc=globalThis.document,Parser=globalThis.DOMParser,options={}){
 if(typeof html!=='string'||html.length>8*1024*1024)throw Error('书签 HTML 不能超过 8 MB');
 if(doc?.createElement){const inert=doc.createElement('template');inert.innerHTML=html;return treeFromRoot(inert.content,options);}
 if(typeof Parser==='function'){const parsed=new Parser().parseFromString(html,'text/html');return treeFromRoot(parsed.body||parsed,options);}
 throw Error('当前环境不支持 HTML 书签解析');
}
async function readFile(file){
 const cap=8*1024*1024;if(!file||!Number.isFinite(file.size)||file.size>cap)throw Error('书签 HTML 不能超过 8 MB');
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length>cap)throw Error('书签 HTML 不能超过 8 MB');
 let encoding='utf-8';
 if(bytes[0]===255&&bytes[1]===254)encoding='utf-16le';else if(bytes[0]===254&&bytes[1]===255)encoding='utf-16be';
 else if(!(bytes[0]===239&&bytes[1]===187&&bytes[2]===191)){const prefix=new TextDecoder('windows-1252').decode(bytes.subarray(0,4096));const hint=/<meta\b[^>]*charset\s*=\s*["']?([a-z0-9_-]+)/i.exec(prefix)?.[1]?.toLowerCase();
 if(hint&&['gbk','gb2312','gb18030','big5','shift_jis','windows-1252','iso-8859-1'].includes(hint))encoding=hint;}
 try{return new TextDecoder(encoding,{fatal:true}).decode(bytes);}catch{throw Error('书签字符编码无法识别，请另存为 UTF-8 HTML 后重试');}
}
function parse(html,Parser=globalThis.DOMParser){return flattenTree(readTree(html,globalThis.document,Parser,{limit:10000,depthLimit:32}));}
return {inferTemplate,parse,readTree,treeFromRoot,flattenTree,readFile};
});
