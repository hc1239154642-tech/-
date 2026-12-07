from playwright.sync_api import sync_playwright
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
saved={'tree':[{'title':'A','url':'https://example.org/'},{'title':'B','url':'https://example.org/'}],'rules':{'0':'https://example.org/?q={query}','1':'https://example.org/?q={query}'},'collectRules':{'1':{'card':'.card','title':'h2','link':'a'}}}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 def load(s):
  page.set_content(html)
  page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.opened=[];window.confirm=()=>true;window.releaseOpen=null;Object.defineProperty(navigator,'locks',{value:{request:async(k,options,fn)=>typeof options==='function'?options():fn({name:k})},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>true},tabs:{create:async o=>{opened.push(o);await new Promise(r=>releaseOpen=r);return{id:1}},query:async()=>[{id:1,url:'https://example.org/?q=book',status:'complete'}],get:async()=>({url:'https://example.org/?q=book',status:'complete'})},scripting:{executeScript:async o=>[{frameId:0,documentId:'doc1',result:o.func.name==='extract'?[{title:'Book',url:'https://example.org/item'}]:'https://example.org/?q=book'}]}}}''',s)
  page.evaluate("if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> 'fixture-'+Math.random().toString(16).slice(2)})")
  for f in ['core.js','collector.js','catalog.js','adaptive.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 load(saved);page.wait_for_selector('#tree input');page.click('#all');page.fill('#keyword','book');page.click('#plan');assert page.locator('#results a').count()==1
 page.fill('#keyword',' ');assert page.locator('#results a').count()==0;page.click('#plan');assert '无效搜索关键词' in page.locator('#status').inner_text()
 page.fill('#keyword','book');page.click('#plan');page.click('#none');assert page.locator('#results a').count()==0
 page.click('#all');page.click('#open');page.wait_for_function('opened.length===1');page.click('#open');assert page.evaluate('opened.length')==1;page.evaluate('releaseOpen()');page.wait_for_function("document.querySelector('#status').textContent.includes('打开 1/1')")
 page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')");assert page.evaluate('fixture.resourceHubAlphaV1.collection.batches[0].siteId')=='1';assert page.locator('#resources article').count()==1
 page.close();page=b.new_page();bad={**saved,'collectRules':{'1':{'card':'.card','title':'h2','link':'a','type':'bad'}}};load(bad);page.wait_for_function("document.querySelector('#status').textContent.includes('已禁止写入')");page.click('#all');page.click('#collect');assert page.evaluate('fixture.resourceHubAlphaV1')==bad
 print('8 R3 DOM audit checks PASS (mock extension APIs)');b.close()
