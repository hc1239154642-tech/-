'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const file='docs/EF-G-104-engine-rule-matrix.csv'; // legacy path, current contents are the 105-engine formal matrix
function parseCSV(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'&&text[i+1]==='"'){field+='"';i++;}
      else if(c==='"')quoted=false;
      else field+=c;
    }else if(c==='"')quoted=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
    else if(c!=='\r')field+=c;
  }
  if(field.length||row.length){row.push(field);rows.push(row);}
  return rows;
}
const data=parseCSV(fs.readFileSync(file,'utf8'));
const header=data.shift();
const required=['id','name','category','liveVerified','entry','keyword','visual-entry','popup','semantics','upload','method','structure','limits','result-route','result','pagination','negative','errors','recovery','evidence'];
assert.deepEqual(header,required,'105 引擎矩阵字段结构发生变化，需同步审查测试');
const rows=data.map((values,index)=>{
  assert.equal(values.length,header.length,'CSV 第 '+(index+2)+' 行列数不匹配');
  return Object.fromEntries(header.map((key,i)=>[key,values[i]]));
});
assert.equal(rows.length,105,'正式引擎矩阵必须恰好 105 行');
assert.equal(new Set(rows.map(x=>x.id)).size,105,'引擎 ID 重复');
assert.ok(rows.every(x=>x.id&&x.name),'引擎身份字段不得为空');
assert.deepEqual(rows.reduce((o,x)=>(o[x.category]=(o[x.category]||0)+1,o),{}),{reverse:45,keyword:54,design:6});
const metadataOnly=new Set(['unknown','engine-id','adapter-family','shared-policy']);
const dimensions=header.slice(4);
const liveRequired={
  reverse:['visual-entry','popup','semantics','upload','method','structure','limits','result-route','result','pagination','negative','errors','recovery','evidence'],
  keyword:['keyword','popup','semantics','structure','result-route','result','pagination','negative','errors','recovery','evidence'],
  design:['visual-entry','popup','semantics','upload','method','structure','limits','result-route','result','pagination','negative','errors','recovery','evidence']
};
for(const row of rows){
  assert.ok(['true','false'].includes(row.liveVerified),'liveVerified 必须是显式布尔文本：'+row.id);
  for(const key of dimensions)assert.ok(row[key]&&row[key].trim(),'缺少 '+key+'：'+row.id);
  if(row.liveVerified==='true'){
    const required=liveRequired[row.category]||[];
    const unresolved=required.filter(key=>metadataOnly.has(row[key]));
    assert.deepEqual(unresolved,[],'不能用未知项/共享策略/适配器家族/引擎身份标记冒充适用能力的实站验收：'+row.id);
  }
}
const unknown=Object.fromEntries(dimensions.map(key=>[key,rows.filter(x=>x[key]==='unknown').length]));
console.log('PASS current 105-engine matrix integrity: 105 unique IDs; categories reverse=45 keyword=54 design=6');
console.log('LIVE VERIFIED',rows.filter(x=>x.liveVerified==='true').length,'/',rows.length);
console.log('UNKNOWN BY DIMENSION',JSON.stringify(unknown));
