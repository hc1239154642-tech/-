from playwright.sync_api import sync_playwright
from pathlib import Path
import re,hashlib
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
saved={'tree':[{'title':'A','url':'https://a.example/'}],'rules':{'0':'https://a.example/?q={query}'},'collectRules':{'0':{'card':'.card','title':'h2','link':'a'}}}
n=0
def ck(x):
 global n
 assert x;n+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.archiveCalls=[];window.failArchive=false;window.failCollect=false;window.failCommit=false;window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,options,fn)=>typeof options==='function'?options():fn({name:k})}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{if(failCommit&&o.resourceHubAlphaV1)throw Error('primary disk full');Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true},tabs:{query:async()=>[{id:1,url:'https://a.example/?q=book',status:'complete'}],get:async()=>({url:'https://a.example/?q=book',status:'complete'})},scripting:{executeScript:async o=>{if(o.func.name==='extract'){if(failCollect)throw Error('site failure');return [{frameId:0,documentId:'doc1',result:[{title:'Book',url:'https://a.example/item'}]}]}return [{frameId:0,documentId:'doc1',result:'https://a.example/?q=book'}]}}};window.ResourceHistoryBridge={archive:async(raw)=>{archiveCalls.push({raw:structuredClone(raw),saved:structuredClone(fixture.resourceHubAlphaV1.collection)});if(failArchive)throw Error('history disk full');const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(raw)));return {duplicate:archiveCalls.length>1,count:1,id:'rh_'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}}};}''',saved)
 page.expose_function('fixtureDigest',lambda data:list(hashlib.sha256(bytearray(data)).digest()))
 page.evaluate("if(!crypto.subtle)Object.defineProperty(crypto,'subtle',{value:{digest:async(_alg,data)=>Uint8Array.from(await fixtureDigest(Array.from(data))).buffer}})")
 page.evaluate("if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> 'fixture-'+Math.random().toString(16).slice(2)})")
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.wait_for_function("document.querySelector('#historyStatus').textContent.includes('没有待补偿')");ck(not page.locator('#autoHistory').is_checked());ck(page.locator('#archiveHistory').is_disabled());ck(page.locator('a[href="../research/history.html"]').count()==1)
 page.click('#all');page.fill('#keyword','book');page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')");ck(page.evaluate('archiveCalls.length')==0);ck(not page.locator('#archiveHistory').is_disabled())
 page.click('#archiveHistory');page.wait_for_function("document.querySelector('#historyStatus').textContent.includes('归档已确认')");ck(page.evaluate('archiveCalls.length')==1);ck(page.evaluate('JSON.stringify(archiveCalls[0].raw)===JSON.stringify(archiveCalls[0].saved)'))
 # A malformed collection result must not replace the prior snapshot or enter history.
 page.check('#autoHistory');page.evaluate('window.originalScript=chrome.scripting.executeScript;window.primaryBefore=JSON.stringify(fixture.resourceHubAlphaV1)')
 for field in ['title','url']:
  page.evaluate('''field=>{chrome.scripting.executeScript=async o=>o.func.name==='extract'?[{frameId:0,documentId:'doc1',result:[{title:field==='title'?' '.repeat(512)+'X':'Book',url:field==='url'?'https://a.example/'+'界'.repeat(1000):'https://a.example/item'}]}]:originalScript(o)}''',field)
  page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('未确认完成')||document.querySelector('#status').textContent.includes('未替换旧结果')")
  ck(page.evaluate('JSON.stringify(fixture.resourceHubAlphaV1)===primaryBefore'));ck(page.evaluate('archiveCalls.length')==1)
  if page.evaluate('fixture.resourceHubAlphaV1Pending!=null'):
   page.click('#discardTask');page.wait_for_function("document.querySelector('#status').textContent.includes('已放弃')")
  ck(page.evaluate('fixture.resourceHubAlphaV1Pending==null'))
 page.evaluate('()=>{chrome.scripting.executeScript=originalScript;}')
 page.check('#autoHistory');page.evaluate('failArchive=true');page.click('#collect');page.wait_for_function("document.querySelector('#historyStatus').textContent.includes('history disk full')");ck(page.evaluate('archiveCalls.length')==2);ck(page.evaluate('fixture.resourceHubAlphaV1.collection.batches.length')==1);page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')")
 page.evaluate('failArchive=false');page.click('#archiveHistory');page.wait_for_function("document.querySelector('#historyStatus').textContent.includes('已存在相同快照')");ck(page.evaluate('archiveCalls.length')==3)
 page.evaluate('failCollect=true');page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('未替换旧结果')");ck(page.evaluate('archiveCalls.length')==3)
 page.evaluate('failCollect=false;failCommit=true');page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('primary disk full')");ck(page.evaluate('archiveCalls.length')==3);page.evaluate('failCommit=false');page.click('#discardTask');page.wait_for_function("document.querySelector('#status').textContent.includes('已放弃')")
 page.evaluate('fixture.resourceHubAlphaV1.collection.query="changed externally"');page.click('#archiveHistory');page.wait_for_function("document.querySelector('#historyStatus').textContent.includes('请刷新')");ck(page.evaluate('archiveCalls.length')==3)
 # Missing bridge must be visible as an archive failure, not a silent skip.
 page.evaluate('fixture.resourceHubAlphaV1.collection.query="book";window.ResourceHistoryBridge=undefined')
 page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')");ck('历史模块未加载' in page.locator('#historyStatus').inner_text());ck(page.evaluate('fixture.resourceHubAlphaV1.collection.batches.length')==1);ck(page.evaluate('archiveCalls.length')==3)
 print(f'{n} history hub integration DOM checks PASS (mock extension + history bridge)');b.close()
