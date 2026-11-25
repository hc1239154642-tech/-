const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs");
const model=require("../reverse-engine-order.js");
const ids=["a","b","c","d","e"];
const engines=ids.map(id=>({id,category:"reverse"}));
const perms=xs=>xs.length?xs.flatMap((x,i)=>perms(xs.filter((_,j)=>i!==j)).map(p=>[x,...p])):[[]];
test("nonadjacent selection preserves relative order for top, bottom, before, after and one-step moves",()=>{
 assert.deepEqual(model.moveSelected([],engines,["d","b"],null,"top"),["b","d","a","c","e"]);
 assert.deepEqual(model.moveSelected([],engines,["d","b"],null,"bottom"),["a","c","e","b","d"]);
 assert.deepEqual(model.moveSelected([],engines,["b","d"],"e","after"),["a","c","e","b","d"]);
 assert.deepEqual(model.moveSelected([],engines,["b","d"],"b","before"),ids);
 assert.deepEqual(model.shiftSelected([],engines,["b","d"],-1),["b","a","d","c","e"]);
 assert.deepEqual(model.shiftSelected([],engines,["b","d"],1),["a","c","b","e","d"]);
 assert.deepEqual(model.selectedRange([],engines,"d","b"),["b","c","d"]);
});
test("exhaustively verify 53,760 operations for every five-item permutation and selection subset",()=>{
 let count=0;
 for(const order of perms(ids))for(let mask=0;mask<32;mask++){
  const sel=ids.filter((_,i)=>mask&(1<<i)),chosen=new Set(sel);
  const outputs=[model.shiftSelected(order,engines,sel,-1),model.shiftSelected(order,engines,sel,1),model.moveSelected(order,engines,sel,null,"top"),model.moveSelected(order,engines,sel,null,"bottom")];
  for(const target of ids)for(const side of ["before","after"])outputs.push(model.moveSelected(order,engines,sel,target,side));
  for(const next of outputs){
   assert.deepEqual([...next].sort(),ids);
   assert.deepEqual(next.filter(x=>chosen.has(x)),order.filter(x=>chosen.has(x)));
   assert.deepEqual(next.filter(x=>!chosen.has(x)),order.filter(x=>!chosen.has(x)));
   count++;
  }
 }
 assert.equal(count,53760);
});
test("both settings pages expose same selection and placement actions",()=>{
 for(const file of ["group-management.html","options.html"]){
  const h=fs.readFileSync(file,"utf8");
  for(const a of ["all","invert","clear","top","bottom","up","down"])assert.match(h,new RegExp('data-sort-action="'+a+'"'));
  assert.match(h,/id="reverseSortCount"/);
 }
 const src=fs.readFileSync("options.js","utf8");
 assert.match(src,/JingSouReverseOrder\.selectedRange/);
 assert.match(src,/JingSouReverseOrder\.moveSelected/);
 assert.match(src,/same\(drag\.order,reverseSortIds\(\)\)/);
 assert.match(src,/reverseSortBusy=false;updateReverseSortSelection\(\)/);
 assert.match(src,/chrome\.storage\.local\.set\(\{reverseEngineOrder:normalized\}\)/);
 assert.match(src,/checkbox\.disabled=reverseSortBusy/);
 assert.match(src,/row\.draggable=!reverseSortBusy/);
});
