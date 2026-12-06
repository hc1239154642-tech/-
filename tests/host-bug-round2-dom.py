from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
n=0
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):
 s=(root/name).read_text();return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>', '',s,flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900}); page.route('**/*',lambda route:route.abort())
 page.set_content(markup('resource/hub.html'))
 page.evaluate('''()=>{window.fixture={};window.approve=true;window.confirm=()=>approve;Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});Object.defineProperty(crypto,'randomUUID',{value:()=> '11111111-1111-4111-8111-111111111111',configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>true},bookmarks:{getTree:async()=>[{id:'0',title:'浏览器根',children:[{id:'1',title:'新网页',url:'https://example.org/new'}]}]},tabs:{create:async()=>({id:1})}};}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded===true&&!busy',timeout=5000)
 K='resourceHubAlphaV1'
 def import_html(data,encoding='utf-8'):
  page.locator('#file').set_input_files({'name':'test.html','mimeType':'text/html','buffer':data.encode(encoding)})
  page.wait_for_function("!busy && document.querySelector('#file').value === ''",timeout=5000)
 sample='<!DOCTYPE NETSCAPE-Bookmark-file-1><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8"><TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p><DT><H3>设计</H3><DL><p><DT><A HREF="https://example.org/a">庭院</A><DT><H3>子目录</H3><DL><p><DT><A HREF="https://example.org/b">材料</A></DL><p></DL><p></DL><p>'
 import_html(sample)
 ck('已追加 2 条' in page.locator('#status').inner_text(),'001 actual Netscape HTML file picker, 2 valid leaves')
 first=page.evaluate(f'fixture.{K}.tree')
 ck(page.evaluate('ResourceHub.flatten(tree).map(x=>x.path.join("/"))')==['HTML · test.html/设计','HTML · test.html/设计/子目录'],'001 actual nested HTML tree')
 page.click('#all');page.locator('#rules input').first.fill('https://example.org/?q={query}');page.locator('#rules input').first.press('Tab');page.wait_for_function("document.querySelector('#status').textContent.includes('规则已保存')")
 old=page.evaluate(f'fixture.{K}')
 import_html('<meta charset="utf-16"><a href="https://example.org/c">施工图</a>','utf-16')
 new=page.evaluate(f'fixture.{K}')
 ck(new['tree'][:len(old['tree'])]==old['tree'] and new['rules']==old['rules'],'001 UTF-16 appended, exact old IDs and rules preserved')
 page.click('#browser');page.wait_for_function("document.querySelector('#status').textContent.includes('已追加 1 条当前配置书签')")
 new2=page.evaluate(f'fixture.{K}');namespace=page.evaluate('fixture.resourceBrowserSourceNamespaceV1');ck(new2['tree'][:len(new['tree'])]==new['tree'] and new2['rules']==new['rules'] and all(x.get('sourceNamespace')==namespace for x in new2['tree'] if x.get('title')=='浏览器书签'),'010 browser bookmark import is non-destructive and profile-scoped')
 page.evaluate('approve=false');import_html('<a href="https://example.org/refused">cancel</a>');ck(page.evaluate(f'fixture.{K}')==new2,'001 cancelled import no mutation')
 page.evaluate('approve=true');import_html('<script>window.executed=true</script><img src="https://example.org/pixel"><a href="javascript:alert(1)">unsafe</a>');ck('导入失败' in page.locator('#status').inner_text() and page.evaluate('window.executed===undefined') and page.evaluate(f'fixture.{K}')==new2,'001 inert HTML, unsafe-only file refused and old state preserved')
 page2=b.new_page(viewport={'width':1440,'height':900});page2.route('**/*',lambda route:route.abort());page2.set_content(markup('gallery.html'))
 for f in re.findall(r'<link[^>]*href="([^"?]+\.css)"',(root/'gallery.html').read_text()):page2.add_style_tag(content=(root/f).read_text())
 page2.evaluate('document.querySelector("#galleryLiveKeywordBar").hidden=false');page2.evaluate('''()=>{const select=document.querySelector('#searchFeedbackIntent');const o=document.createElement('option');o.textContent='构造细节 · 木质百叶窗';select.append(o)}''')
 height=page2.locator('#galleryLiveKeywordBar').bounding_box()['height'];coords=[x.bounding_box()['y'] for x in page2.locator('#galleryLiveKeywordBar .gallery-live-keyword-controls').all()]
 ck(abs(coords[0]-coords[1])<3,'007 wide layout one row (actual DOM/CSS)')
 page2.locator('.gallery-feedback-details summary').click();ck(page2.locator('#intentLearningUseful').is_visible(),'007 expandable learning controls preserved')
 page2.locator('.gallery-feedback-details summary').click();page2.set_viewport_size({'width':1000,'height':900});coords2=[x.bounding_box()['y'] for x in page2.locator('#galleryLiveKeywordBar .gallery-live-keyword-controls').all()];ck(coords2[1]>coords2[0],'007 narrow layout wraps, no hidden controls')
 print('Wide compact toolbar measured:',height,'CSS px (local browser; no extension load)')
 b.close();print(f'TOTAL {n} DOM checks PASS; mock extension APIs, local markup/CSS only')
