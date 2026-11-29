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
 run('plain JS picker','<input id=file type=file accept=image/*>')
 run('same origin multipart',base)
 run('external owner','<form id=f action="https://example.test/find" method=post></form><input id=file form=f type=file name=image accept=image/*>')
 for action in ['https://other.test/find','https://u:p@example.test/find','https://example.test/account','https://example.test/%6cogout','https://example.test/find#fragment','javascript:void(0)','http://example.test/find']:
  run('blocked action '+action,base.replace('https://example.test/find',action),expect=(0,0,False))
 for target in ['_blank','another','_parent']:
  run('blocked target '+target,base.replace('method="post"',f'target="{target}" method="post"'),expect=(0,0,False))
 run('inherited base target','<base target=_blank>'+base,expect=(0,0,False))
 run('explicit self overrides base','<base target=_blank>'+base.replace('method="post"','target=_self method="post"'))
 mutations={
 'cross origin':"document.querySelector('#f').action='https://other.test/find'",
 'same origin different path':"document.querySelector('#f').action='https://example.test/other'",
 'method':"document.querySelector('#f').method='get'",
 'encoding':"document.querySelector('#f').enctype='text/plain'",
 'target':"document.querySelector('#f').target='_blank'",
 'input name':"document.querySelector('#file').name='other'",
 'input accept':"document.querySelector('#file').accept='image/png'",
 'multiple':"document.querySelector('#file').multiple=true",
 'external owner':"document.body.insertAdjacentHTML('beforeend','<form id=g action=https://example.test/find method=post></form>');document.querySelector('#file').setAttribute('form','g')",
 'replacement owner':"const f=document.querySelector('#f'), i=document.querySelector('#file'), n=f.cloneNode(false);f.replaceWith(n);n.append(i)",
 }
 for label,code in mutations.items():
  run('before '+label,base,pre=code,expect=(0,0,False))
  run('after '+label,base,after=code,expect=(1,0,False))
 run('same metadata substituted file',base,after="const i=document.querySelector('#file'),f=i.files[0],d=new DataTransfer();d.items.add(new File([new Uint8Array(f.size)],f.name,{type:f.type}));i.files=d.files",expect=(1,0,False))
 # Exhaustive cross product, combining stable/changed transport with before/after boundary.
 for action in ['https://example.test/find','https://other.test/find']:
  for method in ['post','get']:
   for target in ['_self','_blank']:
    for drift in [False,True]:
     html=base.replace('https://example.test/find',action).replace('method="post"',f'method="{method}" target="{target}"')
     allowed=action== 'https://example.test/find' and target=='_self'
     run(f'combination {action} {method} {target} {drift}',html,after=mutations['input name'] if drift else '',expect=(int(allowed),int(allowed and not drift),allowed and not drift))
 b.close()
print('TOTAL',n-len(fail),'/',n,flush=True)
assert not fail,fail
