from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''()=>{window.writes=0;window.mode='ok';window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}'},collectRules:{0:{card:'article',title:'h2',link:'a'}}}};Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});const tab=i=>({id:i,url:'https://example.org/search?q='+ (i===1?'a':'b'),status:'complete'});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,o)}}},permissions:{request:async()=>true,contains:async()=>true},tabs:{query:async()=>mode==='missing'?[tab(1)]:[tab(1),tab(2)],get:async i=>tab(i)},scripting:{executeScript:async o=>{const i=o.target.tabId,id='doc-'+i;if(o.target.documentIds&&o.target.documentIds[0]!==id)throw Error('wrong document');return [{frameId:0,documentId:id,result:o.args?.length?(i===1||mode==='same'?['1','2']:['2','3']).map(x=>({title:'Book '+x,url:'https://example.org/book/'+x})):String(o.func).includes('location.href')?tab(i).url:true}]}}}}''')
 for f in ['../bookmark-import.js','core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','adaptive.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.locator('#tree input').first.check();page.fill('#keyword','a');second=page.get_by_placeholder('第二个关键词（需已打开对应搜索页）');second.fill('b');btn=page.get_by_role('button',name='双页面采集规则核验（只读）');btn.click();page.wait_for_function("document.querySelector('#status').textContent.includes('双页面采集核验通过')");assert '样本 2：2 条不同资源' in page.locator('.rule-preview').inner_text();assert page.evaluate('writes')==0
 for mode in ['same','missing']:
  page.evaluate('(m)=>window.mode=m',mode);btn.click();page.wait_for_function("document.querySelector('#status').textContent.includes('双页面核验失败')");assert page.locator('.rule-preview').inner_text()=='';assert page.evaluate('writes')==0
 second.fill('A');btn.click();page.wait_for_function("document.querySelector('#status').textContent.includes('需要两个不同关键词')");assert page.evaluate('writes')==0
 print('7 dual-page DOM assertions PASS (mock extension APIs)');b.close()
