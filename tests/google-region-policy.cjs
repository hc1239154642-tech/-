'use strict';
const A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),policy=require('../adapters/google-region-policy.js');
const sandbox={};vm.runInNewContext(fs.readFileSync('engines.js','utf8')+'\n;globalThis.__ENGINE_CATALOG=ENGINE_CATALOG;',sandbox);
const rows=Array.from(sandbox.__ENGINE_CATALOG).filter(x=>x.id.startsWith('google-lens'));A.equal(rows.length,8);
const expected={'google-lens':['www.google.com',null,null],'google-lens-hk':['www.google.com.hk','zh-HK','HK'],'google-lens-jp':['www.google.co.jp','ja','JP'],'google-lens-uk':['www.google.co.uk','en-GB','GB'],'google-lens-de':['www.google.de','de','DE'],'google-lens-fr':['www.google.fr','fr','FR'],'google-lens-ca':['www.google.ca','en-CA','CA'],'google-lens-au':['www.google.com.au','en-AU','AU']};
for(const row of rows){const raw=policy.home(row);A.ok(raw,'region home missing: '+row.id);const u=new URL(raw),[host,hl,gl]=expected[row.id],template=new URL(row.template);A.equal(u.hostname,host,'wrong regional homepage: '+row.id);A.equal(u.searchParams.get('hl'),hl,'wrong hl: '+row.id);A.equal(u.searchParams.get('gl'),gl,'wrong gl: '+row.id);A.equal(u.searchParams.get('hl'),template.searchParams.get('hl'));A.equal(u.searchParams.get('gl'),template.searchParams.get('gl'));}
A.equal(policy.home({id:'google-lens-it',template:'https://lens.google.com/uploadbyurl?hl=it&gl=IT'}),'');A.equal(policy.home({id:'google-lens-uk',template:'not a URL'}),'');
console.log('PASS Google Lens regional upload-home routing: 8/8 host and hl/gl mappings; unknown IDs fail closed');
console.log('NOTE static URL routing only; no Google live upload/result verification implied');
