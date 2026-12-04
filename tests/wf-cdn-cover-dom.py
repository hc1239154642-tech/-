"""Offline DOM extraction tests: opt-in CDN covers never relax detail URL origin."""
import json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
fn=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require(process.argv[1]).extract.toString()))",str(R/'resource/collector.js')],text=True))
url='https://example.test/search';cdn='https://cdn.example.test';other='https://other.example.test'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());n=0
 accepted=[cdn+'/a.jpg',cdn+'/a.webp',cdn+'/a.jpg?w=400',cdn+'/a.jpg?width=2400&height=800'];
 for src in [*accepted,cdn+'/a.jpg?w=0',cdn+'/a.jpg?w=8193',cdn+'/a.jpg?w=400&sig=x',cdn+'/a.jpg?w=400&width=800','/a.jpg',cdn+'/a.jpg',cdn+'/a.webp',cdn+'/a.jpg?',cdn+'/a.jpg#',cdn+'/a.jpg?sig=x',cdn+'/a.html',other+'/a.jpg','http://cdn.example.test/a.jpg','https://u:p@cdn.example.test/a.jpg','data:image/png;base64,AA==']:
  for opt in [False,True]:
   for href in ['/detail',cdn+'/detail']:
    page.set_content('<article class=card><h2>A</h2><a>A</a><img></article>');rule={'card':'.card','title':'h2','link':'a','cover':'img'}
    if opt:rule['coverOrigins']=[cdn]
    rows=page.evaluate('''({fn,url,rule,src,href})=>{document.querySelector('img').setAttribute('src',src);document.querySelector('a').setAttribute('href',href);return new Function('location','return ('+fn+')')(new URL(url))(url,rule)}''',{'fn':fn,'url':url,'rule':rule,'src':src,'href':href})
    want=[] if href!='/detail' else ['https://example.test/a.jpg' if src=='/a.jpg' else src if opt and src in accepted else None]
    assert [r['cover'] for r in rows]==want,(src,opt,href,rows,want);n+=1;print('PASS',n,src,opt,href)
 print('TOTAL',n,'PASS');b.close()
