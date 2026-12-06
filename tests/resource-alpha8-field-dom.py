from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'resource'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<article class="a"><h2>A</h2><a href="/a">A</a><span class="author">X</span></article><article class="a"><h2>B</h2><a href="/b">B</a><span class="author">Y</span></article>');page.add_script_tag(content=(root/'collector.js').read_text());page.evaluate("window.ctx={href:'https://example.org/search?q=a'}")
 def pick(field,locator):
  page.evaluate('''field=>{window.result=null;new Function('location','return ('+ResourceCollector.pickCandidate.toString()+')')(ctx)(ctx.href,['article.a'],3000,field).then(r=>window.result=r)}''',field)
  page.locator(locator).first.click();page.wait_for_function('result!==null');r=page.evaluate('result');assert r['status']=='selected';assert page.locator('[data-jingsou-resource-picker]').count()==0;return r['selector']
 assert pick('title','h2')=='h2';assert pick('link','a')=='a';assert pick('author','.author')=='span.author'
 def diag():return page.evaluate('''()=>new Function('location','return ('+ResourceCollector.diagnose.toString()+')')(ctx)(ctx.href,{card:'article.a',title:'h2',link:'a',metadata:{author:'.author'}})''')
 assert diag()['status']=='structure-ok'
 page.locator('article h2').last.evaluate('(e)=>e.remove()');assert diag()['fields']['title']['missing']==1
 page.locator('article a').last.evaluate("e=>e.href='https://other.org/b'");assert diag()['fields']['link']['invalid']==1
 page.locator('article').first.evaluate("e=>e.insertAdjacentHTML('beforeend','<h2>extra</h2>')");assert diag()['fields']['title']['ambiguous']==1
 page.locator('article').evaluate_all('(es)=>es.forEach(e=>e.remove())');assert diag()['status']=='unknown-empty'
 print('11 field picker and diagnosis assertions PASS');b.close()
