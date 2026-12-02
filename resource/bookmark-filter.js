(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.JingSouBookmarkFilter=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function normalize(value){return String(value||'').normalize('NFKC').trim().toLocaleLowerCase();}
 function clone(node){return {...node,...(Array.isArray(node.children)?{children:node.children.map(clone)}:{})};}
 function filterTree(nodes,query){
  if(!Array.isArray(nodes))throw Error('书签目录必须是数组');
  const q=normalize(query);
  if(!q)return nodes.map(clone);
  const terms=q.split(/\\s+/).filter(Boolean);
  const matches=node=>{
   const raw=[node.title,node.url];
   try{if(typeof node.url==='string')raw.push(new URL(node.url).hostname);}catch{}
   const haystack=normalize(raw.filter(Boolean).join(' '));
   return terms.every(term=>haystack.includes(term));
  };
  const walk=list=>{
   const out=[];
   for(const node of list){
    if(!node||typeof node!=='object'||Array.isArray(node))continue;
    if(Array.isArray(node.children)){
     if(matches(node)){out.push(clone(node));continue;}
     const children=walk(node.children);
     if(children.length)out.push({...node,children});
    }else if(matches(node))out.push(clone(node));
   }
   return out;
  };
  return walk(nodes);
 }
 return Object.freeze({filterTree,normalize});
});
