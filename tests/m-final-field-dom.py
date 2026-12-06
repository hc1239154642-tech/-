"""Actual field writes in offline Chromium; no native extension claim."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
fn=subprocess.check_output(['node','-e',"console.log(require('./resource/scoped-learning').scopedField.toString())"],cwd=R,text=True).strip();u='https://example.test/search';token='00000000-0000-4000-8000-000000000001';n=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<main><div id="host"></div></main>');page.evaluate('''({fn,u})=>{window.trial=new Function('location','return ('+fn+')')(new URL(u));const sr=document.querySelector('#host').attachShadow({mode:'open'});sr.innerHTML='<input type="search" aria-label="Search"><select aria-label="Category"><option value="a">A</option><option value="b">B</option></select><input type="checkbox" aria-label="Landscape">';window.events=[];for(const node of sr.children)for(const kind of ['input','change'])node.addEventListener(kind,()=>events.push([node.localName,kind]));}''',{'fn':fn,'u':u});prefix='body > main:nth-of-type(1) > div:nth-of-type(1) >>> ';txt=prefix+'input:nth-of-type(1)';sel=prefix+'select:nth-of-type(1)';check=prefix+'input:nth-of-type(2)';t={'tag':'input','type':'search','role':None};s={'tag':'select','type':None,'role':None};c={'tag':'input','type':'checkbox','role':None}
 def run(selector,phase,ctrl,value,tok=token):return page.evaluate('([u,s,p,t,c,v])=>trial(u,s,p,t,"field",c,v).state',[u,selector,phase,tok,ctrl,value])
 def ck(label,ok):
  global n
  n+=1;print('PASS' if ok else 'FAIL',n,label,flush=True);assert ok
 for selector,ctrl,value in [(txt,t,'garden'),(sel,s,'b'),(check,c,True)]:
  ck('inspect '+ctrl['tag']+str(ctrl['type']),run(selector,'inspect',ctrl,value)=='ready');ck('actual field setter and readback',run(selector,'click',ctrl,value)=='dispatched' and run(selector,'after',ctrl,value)=='field-observed');ck('one-shot nonce cannot replay',run(selector,'click',ctrl,value)=='blocked')
 ck('exactly one input/change event pair per control',page.evaluate('events.length===6'));ck('real values',page.evaluate('''()=>{const sr=document.querySelector('#host').shadowRoot;return sr.querySelector('input').value==='garden'&&sr.querySelector('select').value==='b'&&sr.querySelector('input[type=checkbox]').checked}'''))
 ck('disabled option or unknown value rejected',run(sel,'inspect',s,'missing')=='blocked');page.evaluate('document.querySelector("#host").shadowRoot.querySelector("option[value=b]").disabled=true');ck('disabled selected option rejected',run(sel,'inspect',s,'b')=='blocked');
 page.evaluate('''()=>{const sr=document.querySelector('#host').shadowRoot,n=sr.querySelector('input[type=search]');n.addEventListener('change',()=>n.value='reset');}''');ck('reset field not accepted after dispatch',run(txt,'inspect',t,'other')=='ready' and run(txt,'click',t,'other')=='dispatched' and run(txt,'after',t,'other')=='not-observed');
 ck('inspect before replacement',run(txt,'inspect',t,'safe')=='ready');page.evaluate('''()=>{const n=document.querySelector('#host').shadowRoot.querySelector('input[type=search]');n.replaceWith(n.cloneNode())}''');ck('same path replacement refused',run(txt,'click',t,'safe')=='blocked');
 page.evaluate('''()=>{const sr=document.querySelector('#host').shadowRoot,n=sr.querySelector('input[type=search]');sr.append(n.cloneNode())}''');ck('two structurally matching controls are ambiguous',run(txt,'inspect',t,'safe')=='blocked');page.evaluate('''()=>{const sr=document.querySelector('#host').shadowRoot;sr.lastChild.remove();sr.querySelector('input[type=search]').name='password'}''');ck('sensitive field name rejected',run(txt,'inspect',t,'safe')=='blocked');b.close()
print('TOTAL',n,'PASS')
