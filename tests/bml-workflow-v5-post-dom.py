"""Actual native browser navigation and POST body, intercepted fixture only."""
from pathlib import Path
from urllib.parse import parse_qs, quote
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
entry='https://localhost/'
action=entry+'query'
source=(root/'resource/collector.js').read_text()
selector='body > form:nth-of-type(1) > input:nth-of-type(1)'
n=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000)
 good='<form method=post action="/query"><input type=search name=q><button>Search</button></form>'
 state={'markup':good,'posts':[],'requests':[],'redirect':None}
 def handler(route):
  req=route.request;state['requests'].append((req.method,req.url))
  if req.url==entry and req.method=='GET':return route.fulfill(content_type='text/html; charset=utf-8',body=state['markup'])
  if req.url==action and req.method=='POST':
   state['posts'].append((req.post_data,req.headers.get('content-type')))
   q=parse_qs(req.post_data,keep_blank_values=True)['q'][0]
   return route.fulfill(status=303,headers={'location':state['redirect'] or entry+'search?q='+quote(q,safe="~!*'()")})
  if req.url.startswith(entry+'search?') and req.method=='GET':return route.fulfill(content_type='text/html; charset=utf-8',body='<main><article><a href="/a">A</a></article><article><a href="/b">B</a></article></main>')
  return route.abort()
 page.route('**/*',handler)
 def ck(ok,label):
  global n
  assert ok,label;n+=1;print('PASS',n,label,flush=True)
 def prepare(markup):
  state.update(markup=markup,posts=[],requests=[],redirect=None);page.goto(entry);page.add_script_tag(content=source)
 def submit(q='garden',dest=None,act=action,sel=selector):
  dest=dest or entry+'search?q='+quote(q,safe="~!*'()")
  return page.evaluate('''([entry,sel,q,dest,act])=>{try{return {receipt:ResourceCollector.submitWorkflowGetForm(entry,sel,'q',q,dest,act)}}catch(e){return {error:e.message}}}''',[entry,sel,q,dest,act])
 for q in ['garden','landscape design','园林设计','a&b+c=1']:
  prepare(good);dest=entry+'search?q='+quote(q,safe="~!*'()")
  r=submit(q,dest);page.wait_for_url(dest);page.wait_for_load_state()
  ck(r['receipt']['status']=='native-post-dispatched' and len(state['posts'])==1 and parse_qs(state['posts'][0][0])=={'q':[q]} and state['posts'][0][1].startswith('application/x-www-form-urlencoded') and ('GET',dest) in state['requests'],'native POST and exact redirected GET result: '+q)
 for label,markup in [('GET method',good.replace('method=post','method=get')),('wrong action',good.replace('/query','/other')),('cross-origin action',good.replace('/query','https://other.example/query')),('hidden token',good.replace('<button>','<input type=hidden name=csrf value=secret><button>')),('file input',good.replace('<button>','<input type=file name=photo><button>')),('multipart',good.replace('method=post','method=post enctype=multipart/form-data')),('unknown enctype',good.replace('method=post','method=post enctype=bad')),('extra field',good.replace('<button>','<input name=extra><button>')),('submit override',good.replace('<button>','<button formmethod=get>')),('busy',good+'<div aria-busy=true></div>'),('modal',good+'<dialog open></dialog>'),('disabled',good.replace('type=search','type=search disabled')),('target',good.replace('method=post','method=post target=_blank')),('password',good.replace('<button>','<input type=password name=pass><button>'))]:
  prepare(markup);r=submit();ck('error' in r and not state['posts'] and page.url==entry,label+' rejected before dispatch')
 for label,act,dest in [('cross-origin plan','https://other.example/query',None),('sensitive action',entry+'delete',None),('action query',action+'?x=1',None),('wrong result query',action,entry+'search?q=wrong'),('duplicate result query',action,entry+'search?q=garden&q=garden')]:
  prepare(good);r=submit(act=act,dest=dest);ck('error' in r and not state['posts'],label+' rejected')
 b.close()
print('TOTAL',n,'PASS; actual Chromium request body/303 navigation; all requests intercepted; no real provider traffic')
