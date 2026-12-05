'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const targets=JSON.parse(cp.execFileSync('node',['tests/104-engine-keyword-card-detail3-targets.cjs'],{encoding:'utf8'}));
A.deepEqual(targets.targets.map(x=>x.id),['paulgo','flickr']);
const s=fs.readFileSync('tests/104-engine-keyword-card-detail4-probe.py','utf8');
for(const token of ['page.goto(target["url"]','classify_detail','categoryLinks','categoryButtons','photoRoutes','tilePhotoRoutes','moreButtons','ancestorChain','scriptHints','sameOrigin','paginationEvidenceVerified','same-host HTTPS GET'])A.ok(s.includes(token),'missing '+token);
for(const forbidden of ['.click(','.fill(','.press(','.set_input_files(','.scroll(','.scrollTo(','page.content(','page.screenshot(','document.cookie','localStorage','sessionStorage','innerHTML','outerHTML',"a.name==='value'","a.name.startsWith('data-')"])A.equal(s.includes(forbidden),false,'forbidden interaction/data dump '+forbidden);
A.ok(s.includes('route.request.method')&&s.includes('m.allowed_request'),'exact same-host GET gate missing');
console.log('PASS M158 exact target, same-host GET, category and photo identity inspection, no interaction');
