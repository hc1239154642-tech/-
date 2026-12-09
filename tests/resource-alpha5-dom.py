from playwright.sync_api import sync_playwright
from pathlib import Path
import os,re,json
root=Path(os.getenv('RESOURCE_ROOT',str(Path(__file__).resolve().parents[1]/'resource')))
results=[]
def ck(name,condition):results.append({'name':name,'pass':bool(condition)})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<div id="results"></div>');page.add_script_tag(content=(root/'collector.js').read_text())
 page.evaluate('''()=>{window.run=async(mode,markup)=>{document.querySelector('#results').innerHTML=markup;const expected='https://example.org/search?q=book';const raw={card:'.card',title:'h2',link:'a',identifier:'span',type:'book'};const fn=mode==='scroll'?ResourceCollector.extractScrolling:ResourceCollector.extract;return await new Function('location','scrollX','scrollY','innerHeight','scrollBy','scrollTo','return ('+fn.toString()+')')({href:expected},0,0,600,()=>{},()=>{})(expected,raw,1,100)}}''')
 for mode in ['single','scroll']:
  for href in [' ','  ','\t','\n','']:
   rows=page.evaluate('([m,h])=>run(m,h)',[mode,f'<div class="card"><h2>Empty</h2><a href="{href}">bad</a></div>']);ck(mode+' blank href '+repr(href),not rows)
  rows=page.evaluate('([m,h])=>run(m,h)',[mode,'<div class="card"><h2>A</h2><a href="/book">read</a><span>9780306406157</span></div><div class="card"><h2>B</h2><a href="/book">read</a><span>9780131103627</span></div>']);ck(mode+' distinct identifiers same detail URL',len(rows)==2)
 # Isolated actual hub function, with mocked Chrome API: no live navigation.
 hub=(root/'hub.js').read_text();fn=hub[hub.index('async function readResultTab('):hub.index('async function pageTab(')]
 page.add_script_tag(content=(root/'core.js').read_text())
 for state in ['complete','loading','unloaded']:
  out=page.evaluate('''async ([src,state])=>{const url='https://example.org/search?q=book';let extracted=false;const chrome={tabs:{get:async()=>({id:1,url,status:extracted?state:'complete'})},scripting:{executeScript:async o=>{if(o.func.name==='extract'){extracted=true;return [{frameId:0,documentId:'doc',result:[{title:'Book',url:'https://example.org/book'}]}]}return [{frameId:0,documentId:'doc',result:url}]}}};try{const f=new Function('chrome','return ('+src+')')(chrome);return {items:await f({id:1},url,{card:'.card'},false)}}catch(e){return {error:e.message}}}''',[fn,state]);ck('post-extraction tab '+state,('items' in out)==(state=='complete'))
 # A document probe can succeed just before a same-URL reload starts; check the final tab state again.
 for state in ['complete','loading','unloaded']:
  out=page.evaluate('''async ([src,state])=>{const url='https://example.org/search?q=book';let extracted=false,postProbe=false;const chrome={tabs:{get:async()=>({id:1,url,status:postProbe?state:'complete'})},scripting:{executeScript:async o=>{if(o.func.name==='extract'){extracted=true;return [{frameId:0,documentId:'doc',result:[{title:'Book',url:'https://example.org/book'}]}]}if(extracted)postProbe=true;return [{frameId:0,documentId:'doc',result:url}]}}};try{const f=new Function('chrome','return ('+src+')')(chrome);return {items:await f({id:1},url,{card:'.card'},false)}}catch(e){return {error:e.message}}}''',[fn,state]);ck('post-document-probe tab '+state,('items' in out)==(state=='complete'))
 b.close()
print(json.dumps({'total':len(results),'pass':sum(x['pass'] for x in results),'results':results},ensure_ascii=False,indent=2));raise SystemExit(0 if all(x['pass'] for x in results) else 1)
