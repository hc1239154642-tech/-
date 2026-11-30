from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; n=0
entry='https://workflow-fixture.example/'
next_url=entry+'search?q=garden'
selector='body > form:nth-of-type(1) > input:nth-of-type(1)'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.set_default_timeout(5000)
 def run(markup,sel=selector,q='garden',dest=next_url,page_param=None):
  page.set_content('<base href="'+entry+'">'+markup)
  page.add_script_tag(content=(root/'resource/collector.js').read_text())
  return page.evaluate('''([entry,sel,q,dest,pageParam])=>{let calls=0,fields=null;const original=HTMLFormElement.prototype.submit;HTMLFormElement.prototype.submit=function(){calls++;fields=Array.from(new FormData(this).entries())};try{const f=new Function('location','return ('+ResourceCollector.submitWorkflowGetForm.toString()+')')({href:entry});let result=null,error=null;try{result=f(entry,sel,'q',q,dest,null,pageParam)}catch(e){error=e.message}return {calls,fields,result,error}}finally{HTMLFormElement.prototype.submit=original}}''',[entry,sel,q,dest,page_param])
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
 paged=good.replace('<button>','<input type=hidden name=page value=1><button>')
 destination=entry+'search?q=garden&page=1'
 r=run(paged,dest=destination,page_param='page')
 ck(r['calls']==1 and r['fields']==[['q','garden'],['page','1']],'reviewed fixed page field reaches native GET')
 for label,markup,dest in [
 ('changed page value',paged.replace('value=1','value=2'),destination),
 ('duplicate page',paged.replace('<button>','<input type=hidden name=page value=1><button>'),destination),
 ('unknown extra field',paged.replace('<button>','<input type=hidden name=token value=1><button>'),destination),
 ('different query order',paged,entry+'search?page=1&q=garden'),
 ('direction field',paged.replace('name=q','name=q dirname=direction'),destination),
 ('disabled page field',paged.replace('name=page','disabled name=page'),destination)]:
  r=run(markup,dest=dest,page_param='page');ck(r['calls']==0 and r['error'],label+' refused before submit')
 page.set_content('<base href="'+entry+'"><a rel=next href="/search?q=garden&page=2">Next</a>')
 page.add_script_tag(content=(root/'resource/collector.js').read_text())
 check_link=lambda:page.evaluate('''([current,next])=>new Function('location','return ('+ResourceCollector.verifyNextPageLink.toString()+')')({href:current})(current,next,'a[rel=next]')''',[destination,entry+'search?q=garden&page=2'])
 ck(check_link(),'exact visible next link is accepted')
 page.evaluate("document.querySelector('a').href='/search?q=other&page=2'")
 ck(not check_link(),'wrong keyword link is rejected')
 page.evaluate("document.querySelector('a').href='/search?q=garden&page=2';document.body.append(document.querySelector('a').cloneNode(true))")
 ck(not check_link(),'ambiguous next links are rejected')
 details='body > details:nth-of-type(1)'
 hidden_selector=details+' > form:nth-of-type(1) > input:nth-of-type(1)'
 def try_disclosure(markup,target=hidden_selector):
  page.set_content('<base href="'+entry+'">'+markup)
  page.add_script_tag(content=(root/'resource/collector.js').read_text())
  return page.evaluate('''([u,details,target])=>{
   const f=new Function('location','return ('+ResourceCollector.openWorkflowSearchDetails.toString()+')')({href:u});
   return f(u,details,target);
  }''',[entry,details,target])
 markup='<details><summary>Search options</summary>'+good+'</details>'
 ck(try_disclosure(markup),'native disclosure exposes the declared form')
 ck(not try_disclosure(markup.replace('<details>','<details open>')),'unexpected initially open disclosure rejected')
 ck(not try_disclosure(markup,selector),'unrelated form rejected')
 ck(run(markup,hidden_selector)['calls']==0,'closed disclosure cannot submit directly')
 b.close()
print('TOTAL',n,'PASS; offline Chromium DOM; URL and native submission boundary simulated; no network navigation')
