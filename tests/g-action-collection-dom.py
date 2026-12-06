"""Actual offline card selection and collection; extension messaging simulated."""
import json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];fn=subprocess.check_output(['node','-e',"console.log(require('./resource/collector').observeActionTrace.toString())"],cwd=R,text=True).strip();url='https://example.test/search';token='00000000-0000-4000-8000-000000000001';n=0
def ck(label,ok):
 global n
 n+=1;print('PASS' if ok else 'FAIL',n,label,flush=True);assert ok
text='<section><article><h2>A</h2><a href="/a">A</a></article><article><h2>B</h2><a href="/b">B</a></article></section>'
image='<section><article><h2>C</h2><a href="/c"><img width="12" height="12"></a></article><article><h2>D</h2><a href="/d"><img width="12" height="12"></a></article></section>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 def observe(html):
  page.set_content('<main>'+html+'</main>');page.add_script_tag(content=(R/'resource/collector.js').read_text());page.add_script_tag(content=(R/'resource/adaptive.js').read_text());page.evaluate('''({fn,url})=>{window.trace=new Function('location','return ('+fn+')')(new URL(url));window.chrome={runtime:{sendMessage:async()=>{}}}}''',{'fn':fn,'url':url});page.evaluate('([u,t])=>trace(u,t,"start-chain")',[url,token]);r=page.evaluate('([u,t])=>trace(u,t,"stop")',[url,token]);return page.evaluate("r=>ResourceAdaptive.inferActionChain({site:'https://example.test',state:'stopped',segments:[{events:r.events,complete:true,end:'stopped'}]}).collectionDrafts",r)
 drafts=observe(text);ck('text-only cards create unique candidate',len(drafts)==1 and drafts[0]['rule']['cover']=='');ck('selectors resolve two actual text results',page.evaluate('r=>document.querySelectorAll(r.card).length===2&&[...document.querySelectorAll(r.card)].every(c=>c.querySelector(r.title)&&c.querySelector(r.link))',drafts[0]['rule']));drafts=observe(text+image);ck('two distinct groups remain ambiguous instead of selecting first',len(drafts)==2 and sorted(bool(d['rule']['cover']) for d in drafts)==[False,True]);ck('both group selectors resolve actual cards',all(page.evaluate('r=>document.querySelectorAll(r.card).length===2',d['rule']) for d in drafts));ck('mixed missing cover group not inferred',observe(image.replace('<img width="12" height="12">','',1))==[]);ck('multiple links in cards not inferred',observe(text.replace('</h2>','</h2><a href="/extra">Extra</a>'))==[]);b.close()
print('TOTAL',n,'PASS')
