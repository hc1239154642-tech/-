from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'resource'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<article class="card"><h2>A</h2><a href="/a">A</a><img src="/a.png" width="30" height="30"></article><article class="card sponsor"><h2>Ad</h2><a href="/ad">Ad</a><img src="/ad.png" width="30" height="30"></article><article class="card"><h2>B</h2><a href="/b">B</a><img src="/b.png" width="30" height="30"></article>');page.add_script_tag(content=(root/'collector.js').read_text());page.evaluate("window.ctx={href:'https://example.org/search?q=a'};window.r={card:'.card',title:'h2',link:'a',cover:'img'}")
 def pick(field,locator):
  page.evaluate('''field=>{window.result=null;new Function('location','return ('+ResourceCollector.pickCandidate.toString()+')')(ctx)(ctx.href,['.card'],3000,field).then(r=>window.result=r)}''',field)
  page.locator(locator).first.click();page.wait_for_function('result!==null');return page.evaluate('result')
 assert pick('cover','article img')['selector']=='img'
 assert pick('exclude','.sponsor h2')['selector']=='.sponsor'
 assert page.locator('[data-jingsou-resource-picker]').count()==0
 page.evaluate("r.exclude='.sponsor'")
 assert page.evaluate("ResourceCollector.rule(r).exclude")=='.sponsor'
 assert page.evaluate("Object.hasOwn(ResourceCollector.rule({...r,exclude:''}),'exclude')")==False
 assert page.evaluate("(()=>{try{ResourceCollector.validateSelectors({...r,exclude:'['},document);return false}catch{return true}})()")
 assert page.evaluate("new Function('location','return ('+ResourceCollector.extract.toString()+')')(ctx)(ctx.href,r).map(x=>x.title)")==['A','B']
 d=page.evaluate("new Function('location','return ('+ResourceCollector.diagnose.toString()+')')(ctx)(ctx.href,r)");assert d['cards']==2 and d['excluded']==1 and d['status']=='structure-ok'
 assert page.evaluate("new Function('location','scrollX','scrollY','scrollBy','scrollTo','return ('+ResourceCollector.extractScrolling.toString()+')')(ctx,0,0,()=>{},()=>{})(ctx.href,r,1,100).then(x=>x.map(y=>y.title))")==['A','B']
 page.evaluate("r.exclude='.card'");assert page.evaluate("new Function('location','return ('+ResourceCollector.diagnose.toString()+')')(ctx)(ctx.href,r).status")== 'unknown-empty'
 print('10 exclusion and cover checks PASS');b.close()
