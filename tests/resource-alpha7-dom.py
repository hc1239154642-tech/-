from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
n=0
def ck(v):
 global n
 assert v;n+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);q=b.new_page();q.set_content('<article><h2>Book</h2><a href="/book">read</a><span class="author"> Alice </span><span class="format">PDF</span></article>');q.add_script_tag(content=(root/'collector.js').read_text());r={'card':'article','title':'h2','link':'a','metadata':{'author':'.author','format':'.format','year':'.missing'}}
 for method in ['extract','extractScrolling']:
  out=q.evaluate('''async ([m,r])=>await new Function('location','return ('+ResourceCollector[m].toString()+')')({href:'https://example.org/search?q=book'})('https://example.org/search?q=book',r,1,100)''',[method,r]);ck(len(out)==1);ck(out[0]['metadata']=={'author':'Alice','format':'PDF'})
 ck(q.evaluate('''()=>{try{ResourceCollector.validateSelectors(ResourceCollector.rule({card:'article',title:'h2',link:'a',metadata:{author:'['}}),document);return false}catch{return true}}'''))
 page=b.new_page();page.set_content(html);saved={'tree':[{'title':'A','url':'https://example.org/'},{'title':'B','url':'https://example.org/'}],'rules':{},'collectRules':{},'collection':{'query':'book','requested':2,'errors':[],'createdAt':'2026-11-25T00:00:00Z','batches':[{'siteId':str(i),'site':str(i),'items':[{'title':'Book','url':f'https://example.org/book/{i}','type':'book','identifier':'0306406152','metadata':{'author':'Alice','format':f}}]} for i,f in enumerate(['PDF','EPUB'])]}}
 page.evaluate('''saved=>{window.fixture={resourceHubAlphaV1:saved};Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,o)}}}}''',saved)
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');ck(page.locator('#resources article').count()==1);ck('PDF' in page.locator('#resources article').inner_text());ck('EPUB' in page.locator('#resources article').inner_text());page.fill('#formatFilter','pdf');ck(page.locator('#resources article').count()==1);page.select_option('#resourceSource','1');ck(page.locator('#resources article').count()==0);page.fill('#formatFilter','EPUB');ck(page.locator('#resources article').count()==1);page.fill('#resourceFilter','Alice');ck(page.locator('#resources article').count()==1);page.fill('#resourceFilter','Bob');ck(page.locator('#resources article').count()==0);page.locator('#tree input').first.check();ck(page.locator('input[placeholder="metadata.author"]').count()==1);print(f'{n} Alpha7 DOM metadata checks PASS');b.close()
