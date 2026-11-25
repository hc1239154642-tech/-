'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Terms=require('../keyword-map.js'),Search=require('../dual-search.js'),Selection=require('../gallery-keyword-engine-selection.js');
test('M08 design term enters M06 manual batch without losing any query',()=>{
 for(const sep of ['\n','；',';','|','｜']){
  const raw=['道路入口','景观庭院','生态水景'].join(sep);
  const enriched=Terms.appendDesignTerm(raw,'景观总平面');
  assert.deepEqual(Search.planBatch({manual:enriched}).queries,
   ['道路入口','景观庭院','生态水景'].map(x=>x+' 景观总平面'));
  assert.equal(Terms.appendDesignTerm(enriched,'景观总平面'),enriched);
 }
});
test('M06 protects image constraints instead of silently dropping them for M08 batch',()=>{
 assert.throws(()=>Search.planBatch({manual:'庭院;道路',hasImage:true,ai:'绿植'}),
  /参考图/);
 assert.deepEqual(Search.planBatch({manual:'庭院',hasImage:true,ai:'绿植',requireBoth:true}).queries,
  ['庭院 绿植']);
 assert.equal(Search.combine({manual:'庭院',ai:'绿植',hasImage:true}).nativeImageText,false);
});
test('M07 search-site multiselection preserves hidden group IDs and supports range',()=>{
 const selected=new Set(['search-in-other-group']);
 const visible=['a','b','c','d'];
 const choose=Selection.select(selected,['b','c'],'select');
 assert.deepEqual([...choose].sort(),['b','c','search-in-other-group'].sort());
 assert.deepEqual(Selection.range(visible,'b','d'),['b','c','d']);
 const inverse=Selection.select(choose,['b','c'],'invert');
 assert.deepEqual([...inverse],['search-in-other-group']);
 const cleared=Selection.select(inverse,['a','search-in-other-group'],'clear');
 assert.equal(cleared.size,0);
});
