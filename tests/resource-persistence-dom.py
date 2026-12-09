from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'resource'
html=(root/'hub.html').read_text()
import re
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 saved={'tree':[{'title':'Site','url':'https://example.org/'}],'rules':{'0':'https://example.org/?q={query}'},'collectRules':{'0':{'card':'.card','title':'h2','link':'a'}}}
 def load(saved,invalid=False):
  global page
  page.close();page=b.new_page()
  page.set_content(html)
  page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.fail=false;window.empty=false;window.denyWrite=false;window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,a,b)=>typeof a==='function'?a():b({name:k})},configurable:true});if(!crypto.randomUUID){let seq=0;Object.defineProperty(crypto,'randomUUID',{value:()=>`fixture-${++seq}`})}window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{if(denyWrite)throw Error('disk full');Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true},tabs:{query:async()=>[{id:1,url:'https://example.org/?q=book',status:'complete'}],get:async()=>({url:'https://example.org/?q=book',status:'complete'})},scripting:{executeScript:async o=>{if(o.func.name==='extract'){if(fail)throw Error('timeout');return [{frameId:0,documentId:'doc1',result:empty?[]:[{title:'Book',url:'https://example.org/item'}]}]}return [{frameId:0,documentId:'doc1',result:'https://example.org/?q=book'}]}}};}''',saved)
  for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
  if invalid:page.wait_for_function("document.querySelector('#status').textContent.includes('已禁止写入')")
  else:page.wait_for_selector('#tree input')
 def collect():
  page.click('#all');page.fill('#keyword','book');page.click('#collect')
 load(saved);collect();page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')")
 assert page.locator('#resources article').count()==1
 persisted=page.evaluate('fixture.resourceHubAlphaV1')
 assert persisted['collection']['query']=='book'
 load(persisted);assert page.locator('#resources article').count()==1
 page.evaluate('window.fail=true');collect();page.wait_for_function("document.querySelector('#status').textContent.includes('未替换旧结果')")
 assert page.evaluate('fixture.resourceHubAlphaV1')==persisted
 page.evaluate('window.fail=false;window.empty=true');collect();page.wait_for_function("document.querySelector('#status').textContent.includes('没有可验证资源')")
 assert page.evaluate('fixture.resourceHubAlphaV1')==persisted
 assert page.locator('#resources article').count()==1
 page.evaluate('window.empty=false;window.denyWrite=true');collect();page.wait_for_function("document.querySelector('#status').textContent.includes('disk full')")
 assert page.evaluate('fixture.resourceHubAlphaV1')==persisted
 assert page.locator('#resources article').count()==1
 page.evaluate('window.denyWrite=false');page.click('#clearResources');page.wait_for_function("document.querySelector('#status').textContent.includes('已清除')")
 assert page.locator('#resources article').count()==0
 assert page.evaluate('fixture.resourceHubAlphaV1.rules')==saved['rules']
 assert page.evaluate('fixture.resourceHubAlphaV1Backup.collection.query')=='book'
 corrupt={**persisted,'collection':{'query':'broken'}}
 load(corrupt,True);page.click('#clearResources');page.click('#plan');assert page.evaluate('fixture.resourceHubAlphaV1')==corrupt
 print('12 persistence DOM checks PASS (mock extension APIs)');b.close()
