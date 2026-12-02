'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../resource/bookmark-filter.js');
const tree=[
 {id:'folder-a',title:'Design Sources',children:[
  {id:'pinterest',title:'Pinterest',url:'https://www.pinterest.com/'},
  {id:'unsplash',title:'Unsplash',url:'https://unsplash.com/'}
 ]},
 {id:'folder-b',title:'Reference',children:[
  {id:'google',title:'Google Images',url:'https://images.google.com/'}
 ]}
];
test('blank filter preserves full bookmark hierarchy without mutating source',()=>{
 const out=F.filterTree(tree,'');
 assert.equal(out.length,2);assert.equal(out[0].children.length,2);
 assert.notEqual(out,tree);assert.notEqual(out[0],tree[0]);
});
test('filter matches website title and URL hostname case-insensitively',()=>{
 assert.deepEqual(F.filterTree(tree,'PINTEREST').map(x=>x.id),['folder-a']);
 assert.equal(F.filterTree(tree,'unsplash.com')[0].children[0].id,'unsplash');
});
test('folder title match retains its complete descendant list',()=>{
 const out=F.filterTree(tree,'design sources');
 assert.equal(out.length,1);assert.equal(out[0].children.length,2);
});
test('nested terms must all match and unrelated branches are removed',()=>{
 const out=F.filterTree(tree,'google images');
 assert.equal(out.length,1);assert.equal(out[0].id,'folder-b');
 assert.equal(out[0].children.length,1);assert.equal(out[0].children[0].id,'google');
 assert.deepEqual(F.filterTree(tree,'not-found'),[]);
});
test('filtering does not modify original folder or leaf arrays',()=>{
 F.filterTree(tree,'unsplash');
 assert.equal(tree[0].children.length,2);assert.equal(tree[1].children.length,1);
});
test('invalid directory input is rejected',()=>assert.throws(()=>F.filterTree(null,'x')));
console.log('M148 bookmark filter: 6 tests PASS');
