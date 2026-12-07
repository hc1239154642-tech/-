from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'resource'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 page.set_content('<div class="card"><h2>Book</h2><a href="/book">read</a><img src="/cover.png"></div><div class="card"><h2>Bad</h2><a href="javascript:alert(1)">x</a></div><div class="card"><h2>Foreign</h2><a href="https://other.org/book">x</a></div>')
 page.add_script_tag(content=(root/'collector.js').read_text());page.evaluate('''()=>{window.fixtureUrl='https://example.org/search?q=test';window.runExtract=new Function('location','return ('+ResourceCollector.extract.toString()+')')({href:fixtureUrl});}''')
 r={'card':'.card','title':'h2','link':'a','cover':'img'}
 out=page.evaluate('(r)=>runExtract(fixtureUrl,r)',r)
 assert len(out)==1;assert out[0]['title']=='Book';assert out[0]['url']=='https://example.org/book';assert out[0]['cover']=='https://example.org/cover.png'
 assert page.evaluate('(r)=>{try{runExtract("https://example.org/other",r);return false}catch{return true}}',r)
 assert page.evaluate('''(r)=>{document.body.innerHTML='<div class="card"><h2>Book</h2><a href="/book">x</a></div>'.repeat(205);return runExtract(fixtureUrl,r).length}''',r)==200
 assert page.evaluate('''(r)=>{try{runExtract(fixtureUrl,{...r,card:'['});return false}catch{return true}}''',r)
 print('7 collector DOM checks PASS (offline DOM, simulated URL)');b.close()
