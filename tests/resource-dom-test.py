from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'resource'
import re
html=(root/'hub.html').read_text().replace('<link rel="stylesheet" href="hub.css">','')
html=re.sub(r'<script[^>]*></script>','',html)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(); page.set_content(html)
 page.evaluate('''()=>{window.fixture={};window.opened=[];window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>true},bookmarks:{getTree:async()=>[{id:'0',title:'根',children:[{id:'1',title:'PPT',children:[{id:'2',title:'站点',url:'https://example.org/'},{id:'3',title:'空文件夹',children:[]}]}]}]},tabs:{create:async o=>{opened.push(o);return {id:1};}}};}''')
 page.evaluate("if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> '00000000-0000-4000-8000-000000000001'})");page.add_script_tag(content=(root/'../bookmark-import.js').read_text());page.add_script_tag(content=(root/'adaptive.js').read_text());page.add_script_tag(content=(root/'core.js').read_text());page.add_script_tag(content=(root/'collector.js').read_text());page.add_script_tag(content=(root/'catalog.js').read_text());page.add_script_tag(content=(root/'../research/history-store.js').read_text());page.add_script_tag(content=(root/'history-outbox.js').read_text());page.add_script_tag(content=(root/'hub.js').read_text())
 page.click('#browser');page.wait_for_function("document.querySelector('#status').textContent.includes('已追加')")
 assert page.locator('#tree summary').count()==4
 page.click('#all');assert page.locator('#rules input').count()==1
 page.fill('#rules input','https://example.org/?q={query}');page.locator('#rules input').press('Tab');page.wait_for_function("document.querySelector('#status').textContent.includes('规则已保存')")
 page.fill('#keyword','景观 PPT');page.click('#plan');assert page.locator('#results a').get_attribute('href')=='https://example.org/?q=%E6%99%AF%E8%A7%82%20PPT'
 page.click('#open');page.wait_for_function('opened.length===1');assert page.evaluate('opened[0].active') is False
 parsed=page.evaluate('''()=>ResourceHub.parseHTML('<DL><p><DT><H3>设计</H3><DL><p><DT><A HREF="https://example.org/">PPT</A><DT><H3>空</H3><DL><p></DL><DT><A HREF="javascript:alert(1)">bad</A></DL></DL>',document)''')
 assert parsed[0]['children'][1]['children']==[];assert len(parsed[0]['children'])==2 and [x['url'] for x in page.evaluate('(t)=>ResourceHub.flatten(t)',parsed)]==['https://example.org/']
 page.evaluate("fixture.resourceHubAlphaV1.rules['0.0.0.0']='https://example.org/?q=other{query}'")
 page.fill('#rules input','https://example.org/?q=new{query}');page.locator('#rules input').press('Tab');page.wait_for_function("document.querySelector('#status').textContent.includes('其他窗口')")
 assert page.evaluate("fixture.resourceHubAlphaV1.rules['0.0.0.0']")=='https://example.org/?q=other{query}'
 print('8 DOM assertions PASS (mock extension APIs; no live host permission test)');b.close()
