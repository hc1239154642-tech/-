from playwright.sync_api import sync_playwright
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
key='resourceHubAlphaV1';saved={'tree':[{'title':'A','url':'https://example.org/'}],'rules':{'0':'https://EXAMPLE.org:443/search?q={query}&page=1'},'collectRules':{'0':{'card':'.card','title':'h2','link':'a','pagination':{'param':'page','pages':3}}}}
n=0
def ck(x):
 global n
 assert x;n+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.mode='ok';window.approve=true;window.allow=true;window.calls=[];window.created=[];window.probes=[];window.writes=0;window.confirm=()=>approve;window.tabs=[{id:1,url:'https://example.org/search?q=book&page=1',status:'complete'}];Object.defineProperty(navigator,'locks',{value:{request:async(k,a,b)=>typeof a==='function'?a():b({name:k})}});if(!crypto.randomUUID){let seq=0;Object.defineProperty(crypto,'randomUUID',{value:()=>`fixture-${++seq}`})}window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>allow},tabs:{query:async()=>structuredClone(tabs),create:async o=>{created.push(o);const t={id:tabs.length+1,url:mode==='redirect'?'https://evil.invalid/':o.url,status:'complete'};tabs.push(t);return structuredClone(t);},get:async id=>structuredClone(tabs.find(t=>t.id===id))},scripting:{executeScript:async o=>{const id=o.target.tabId,t=tabs.find(t=>t.id===id),doc='doc-'+id;if(!o.args?.length){probes.push(id);return [{frameId:0,documentId:mode==='stale'&&o.target.documentIds?'different':doc,result:t.url}]}calls.push(id);const pn=new URL(t.url).searchParams.get('page'),n=mode==='duplicate'?1:pn;return [{frameId:0,documentId:doc,result:[{title:'Shared',url:'https://example.org/shared'},{title:'Page '+n,url:'https://example.org/item#'+n}]}]}}};}''',saved)
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.click('#all');page.fill('#keyword','book');page.get_by_role('button',name='预检规则').click();page.wait_for_function("document.querySelector('#status').textContent.includes('预检完成')")
 ck('当前页匹配 2 条' in page.locator('.rule-preview').inner_text());ck('计划 3 页' in page.locator('.rule-preview').inner_text());ck(page.evaluate('writes===0 && created.length===0'));ck(page.evaluate('calls')==[1]);
 page.evaluate('calls=[];probes=[]');page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')")
 out=page.evaluate('fixture.resourceHubAlphaV1');ck(len(out['collection']['batches'][0]['items'])==4);ck(page.evaluate('created.map(t=>t.active)')==[False,False]);ck(page.evaluate('calls')==[1,2,3]);ck(page.evaluate('probes')==[1,1,2,2,3,3]);ck(page.locator('#resources article').count()==4)
 # Existing same-URL pages are reused, no new tabs. Duplicate-only page fails without overwriting the resource snapshot.
 page.evaluate("mode='duplicate';calls=[];created=[]");page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('分页未产生新资源')");ck(page.evaluate('fixture.resourceHubAlphaV1')==out);ck(page.evaluate('created.length')==0);ck(page.evaluate('calls')==[1,2]);
 page.evaluate("mode='redirect';calls=[];tabs=tabs.slice(0,1)");page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('分页发生意外跳转')");ck(page.evaluate('fixture.resourceHubAlphaV1')==out);ck(page.evaluate('calls')==[1]);
 page.evaluate("mode='stale';calls=[];tabs=tabs.slice(0,1)");page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('采集文档已变化')");ck(page.evaluate('fixture.resourceHubAlphaV1')==out);ck(page.evaluate('calls')==[1]);
 page.evaluate("mode='ok';calls=[];tabs.push({id:9,url:tabs[0].url,status:'loading'})");page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('不唯一')");ck(page.evaluate('calls.length')==0);ck(page.evaluate('fixture.resourceHubAlphaV1')==out);
 page.evaluate("tabs=tabs.slice(0,1);approve=false;calls=[]");page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已取消分页')");ck(page.evaluate('calls.length')==0);ck(page.evaluate('fixture.resourceHubAlphaV1')==out);
 # Selectors and base URI use actual DOM in a separate fixture, no site navigation.
 q=b.new_page();q.set_content('<base href="/catalog/"><div class="card"><h2>Book</h2><a href="one">read</a></div>');q.add_script_tag(content=(root/'collector.js').read_text());
 f='''()=>new Function('location','return ('+ResourceCollector.extract.toString()+')')({href:'https://example.org/search?q=book'})('https://example.org/search?q=book',{card:'.card',title:'h2',link:'a'})'''
 ck(q.evaluate(f)[0]['url']=='https://example.org/catalog/one');q.evaluate("document.querySelector('base').href='https://evil.invalid/'");ck(q.evaluate(f)==[])
 print(f'{n} pagination, preview and context DOM checks PASS (mock tabs/API, actual Chromium DOM)');b.close()
