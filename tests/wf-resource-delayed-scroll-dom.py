from pathlib import Path
from subprocess import check_output
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
old=check_output(['git','show','38b74c3:resource/collector.js'],cwd=root,text=True)
new=(root/'resource/collector.js').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page();page.set_content('<main></main>')
 js='''async ({src,mode})=>{const module={exports:{}};new Function('module',src)(module);const f=module.exports.extractScrolling;const expected='https://example.test/search?q=oak',location={href:expected};let calls=0,restored=null;const make=n=>{const d=document.createElement('article');d.innerHTML='<h2>Oak '+n+'</h2><a href="/oak/'+n+'">read</a>';document.querySelector('main').append(d)};document.querySelector('main').replaceChildren();make(1);const run=new Function('location','scrollX','scrollY','innerHeight','scrollBy','scrollTo','return ('+f.toString()+')')(location,10,20,400,()=>{calls++;if(calls===2&&mode==='late')setTimeout(()=>make(2),150);if(calls===1&&mode==='drift')setTimeout(()=>location.href='https://example.test/search?q=pine',150);},(x,y)=>restored=[x,y]);try{return {rows:await run(expected,{card:'article',title:'h2',link:'a'},4,100,true),calls,restored}}catch(e){return {error:e.message,calls,restored}}}'''
 r=page.evaluate(js,{'src':old,'mode':'late'});assert len(r['rows']['items'])==1 and r['calls']==2;print('BASELINE delayed second-scroll sample lost')
 page.wait_for_timeout(220)
 r=page.evaluate(js,{'src':new,'mode':'late'});assert len(r['rows']['initial'])==1 and len(r['rows']['items'])==2 and r['restored']==[10,20];print('PASS delayed DOM growth without extra scroll in retry')
 r=page.evaluate(js,{'src':new,'mode':'static'});assert len(r['rows']['items'])==1 and r['calls']==2 and r['restored']==[10,20];print('PASS static bounded termination')
 r=page.evaluate(js,{'src':new,'mode':'drift'});assert '上下文变化' in r['error'] and r['calls']==1 and r['restored'] is None;print('PASS route drift during delayed read is rejected')
 b.close();print('3/3 patched Chromium DOM scenarios PASS; simulated URL and scroll, actual DOM/timers')
