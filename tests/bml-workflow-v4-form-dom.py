from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; n=0
entry='https://workflow-fixture.example/'
next_url=entry+'search?q=garden'
selector='body > form:nth-of-type(1) > input:nth-of-type(1)'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.set_default_timeout(5000)
 def run(markup,sel=selector,q='garden',dest=next_url):
  page.set_content('<base href="'+entry+'">'+markup)
  page.add_script_tag(content=(root/'resource/collector.js').read_text())
  return page.evaluate('''([entry,sel,q,dest])=>{let calls=0,fields=null;const original=HTMLFormElement.prototype.submit;HTMLFormElement.prototype.submit=function(){calls++;fields=Array.from(new FormData(this).entries())};try{const f=new Function('location','return ('+ResourceCollector.submitWorkflowGetForm.toString()+')')({href:entry});let result=null,error=null;try{result=f(entry,sel,'q',q,dest)}catch(e){error=e.message}return {calls,fields,result,error}}finally{HTMLFormElement.prototype.submit=original}}''',[entry,sel,q,dest])
 def ck(ok,name):
  global n
  assert ok,name
  n+=1;print('PASS',n,name,flush=True)
 good='<form action="/search"><input type=search name=q><button>Search</button></form>'
 r=run(good);ck(r['calls']==1 and r['fields']==[['q','garden']] and r['result']['status']=='native-get-dispatched','unique search input fills and reaches native submit boundary (stubbed navigation)')
 r=run(good,'body > form:nth-of-type(1)');ck(r['calls']==1,'learned form selector also resolves one search input')
 for label,markup in [
 ('POST',good.replace('<form ','<form method=post ')),('invalid method',good.replace('<form ','<form method=unknown ')),('cross origin',good.replace('/search','https://other.example/search')),('changed path',good.replace('/search','/other')),('hidden field',good.replace('<button>','<input type=hidden name=token value=abc><button>')),('password field',good.replace('<button>','<input type=password name=pass><button>')),('named button',good.replace('<button>','<button name=submit>')),('form action override',good.replace('<button>','<button formaction=/other>')),('disabled',good.replace('type=search','disabled type=search')),('readonly',good.replace('type=search','readonly type=search')),('hidden',good.replace('type=search','hidden type=search')),('target',good.replace('<form ','<form target=_blank ')),('busy',good+'<div aria-busy=true></div>'),('modal',good+'<dialog open></dialog>'),('wrong name',good.replace('name=q','name=x')),('max length',good.replace('type=search','maxlength=2 type=search')),('pattern',good.replace('type=search','pattern="[0-9]+" type=search'))]:
  r=run(markup);ck(r['calls']==0 and r['error'],label+' rejected before native submit')
 r=run(good,q='two words',dest=entry+'search?q=two%20words');ck(r['calls']==0 and r['error'],'encoding mismatch fails before submit')
 b.close()
print('TOTAL',n,'PASS; offline Chromium DOM; URL and native submission boundary simulated; no network navigation')
