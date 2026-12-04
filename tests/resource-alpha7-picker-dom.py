from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'resource'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<article class="a"><h2>A</h2><a href="/a">A</a></article><article class="a"><h2>B</h2><a href="/b">B</a></article><div class="outside">Outside</div>');page.add_script_tag(content=(root/'collector.js').read_text());page.evaluate('''()=>{window.clicks=0;document.querySelector('a').addEventListener('click',e=>{clicks++;e.preventDefault()});window.ctx={href:'https://example.org/search?q=a'}}''')
 def start(selectors,ms=3000):
  page.evaluate('''([sels,ms])=>{window.result=null;window.err=null;Promise.resolve().then(()=>new Function('location','return ('+ResourceCollector.pickCandidate.toString()+')')(ctx)(ctx.href,sels,ms)).then(r=>window.result=r,e=>window.err=e.message)}''',[selectors,ms])
 def result():
  page.wait_for_function('window.result!==null');return page.evaluate('result')
 def clean():assert page.locator('[data-jingsou-resource-picker]').count()==0
 start(['article.a']);page.wait_for_selector('[data-jingsou-resource-picker]');page.locator('article a').first.click();assert result()=={'status':'selected','index':0};assert page.evaluate('clicks')==0;clean()
 start(['article.a']);page.wait_for_selector('[data-jingsou-resource-picker]');page.keyboard.press('Escape');assert result()=={'status':'cancelled'};clean()
 start(['article.a'],150);assert result()=={'status':'timeout'};clean()
 start(['article.a']);page.wait_for_selector('[data-jingsou-resource-picker]');page.evaluate("ctx.href='https://example.org/changed'");assert result()=={'status':'context-changed'};clean()
 start(['article.a','article.a']);page.wait_for_function('window.err!==null');clean()
 print('11 picker checks PASS (trusted Chromium clicks; simulated page URL, no extension host)');b.close()
