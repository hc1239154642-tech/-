"""Real offline Chromium DOM workflow: two popups, public form fields, one image,
explicit submit, and independent result reads. No real website or Chrome extension."""
import json,subprocess,os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
source=subprocess.check_output(['node','-e',"const c=require(process.argv[1]);console.log(JSON.stringify(Object.fromEntries(['uploadFlowStep','customUploadInput','extract'].map(k=>[k,c[k]?.toString()]))))",os.environ.get('COLLECTOR',str(R/'resource/collector.js'))],text=True)
fn=json.loads(source);url='https://example.test/search'
html='''<button type=button id=camera>Image search</button><div id=panel hidden><button type=button id=expand>Advanced search</button><div id=advanced hidden><form id=f method=post action="https://example.test/find" enctype="multipart/form-data"><select name=mode id=mode><option>text</option><option>image</option></select><input name=exact id=exact type=checkbox><input type=search name=q id=q><input type=hidden name=csrf value=local-fixture><input type=file id=file name=image accept="image/*"><button type=submit id=go>Search</button></form></div></div><main id=results><article class=card><h2>Old</h2><a href=/old>old</a></article></main>'''
plan=[{'kind':'open','selector':'#camera','expect':'#panel'},{'kind':'open','selector':'#expand','expect':'#advanced'},{'kind':'select','selector':'#mode','index':1},{'kind':'check','selector':'#exact','checked':True},{'kind':'text','selector':'#q','value':'park'}]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.fulfill(status=200,content_type='text/html',body=html) if r.request.url==url else r.abort());n=0
 def test(label,mode='',expect=(True,1,1,2)):
  global n
  page.set_content(html)
  result=page.evaluate('''async ({fn,plan,mode,url})=>{
   const step=fn.uploadFlowStep?new Function('location','return ('+fn.uploadFlowStep+')')(new URL(url)):null;
   if(!step)return [false,0,0,0];
   const upload=new Function('location','return ('+fn.customUploadInput+')')(new URL(url)),extract=new Function('location','return ('+fn.extract+')')(new URL(url));
   let submitted=0,changed=0,clicked=0;
   const by=id=>document.getElementById(id);by('camera').onclick=()=>{clicked++;by('panel').hidden=false};by('expand').onclick=()=>{clicked++;by('advanced').hidden=false};
   by('file').onchange=()=>{changed++;if(mode==='mutate-change')by('q').value='drift';if(mode==='busy')by('f').setAttribute('aria-busy','true');if(mode==='replace-submit')by('go').replaceWith(by('go').cloneNode(true));};
   by('f').onsubmit=e=>{e.preventDefault();submitted++;if(by('mode').selectedIndex!==1||!by('exact').checked||by('q').value!=='park'||by('file').files.length!==1)return;by('results').insertAdjacentHTML('beforeend','<article class=card><h2>A</h2><a href=/a>A</a></article><article class=card><h2>B</h2><a href=/b>B</a></article>')};
   if(mode==='default-text')by('q').removeAttribute('type');if(mode==='reset-earlier')by('q').onchange=()=>by('mode').selectedIndex=0;if(mode==='ambiguous')by('camera').after(by('camera').cloneNode(true));if(mode==='hidden')by('camera').hidden=true;if(mode==='wrong-type')by('camera').type='submit';if(mode==='already')by('panel').hidden=false;if(mode==='unsafe-field')by('q').name='password';if(mode==='readonly')by('q').readOnly=true;if(mode==='disabled-option')by('mode').options[1].disabled=true;if(mode==='replace-field')by('mode').oninput=()=>by('mode').replaceWith(by('mode').cloneNode(true));if(mode==='wrong-form')by('go').setAttribute('form','missing');if(mode==='cross-origin')by('f').action='https://other.test/find';if(mode==='invalid-required'){let i=document.createElement('input');i.name='other';i.required=true;by('f').append(i)};
   const before=extract(url,{card:'.card',title:'h2',link:'a'}).map(x=>x.url);for(const s of plan){if(!await step(url,s))return [false,changed,submitted,0];}
   const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;
   const navigation=mode.startsWith('nav-')?{actionUrl:mode==='nav-wrong'?'https://example.test/other':'https://example.test/find',resultUrl:'https://example.test/results'}:null;if(mode==='nav-get')by('f').method='get';if(mode==='nav-encoding')by('f').enctype='application/x-www-form-urlencoded';const receipt=await upload(url,'#file',canvas.toDataURL(),null,'#go',plan,navigation);const r={card:'.card',title:'h2',link:'a'};
   const a=new Set(extract(url,r).map(x=>x.url).filter(x=>!before.includes(x))),c=extract(url,r).map(x=>x.url).filter(x=>a.has(x));return [receipt==='',changed,submitted,c.length];
  }''',{'fn':fn,'plan':plan,'mode':mode,'url':url})
  n+=1;print('PASS' if tuple(result)==expect else 'FAIL',n,label,result,'expected',expect,flush=True);assert tuple(result)==expect
 test('full two-dialog complex form image submit stable results')
 test('native default text type accepted consistently','default-text')
 test('explicit native navigation action submits once','nav-ok')
 for mode in ['nav-wrong','nav-get','nav-encoding']:test(mode,mode,(False,0,0,0))
 for mode in ['ambiguous','hidden','wrong-type','already','unsafe-field','readonly','disabled-option','replace-field','wrong-form','cross-origin','reset-earlier']:
  test(mode,mode,(False,0,0,0))
 for mode in ['mutate-change','busy','replace-submit','invalid-required']:test(mode,mode,(False,1,0,0))
 print('TOTAL',n,'PASS');b.close()
