from playwright.sync_api import sync_playwright
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
saved={'tree':[{'title':'A','url':'https://a.example/'},{'title':'B','url':'https://b.example/'}],'rules':{'0':'https://a.example/?q={query}','1':'https://b.example/?q={query}'},'collectRules':{i:{'card':'.card','title':'h2','link':'a'} for i in ['0','1']}}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.failB=true;window.calls=[];Object.defineProperty(navigator,'locks',{value:{request:async(k,options,fn)=>typeof options==='function'?options():fn({name:k})}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>true},tabs:{query:async()=>['a','b'].map((x,i)=>({id:i+1,url:'https://'+x+'.example/?q=book',status:'complete'})),get:async id=>({url:'https://'+(id===1?'a':'b')+'.example/?q=book',status:'complete'})},scripting:{executeScript:async o=>{const id=o.target.tabId,documentId='doc-'+id;if(!o.args?.length)return [{frameId:0,documentId,result:'https://'+(id===1?'a':'b')+'.example/?q=book'}];calls.push(id);if(id===2&&failB)throw Error('timeout');return [{frameId:0,documentId,result:[{title:'Book '+id,url:'https://'+(id===1?'a':'b')+'.example/item'}]}]}}};}''',saved)
 page.evaluate("if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> 'fixture-'+Math.random().toString(16).slice(2)})")
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.click('#all');page.fill('#keyword','book');page.click('#collect');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')")
 partial=page.evaluate('fixture.resourceHubAlphaV1');assert len(partial['collection']['batches'])==1;assert len(partial['collection']['plan'])==2;assert len(partial['collection']['errors'])==1
 page.fill('#keyword','different');page.click('#retryFailed');page.wait_for_function("document.querySelector('#status').textContent.includes('完全一致')");assert page.evaluate('calls')==[1,2]
 page.fill('#keyword','book');page.click('#retryFailed');page.wait_for_function("document.querySelector('#status').textContent.includes('未替换旧结果')");assert page.evaluate('fixture.resourceHubAlphaV1')==partial;assert page.evaluate('calls')==[1,2,2]
 page.evaluate('failB=false');page.click('#retryFailed');page.wait_for_function("document.querySelector('#status').textContent.includes('已保存本次结果')");out=page.evaluate('fixture.resourceHubAlphaV1.collection');assert len(out['batches'])==2;assert not out['errors'];assert out['batches'][0]==partial['collection']['batches'][0];assert page.evaluate('calls')==[1,2,2,2]
 print('10 retry DOM checks PASS (mock extension APIs)');b.close()
