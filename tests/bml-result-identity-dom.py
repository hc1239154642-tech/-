#!/usr/bin/env python3
"""Real Chromium DOM, production parser, no live provider calls."""
from pathlib import Path
import os, html
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
bg=Path(os.environ.get('JINGSOU_TEST_SOURCE',root/'background.js')).read_text()
collector=bg[bg.index('async function collectImagesFromTab('):bg.index('// P1/P0 diagnostic snapshot')]
rule={'parser':'saucenao','itemSelector':'.resulttable'}
base='https://saucenao.com/search.php?db=999'
def card(image,source='https://publisher.example/item',original=None):
    return f'<div class="resulttable"><div class="resultimage"><img src="{html.escape(image)}"'+(f' data-original="{html.escape(original)}"' if original else '')+f'></div><div class="resultcontent"><div class="resulttitle"><a href="{html.escape(source)}">Result</a></div></div></div>'
js=r'''async ([src,rule,url,engine])=>{globalThis.JingSouResultRules={[engine]:rule};const loc=new URL(url);const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});const run=new Function('executePageScript','executeReadAfterNavigation','location','document',src+'\nreturn collectImagesFromTab;')(async(_t,_c,s)=>[{result:await s.func(...s.args)}],async(_t,f)=>f(),loc,doc);return run(1,{id:engine,name:engine},{primeScroll:false,expectedUrl:url});}'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort())
    def run(cards,engine='saucenao',url=base,r=rule):
        page.set_content(f'<base href="{url}">'+''.join(cards));return page.evaluate(js,[collector,r,url,engine])
    results=[]
    def check(label,condition):
        results.append(bool(condition));print('PASS' if condition else 'FAIL',label)
    for key in ['source','ref','utm_source','utm_medium','utm_campaign']:
        a='https://cdn.example/a.jpg?'+key+'=1';c=a[:-1]+'2';r=run([card(a),card(c)]);check(key+' distinguishes image identities',len(r)==2)
    a='https://cdn.example/a.jpg?sig=a%20b&x=1';c='https://cdn.example/a.jpg?sig=a+b&x=1';r=run([card(a),card(c)]);check('signature query encoding preserved',len(r)==2)
    a='https://cdn.example/a.jpg?a=1&b=2';c='https://cdn.example/a.jpg?b=2&a=1';r=run([card(a),card(c)]);check('query order preserved',len(r)==2)
    r=run([card(a+'#one'),card(a+'#two')]);check('same image fragments deduplicate',len(r)==1)
    r=run([card('https://u:p@cdn.example/a.jpg')]);check('credential-bearing preview rejected',not r)
    r=run([card(a,'https://u:p@publisher.example/item')]);check('credential-bearing publisher rejected',not r)
    r=run([card(a,original='https://u:p@cdn.example/w?url=https%3A%2F%2Fcdn.example%2Fbig.jpg')]);check('credential wrapper cannot promote nested original',len(r)==1 and r[0]['originalCandidateUrl']=='')
    r=run(['<div class="row item-box"><img src="https://cdn.example/a.jpg"></div>'],'ascii2d','https://ascii2d.net/search/color/abc',{'parser':'ascii2d','itemSelector':'div.row.item-box'});check('Ascii2D image-only row is incomplete',not r)
    b.close();print('TOTAL',sum(results),'/',len(results));raise SystemExit(0 if all(results) else 1)
