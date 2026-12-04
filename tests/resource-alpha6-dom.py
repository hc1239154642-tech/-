from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
count=0
def ck(value):
 global count
 assert value;count+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);q=b.new_page();q.set_content('');q.add_script_tag(content=(root/'collector.js').read_text());
 def discover(body):
  q.evaluate('(s)=>document.body.innerHTML=s',body)
  return q.evaluate("()=>new Function('location','return ('+ResourceCollector.discover.toString()+')')({href:'https://example.org/search?q=book'})('https://example.org/search?q=book')")
 def card(i,link=None): return f'<article class="result"><h2>Book {i}</h2><a href="{link or "/book/"+str(i)}">Read</a><img src="/cover/{i}.jpg"></article>'
 candidates=discover(card(1)+card(2));ck(len(candidates)==1);ck(candidates[0]['count']==2);ck(candidates[0]['rule']['card']=='article.result');ck(candidates[0]['rule']['cover']=='img[src]');ck(candidates[0]['samples'][1]['url']=='https://example.org/book/2');ck(discover(card(1))==[]);ck(discover(card(1)+card(1))==[]);ck(discover(card(1)+card(2,'https://evil.invalid/x'))==[]);ck(discover('<nav>'+card(1)+card(2)+'</nav>')==[]);ck(discover(card(1)+card(2,'javascript:alert(1)'))==[]);ck(discover(card(1)+card(2,'/search?q=book'))==[]);ck(discover(card(1).replace('</article>','<a href="/other">Other</a></article>')+card(2))==[])
 for n in [2,5,50,200,201]:
  res=discover(''.join(card(i) for i in range(n)));ck((len(res)==1 and res[0]['count']==n) if n<=200 else res==[])
 # Actual extension page DOM, API mock, 2,000 resources (ten 200-item batches).
 page=b.new_page();page.set_content(html)
 saved={'tree':[{'title':f'Site {i}','url':'https://example.org/'} for i in range(10)],'rules':{'0':'https://example.org/search?q={query}'},'collectRules':{},'collection':{'query':'book','requested':10,'errors':[],'createdAt':'2026-11-25T00:00:00Z','batches':[{'siteId':str(j),'site':f'Site {j}','items':[{'title':f'Book {j*200+i}','url':f'https://example.org/book/{j*200+i}','type':'book'} for i in range(200)]} for j in range(10)]}}
 page.evaluate('''data=>{window.fixture={resourceHubAlphaV1:data.saved};window.candidates=data.candidates;window.writes=0;window.mode='ok';window.allow=true;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,o)}}},permissions:{request:async()=>allow},tabs:{query:async()=>[{id:1,url:'https://example.org/search?q=book',status:'complete'}],get:async()=>({id:1,url:'https://example.org/search?q=book',status:mode==='loading'?'loading':'complete'})},scripting:{executeScript:async o=>[{frameId:0,documentId:'doc1',result:o.func.name==='discover'?candidates:'https://example.org/search?q=book'}]}}}''',{'saved':saved,'candidates':candidates})
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');ck(page.locator('#resources article').count()==100);ck('共 2000 条' in page.locator('#catalogPager').inner_text());page.get_by_role('button',name='下一页',exact=True).click();ck('第 2/20 页' in page.locator('#catalogPager').inner_text());ck(page.locator('#resources article').first.inner_text().startswith('Book 100'));page.fill('#resourceFilter','Book 1999');ck(page.locator('#resources article').count()==1);ck('第 1/1 页' in page.locator('#catalogPager').inner_text());page.fill('#resourceFilter','');ck(page.locator('#resources article').count()==100)
 page.select_option('#resourceSource','4');ck('共 200 条' in page.locator('#catalogPager').inner_text());ck(page.locator('#resources article').first.inner_text().startswith('Book 800'));page.check('#identifiedOnly');ck(page.locator('#resources article').count()==0);page.uncheck('#identifiedOnly');page.select_option('#resourceSource','all');ck('共 2000 条' in page.locator('#catalogPager').inner_text());page.locator('#tree input').first.check();page.fill('#keyword','book');page.get_by_role('button',name='学习候选采集规则（只读）').click();page.wait_for_function("document.querySelector('#status').textContent.includes('候选学习完成')");ck(page.locator('.rule-preview').inner_text().find('Book 1')>=0);ck(page.evaluate('writes')==0);page.get_by_role('button',name='填入候选（不保存）').click();ck(page.locator('#collectRules input[placeholder=card]').input_value()=='article.result');ck(page.evaluate('writes')==0);page.get_by_role('button',name='学习候选采集规则（只读）').click();page.wait_for_selector('.rule-preview button');page.fill('#keyword','other');ck(page.locator('.rule-preview button').count()==0)
 page.fill('#keyword','book');page.evaluate("mode='loading'");page.get_by_role('button',name='学习候选采集规则（只读）').click();page.wait_for_function("document.querySelector('#status').textContent.includes('学习失败')");ck(page.locator('.rule-preview button').count()==0);ck(page.evaluate('writes')==0)
 print(f'{count} Alpha6 discovery and 2000-resource paging DOM checks PASS (isolated DOM + mock extension API)');b.close()
