from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'resource'
s=(root/'hub.js').read_text();fn=s[s.index('async function readResultTab('):s.index('async function pageTab(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<p>fixture</p>')
 for f in ['core.js','collector.js']:page.add_script_tag(content=(root/f).read_text())
 for mode in ['empty','excluded','review','bad','changed','noid','valid']:
  result=page.evaluate('''async ([src,mode])=>{const url='https://example.org/search?q=book';let calls=0;const chrome={tabs:{get:async()=>({id:1,url,status:'complete'})},scripting:{executeScript:async o=>{let result,documentId=mode==='noid'?undefined:'doc';if(o.func===ResourceCollector.extract)result=mode==='valid'?[{title:'Book',url:'https://example.org/book'}]:[];else if(o.func===ResourceCollector.diagnose){calls++;result=mode==='bad'?{cards:-1}:{cards:mode==='review'?2:0,excluded:mode==='excluded'?2:0,status:mode==='review'?'needs-review':'unknown-empty'};if(mode==='changed')documentId='changed';}else result=url;return [{frameId:0,documentId,result}]}}};try{const f=new Function('chrome','return ('+src+')')(chrome);return {items:await f({id:1},url,{card:'.card'},false),calls}}catch(e){return {error:e.message,calls}}}''',[fn,mode])
  if mode=='valid':assert len(result['items'])==1 and result['calls']==0
  else:
   assert ('采集文档已变化' if mode=='noid' else '没有可验证资源') in result['error']
   if mode=='noid':assert result['calls']==0
   elif mode in ['bad','changed']:assert '无法可靠读取' in result['error'] and result['calls']==1
   elif mode=='review':assert '字段异常需复核' in result['error']
   elif mode=='excluded':assert '已排除 2' in result['error']
   else:assert '原因未确认' in result['error']
 print('7 automatic empty-result diagnosis checks PASS (mock Chrome APIs)');b.close()
