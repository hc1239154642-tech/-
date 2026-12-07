from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text());K='resourceHubAlphaV1';H=K+'RuleHealth'
saved={'tree':[{'title':'A','url':'https://a.example/'}],'rules':{'0':'https://a.example/?q={query}'},'collectRules':{'0':{'card':'.card','title':'h2','link':'a'}},'collection':None}
entry={'siteId':'0','origin':'https://a.example','ruleKey':'{"rule":{"card":".card","title":"h2","link":"a"},"scrolling":false}','at':1,'state':'collected','diagnostic':None}
n=0
def ck(v):
 global n
 assert v;n+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=None
 def load(storage):
  global page
  if page:page.close()
  page=b.new_page();page.set_content(html)
  page.evaluate('''s=>{window.fixture=structuredClone(s);window.healthFail=false;window.delayHealth=false;window.waiters=[];window.confirm=()=>true;const K='resourceHubAlphaV1',H=K+'RuleHealth';Object.defineProperty(navigator,'locks',{value:{request:async(k,options,fn)=>typeof options==='function'?options():fn({name:k})}});window.chrome={storage:{local:{get:async k=>{const value=structuredClone(fixture[k]);if(k===H&&delayHealth)await new Promise(r=>waiters.push(r));return {[k]:value};},set:async o=>{if(healthFail&&Object.hasOwn(o,H))throw Error('health disk full');Object.assign(fixture,structuredClone(o));}}},permissions:{request:async()=>true},tabs:{query:async()=>[{id:1,url:'https://a.example/?q=book',status:'complete'}],get:async()=>({id:1,url:'https://a.example/?q=book',status:'complete'})},scripting:{executeScript:async o=>[{frameId:0,documentId:'doc1',result:o.func.name==='extract'?[{title:'Book',url:'https://a.example/book'}]:'https://a.example/?q=book'}]}};}''',storage)
  page.evaluate("if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> 'fixture-'+Math.random().toString(16).slice(2)})")
  for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','adaptive.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
  page.wait_for_selector('#tree input')
 def wait(s,selector='#healthHistory'):page.wait_for_function('([s,q])=>document.querySelector(q).textContent.includes(s)',arg=[s,selector])
 load({K:saved,H:[entry]});wait('当前采集规则');ck('当前采集规则' in page.locator('#healthHistory').text_content());ck(page.locator('#healthHistory p').count()==1)
 # Different rule with the same site ID must be labeled as historical.
 load({K:saved,H:[entry]});wait('当前采集规则');page.click('#all');page.locator('#collectRules input[placeholder=card]').fill('.updated');page.get_by_role('button',name='保存采集规则').click();wait('历史规则或站点已变化');ck('采集规则已保存' in page.locator('#status').inner_text());ck(page.evaluate('fixture.resourceHubAlphaV1RuleHealth.length')==1)
 changed={**saved,'collectRules':{'0':{'card':'.new','title':'h2','link':'a'}}};load({K:changed,H:[entry]});wait('历史规则或站点已变化');ck('历史规则或站点已变化' in page.locator('#healthHistory').text_content())
 # Bookmark IDs are positional and may be reused after importing another tree.
 changed_site={**saved,'tree':[{'title':'B','url':'https://b.example/'}],'rules':{'0':'https://b.example/?q={query}'}};load({K:changed_site,H:[entry]});wait('历史规则或站点已变化');ck('历史规则或站点已变化' in page.locator('#healthHistory').text_content())
 load({K:saved,H:{'broken':True}});wait('未覆盖原记录');ck(page.evaluate('fixture.resourceHubAlphaV1RuleHealth.broken') is True);ck(page.evaluate('loaded') is True)
 # Overlapping refreshes: the older read may not append stale records after the newer read.
 load({K:saved,H:[entry]});wait('当前采集规则');page.evaluate('''()=>{delayHealth=true;window.first=renderHealth();fixture.resourceHubAlphaV1RuleHealth=[];window.second=renderHealth();waiters[1]();}''');wait('暂无诊断历史');page.evaluate('''async()=>{waiters[0]();await first;await second;delayHealth=false}''');ck(page.locator('#healthHistory p').count()==1);ck('暂无诊断历史' in page.locator('#healthHistory').text_content())
 # A health storage failure is not a collection failure.
 load({K:saved,H:[entry]});page.evaluate('healthFail=true');page.click('#all');page.fill('#keyword','book');page.click('#collect');wait('诊断历史未确认保存','#status');ck('已保存本次结果 1 条' in page.locator('#status').inner_text());ck(page.evaluate('fixture.resourceHubAlphaV1.collection.batches[0].items[0].title')=='Book');ck(page.evaluate('fixture.resourceHubAlphaV1RuleHealth.length')==1);ck(page.evaluate('fixture.resourceHubAlphaV1Pending') is None)
 # Successful observation survives reload without recording the actual query URL.
 load({K:saved});page.click('#all');page.fill('#keyword','book');page.click('#collect');wait('已保存本次结果','#status');wait('当前采集规则');stored=page.evaluate('fixture');ck(len(stored[H])==1);ck(stored[H][0]['origin']=='https://a.example');ck('query' not in stored[H][0] and 'url' not in stored[H][0]);load(stored);wait('当前采集规则');ck(page.locator('#healthHistory p').count()==1)
 print(f'{n} health history DOM checks PASS (real DOM, mock extension storage/tabs)');b.close()
