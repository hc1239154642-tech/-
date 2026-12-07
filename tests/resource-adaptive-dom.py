from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000);page.set_content(html)
 page.evaluate("""()=>{window.confirm=()=>true;window.writes=0;window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}'},collectRules:{}}};window.candidates=['article.a','article.b'].map(card=>({rule:{card,title:'h2',link:'a'},count:2,samples:[{title:'A',url:'https://example.org/a'},{title:'B',url:'https://example.org/b'}]}));Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true},tabs:{query:async()=>[{id:1,url:'https://example.org/search?q=book',status:'complete'}],get:async()=>({id:1,url:'https://example.org/search?q=book',status:'complete'})},scripting:{executeScript:async o=>[{frameId:0,documentId:"doc-1",result:o.func.name==="discover"?candidates:o.func.name==="extract"?candidates[0].samples:"https://example.org/search?q=book"}]}}}""")
 for f in ['core.js','collector.js','catalog.js','adaptive.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.locator('#tree input').first.check();page.fill('#keyword','book');learn=page.get_by_role('button',name='学习候选采集规则（只读）');learn.click();page.wait_for_function("document.querySelector('#status').textContent.includes('候选学习完成')")
 assert page.evaluate('writes')==0
 page.get_by_role('button',name='记录误判反例').first.click();page.wait_for_function("document.querySelector('#status').textContent.includes('经验已记录')")
 assert page.evaluate('fixture.resourceAdaptiveV1.entries[0].decision')=='rejected'
 assert page.evaluate('Object.keys(fixture.resourceHubAlphaV1.collectRules).length')==0
 learn.click();page.wait_for_function("document.querySelector('#status').textContent.includes('候选学习完成')")
 assert 'article.b' in page.locator('.rule-preview > div').first.inner_text()
 page.get_by_role('button',name='记录人工认可').first.click();page.wait_for_function("document.querySelector('#status').textContent.includes('共 2 条')")
 assert page.evaluate('fixture.resourceAdaptiveV1.entries[1].decision')=='accepted'
 page.evaluate('confirm=()=>false');page.get_by_role('button',name='记录人工认可').first.click();assert page.evaluate('writes')==2
 page.evaluate('confirm=()=>true');page.get_by_role('button',name='填入候选（不保存）').first.click();page.locator('#collectRules input[placeholder=title]').fill('h3');page.get_by_role('button',name='记录已填入候选的人工修正（不保存网站规则）').click();page.wait_for_function("document.querySelector('#status').textContent.includes('人工修正已记录')");assert page.evaluate('fixture.resourceAdaptiveV1.entries[2].rule.title')=='h3';assert page.evaluate('fixture.resourceAdaptiveV1.entries[2].candidate.title')=='h2';assert page.evaluate('Object.keys(fixture.resourceHubAlphaV1.collectRules).length')==0
 page.fill('#keyword','changed');assert page.get_by_role('button',name='记录人工认可').count()==0
 print('10 adaptive DOM assertions PASS (mock extension APIs)');b.close()
