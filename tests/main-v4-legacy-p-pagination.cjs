'use strict';
const A = require('node:assert/strict');
const C = require('../search-continuation.js');

(async () => {
  const first = 'https://images.example.com/search?q=tree&p=0';
  const second = 'https://images.example.com/search?q=tree&p=1';
  A.equal(C.nextPage(first, [{href: second, next: true}]), second);
  A.equal(C.nextPage(first, [{href: second}]), null);
  A.equal(C.nextPage(first, [{href: second.replace('q=tree', 'q=house'), next: true}]), null);
  A.equal(C.nextPage(second, [{href: first, next: true}]), null);
  A.equal(C.nextPage(first, [{href: second + '&p=2', next: true}]), null);

  let page = 0;
  const result = await C.collect(3, {id: 'sample'}, {
    currentUrl: async () => 'https://images.example.com/search?q=tree&p=' + page,
    collect: async () => [{url: 'https://cdn.example.com/' + page + '.jpg'}],
    pagination: async () => [{href: 'https://images.example.com/search?q=tree&p=' + (page + 1), next: true}],
    navigate: async () => { page++; },
    ready: async () => {}
  }, {maxPages: 5});
  A.equal(result.visitedPages, 5);
  A.equal(result.images.length, 5);
  A.equal(page, 4);
  console.log('PASS legacy p pagination, explicit-link and query identity guards, five-page collection');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
