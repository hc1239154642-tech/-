"""Real Chromium DOM and FormData; native submission and location replaced by test doubles."""
from pathlib import Path
from urllib.parse import quote
from itertools import product
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
entry='https://workflow-fixture.example/'
action=entry+'query'
selector='body > form:nth-of-type(1) > input:nth-of-type(1)'
source=(root/'resource/collector.js').read_text()
n=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000)
 good='<form method=post action="/query"><input type=search name=q><button>Search</button></form>'
 def run(markup=good,q='garden',dest=None,act=action,sel=selector,page_param=None):
  dest=dest or entry+'search?q='+quote(q,safe="~!*'()")
  page.set_content('<base href="'+entry+'">'+markup);page.add_script_tag(content=source)
  return page.evaluate('''([entry,sel,q,dest,act,pageParam])=>{let calls=0,fields=null,method=null,action=null;const original=HTMLFormElement.prototype.submit;HTMLFormElement.prototype.submit=function(){calls++;fields=Array.from(new FormData(this).entries());method=this.method;action=this.action};try{const f=new Function('location','return ('+ResourceCollector.submitWorkflowGetForm.toString()+')')({href:entry});let result=null,error=null;try{result=f(entry,sel,'q',q,dest,act,pageParam)}catch(e){error=e.message}return {calls,fields,method,action,result,error}}finally{HTMLFormElement.prototype.submit=original}}''',[entry,sel,q,dest,act,page_param])
 def ck(ok,label):
  global n
  assert ok,label;n+=1;print('PASS',n,label,flush=True)
 for q in ['garden','landscape design','园林设计','a&b+c=1']:
  r=run(q=q);ck(r['calls']==1 and r['method']=='post' and r['action']==action and r['fields']==[['q',q]] and r['result']['status']=='native-post-dispatched','exact form data: '+q)
 for label,markup in [('GET method',good.replace('method=post','method=get')),('wrong action',good.replace('/query','/other')),('cross-origin action',good.replace('/query','https://other.example/query')),('hidden token',good.replace('<button>','<input type=hidden name=csrf value=secret><button>')),('file input',good.replace('<button>','<input type=file name=photo><button>')),('multipart',good.replace('method=post','method=post enctype=multipart/form-data')),('unknown enctype',good.replace('method=post','method=post enctype=bad')),('extra field',good.replace('<button>','<input name=extra><button>')),('submit override',good.replace('<button>','<button formmethod=get>')),('busy',good+'<div aria-busy=true></div>'),('modal',good+'<dialog open></dialog>'),('disabled',good.replace('type=search','type=search disabled')),('target',good.replace('method=post','method=post target=_blank')),('password',good.replace('<button>','<input type=password name=pass><button>'))]:
  r=run(markup);ck(r['calls']==0 and r['error'],label+' rejected before dispatch')
 for label,act,dest in [('cross-origin plan','https://other.example/query',None),('sensitive action',entry+'delete',None),('action query',action+'?x=1',None),('wrong result query',action,entry+'search?q=wrong'),('duplicate result query',action,entry+'search?q=garden&q=garden')]:
  r=run(act=act,dest=dest);ck(r['calls']==0 and r['error'],label+' rejected')
 # POST pagination is a redirect contract, never an extra submitted input.
 for q in ['garden','landscape design','园林设计','a&b+c=1']:
  r=run(q=q,dest=entry+'search?q='+quote(q,safe="~!*'()")+'&page=1',page_param='page')
  ck(r['calls']==1 and r['fields']==[['q',q]] and r['result']['status']=='native-post-dispatched','POST redirect page; only keyword submitted: '+q)
 for label,dest,param,markup in [
  ('extra hidden page field',entry+'search?q=garden&page=1','page',good.replace('<button>','<input type=hidden name=page value=1><button>')),
  ('missing page',entry+'search?q=garden','page',good),
  ('duplicate page',entry+'search?q=garden&page=1&page=2','page',good),
  ('duplicate keyword',entry+'search?q=garden&q=garden&page=1','page',good),
  ('non-numeric page',entry+'search?q=garden&page=next','page',good),
  ('noncanonical page',entry+'search?q=garden&page=01','page',good),
  ('unreviewed extra query',entry+'search?q=garden&page=1&extra=1','page',good),
  ('sensitive page parameter',entry+'search?q=garden&token=1','token',good),
  ('wrong keyword',entry+'search?q=other&page=1','page',good),
  ('page equals keyword',entry+'search?q=garden&page=1','q',good),
  ('page not configured',entry+'search?q=garden&page=1',None,good)]:
  r=run(markup,dest=dest,page_param=param);ck(r['calls']==0 and r['error'],label+' rejected before POST')
 # Exhaustive Cartesian product over six independent boundary conditions.
 for post,right,field,encoding,visible,extra in product([False,True],repeat=6):
  html='<form method='+('post' if post else 'get')+' action='+('/query' if right else '/wrong')+('' if encoding else ' enctype=multipart/form-data')+'><input type=search name='+('q' if field else 'x')+('' if visible else ' hidden')+'>'+('' if extra else '<input type=hidden name=csrf>')+'<button>Search</button></form>'
  r=run(html);ok=all((post,right,field,encoding,visible,extra));ck((r['calls']==1 and not r['error']) if ok else (r['calls']==0 and bool(r['error'])),'matrix '+''.join('1' if x else '0' for x in (post,right,field,encoding,visible,extra)))
 b.close()
print('TOTAL',n,'PASS; actual DOM and FormData; native navigation mocked')
