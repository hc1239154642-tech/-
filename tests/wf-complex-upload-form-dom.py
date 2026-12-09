"""Offline Chromium: actual File/DataTransfer and form ownership; no form submitted."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
source=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).customUploadInput.toString())",os.environ.get('COLLECTOR',str(R/'resource/collector.js'))],text=True)
url='https://example.test/search'
base='<form id="f" method="post" enctype="multipart/form-data" action="https://example.test/find"><input id="file" name="image" type="file" accept="image/*"></form>'
# All actions use synthetic DOM and local data URI. No network navigation.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort()); n=0;fail=[]
 def run(label,html,pre='',after='',expect=(1,1,True)):
  global n
  page.set_content(html)
  actual=page.evaluate('''async ([src,url,pre,after])=>{let inputs=0,changes=0;const el=document.querySelector('#file');el.addEventListener('input',()=>{inputs++;new Function(after)()});el.addEventListener('change',()=>changes++);const f=async(...args)=>{const res=await window.fetch(...args);new Function(pre)();return res};const run=new Function('location','fetch','return ('+src+')')(new URL(url),f);const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;const result=await run(url,'#file',canvas.toDataURL());return [inputs,changes,result===''];}''',[source,url,pre,after])
  n+=1;ok=tuple(actual)==expect;print('PASS' if ok else 'FAIL',n,label,actual,'expected',expect,flush=True)
  if not ok:fail.append(label)
 complex=base.replace('</form>','<input id=token type=hidden name=csrf value=example><input id=q name=q value=park><select id=mode name=mode><option>image</option><option>text</option></select><input id=flag name=flag type=checkbox checked><button type=submit>Search</button><input id=extra type=file name=extra></form>')
 run('stable complex form',complex)
 run('stable external auxiliary control',complex+'<input form=f name=language value=en>')
 mutations={
 'hidden token':"document.querySelector('#token').value='changed'",
 'text':"document.querySelector('#q').value='changed'",
 'select':"document.querySelector('#mode').selectedIndex=1",
 'check':"document.querySelector('#flag').checked=false",
 'disabled':"document.querySelector('#q').disabled=true",
 'name':"document.querySelector('#q').name='other'",
 'replacement':"const q=document.querySelector('#q');q.replaceWith(q.cloneNode(true))",
 'new control':"document.querySelector('#f').insertAdjacentHTML('beforeend','<input name=extra>')",
 'remove control':"document.querySelector('#token').remove()",
 'submit override':"document.querySelector('button').setAttribute('formaction','https://other.test/upload')",
 'other file':"const d=new DataTransfer();d.items.add(new File(['x'],'x.png',{type:'image/png'}));document.querySelector('#extra').files=d.files",
 }
 for label,code in mutations.items():
  run('before '+label,complex,pre=code,expect=(0,0,False))
  run('after '+label,complex,after=code,expect=(1,0,False))
 for override in ['formaction="https://other.test/upload"','formtarget=_blank','formmethod=get','formenctype=text/plain','formnovalidate']:
  run('initial override '+override,complex.replace('<button type=submit>',f'<button type=submit {override}>'),expect=(0,0,False))
 run('password control',complex.replace('id=q name=q','id=q type=password name=q'),expect=(0,0,False))
 run('bounded controls',complex.replace('</form>','<input name=x>'*65+'</form>'),expect=(0,0,False))
 b.close()
print('TOTAL',n-len(fail),'/',n,flush=True)
assert not fail,fail
