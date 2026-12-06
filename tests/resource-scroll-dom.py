from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'resource'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<div id="results"></div>');page.add_script_tag(content=(root/'collector.js').read_text())
 # Same function body is serialized into a sandbox with a simulated target URL; actual DOM and timers execute.
 page.evaluate('''()=>{window.runScroll=async(mode)=>{const expected='https://example.org/?q=test',loc={href:expected};let calls=0,restored=null;const make=(i)=>{const d=document.createElement('div');d.className='card';d.innerHTML='<h2>Resource '+i+'</h2><a href="/item'+i+'">item</a>';document.querySelector('#results').append(d);};document.querySelector('#results').replaceChildren();make(0);const f=new Function('location','scrollX','scrollY','innerHeight','scrollBy','scrollTo','return ('+ResourceCollector.extractScrolling.toString()+')')(loc,12,34,600,()=>{calls++;if(mode==='change')loc.href='https://other.example/';if(mode==='grow'||mode==='evidence'){make(calls);make(calls);}},(x,y)=>restored=[x,y]);try{const rows=await f(expected,{card:'.card',title:'h2',link:'a'},mode==='invalid'?9:4,100,mode==='evidence');return {rows,calls,restored};}catch(e){return {error:e.message,calls,restored};}}}''')
 r=page.evaluate("runScroll('grow')");assert len(r['rows'])==5;assert r['calls']==4;assert r['restored']==[12,34]
 r=page.evaluate("runScroll('static')");assert len(r['rows'])==1;assert r['calls']==2;assert r['restored']==[12,34]
 r=page.evaluate("runScroll('change')");assert '上下文变化' in r['error'];assert r['restored'] is None
 r=page.evaluate("runScroll('invalid')");assert '无效' in r['error'];assert r['calls']==0
 r=page.evaluate("runScroll('evidence')");assert len(r['rows']['initial'])==1 and len(r['rows']['items'])==5;assert r['calls']==4 and r['restored']==[12,34]
 print('13 bounded scrolling DOM checks PASS (simulated URL/scroll; actual DOM/timers)');b.close()
