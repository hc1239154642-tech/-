"""Real offline DOM contexts; HTTPS location simulated, not a Chrome extension host test."""
import subprocess,json
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];fn=subprocess.check_output(['node','-e',"console.log(require('./resource/collector').inspectLearningContexts.toString())"],cwd=R,text=True).strip();n=0
url='https://example.test/search'
def ck(label,ok):
 global n
 n+=1;print('PASS' if ok else 'FAIL',n,label,flush=True);assert ok
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content('<main><div></div><input type="search" name="q"><div id="host"></div><iframe src="about:blank"></iframe></main>');page.evaluate('''({fn,url})=>{window.inspect=new Function('location','return ('+fn+')')(new URL(url));document.querySelector('#host').attachShadow({mode:'open'}).innerHTML='<button type="button">Open</button><input type="file">';}''',{'fn':fn,'url':url});scan=lambda ref=None:page.evaluate('([u,r])=>inspect(u,r)',[url,ref]);ref={'feature':'search','selector':'body > main:nth-of-type(1) > input:nth-of-type(2)'}
 r=scan(ref);ck('unique structural repair only proposes new path',r['repair']['state']=='unique-candidate' and r['repair']['requiresHumanReview']);ck('open shadow root internal controls observed',any(c['kind']=='open-shadow' and {x['feature'] for x in c['controls']}=={'trigger','upload'} for c in r['contexts']));ck('unverified iframe not read',any(c['state']=='inaccessible-or-unverified' for c in r['contexts']));ck('no automatic replay authority or raw URL',r['deployable'] is False and url not in json.dumps(r));page.evaluate('document.querySelector("main").insertAdjacentHTML("afterbegin",\'<input type="search">\')');ref['selector']='body > main:nth-of-type(1) > input:nth-of-type(3)';ck('two candidates do not auto repair',scan(ref)['repair']['state']=='ambiguous-or-truncated');page.evaluate('document.querySelector("main > input").setAttribute("hidden","")');ck('hidden control excluded',scan(ref)['repair']['state']=='unique-candidate');page.evaluate('document.querySelector("#host").shadowRoot.append(Object.assign(document.createElement("input"),{type:"password"}))');ck('sensitive shadow root blocked',any(c['state']=='sensitive-blocked' and not c['controls'] for c in scan()['contexts']));b.close()
print('TOTAL',n,'PASS')
