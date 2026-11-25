const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs");
const model=require("../reverse-engine-order.js");
test("five display modes and safe migration default",()=>{
 for(const mode of ["single","double","triple","quad","auto"])assert.equal(model.normalizeLayout(mode),mode);
 for(const bad of [undefined,null,"invalid",3,{},[]])assert.equal(model.normalizeLayout(bad),"double");
});
test("drag insertion follows actual columns, including responsive fallback and negative scroll coordinates",()=>{
 let count=0;
 for(const columns of [1,2,3,4,5,6])for(const left of [0,200,-100])for(const top of [0,100,-20])for(const width of [225,275,500])for(const height of [40,60]){
  const box={left,top,width,height};
  for(const [x,y] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75],[.5,.5]]){
   assert.equal(model.dropSide(box,left+width*x,top+height*y,columns),((columns>1?x:y)>=.5?"after":"before"));
   count++;
  }
 }
 assert.equal(count,1620);
});
test("both settings pages use same layout controls; presentation never persists order",()=>{
 for(const file of ["group-management.html","options.html"]){
  const html=fs.readFileSync(file,"utf8");
  assert.match(html,/id="reverseOrderLayout"/);
  for(const mode of ["single","double","triple","quad","auto"])assert.match(html,new RegExp('value="'+mode+'"'));
  assert.match(html,/id="reverseOrderExpand"/);
 }
 const js=fs.readFileSync("options.js","utf8"),css=fs.readFileSync("group-management.css","utf8");
 const start=js.indexOf("function bindReverseOrderLayout()"),end=js.indexOf("function renderReverseOrder()",start);
 assert.ok(start>=0&&end>start);
 const binding=js.slice(start,end);
 assert.match(binding,/chrome\.storage\.local\.set\(\{reverseOrderLayout:next\}\)/);
 assert.doesNotMatch(binding,/saveReverseOrder|reverseEngineOrder:|enabled:/);
 assert.match(js,/changes\.reverseOrderLayout/);
 assert.match(js,/reverseSortDropSide\(host,row,event\)/);
 assert.match(js,/host\.ondragover=event/);
 assert.match(css,/grid-auto-flow:row/);
 for(const mode of ["single","double","triple","quad","auto"])assert.ok(css.includes('[data-layout="'+mode+'"]'));
 assert.match(css,/drop-horizontal\.drop-before/);
 assert.match(css,/drop-horizontal\.drop-after/);
});
