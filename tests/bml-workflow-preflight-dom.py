from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
checks=[]
def ck(v,name):
 assert v,name
 checks.append(name);print('PASS',len(checks),name,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 page.set_content('<main><input type=search value=PRIVATE><input type=file><button>Next</button><img src="data:,SECRET" width=20 height=20><a href="https://example.invalid/private">PRIVATE</a><article>Private result</article><select><option>Private</option></select></main>')
 page.add_script_tag(content=(root/'resource/collector.js').read_text())
 refs=[{'feature':f,'selector':'body > main:nth-of-type(1) > '+sel} for f,sel in [('search','input:nth-of-type(1)'),('upload','input:nth-of-type(2)'),('pagination','button:nth-of-type(1)'),('image','img:nth-of-type(1)'),('detail','a:nth-of-type(1)'),('results','article:nth-of-type(1)'),('filter','select:nth-of-type(1)')]]
 def probe(refs=refs):return page.evaluate('r=>ResourceCollector.inspectWorkflowControls(location.href,r)',refs)
 page.evaluate('''()=>{window.actions=0;for(const e of ['click','input','change','submit'])document.addEventListener(e,()=>actions++);window.before=document.body.innerHTML}''')
 first=probe();ck(all(x['state']=='structural-match' for x in first['controls']),'seven supported feature kinds are structurally inspected')
 ck(page.evaluate('actions===0&&before===document.body.innerHTML') and 'PRIVATE' not in str(first) and 'SECRET' not in str(first),'no mutation, events or private values returned')
 page.evaluate("document.querySelector('button').disabled=true;document.querySelector('img').hidden=true;document.querySelector('input[type=search]').type='text'")
 states={x['feature']:x['state'] for x in probe()['controls']};ck(states['pagination']=='disabled' and states['image']=='hidden' and states['search']=='type-mismatch','disabled hidden and type mismatch are distinct')
 page.evaluate("document.querySelector('a').remove();document.querySelector('select').style.pointerEvents='none'");states={x['feature']:x['state'] for x in probe()['controls']};ck(states['detail']=='missing' and states['filter']=='manual-review','missing and non-interactive state separated')
 page.evaluate("document.querySelector('main').setAttribute('aria-busy','true')");x=probe();ck(x['busy'] and all(y['state']!='structural-match' for y in x['controls']),'busy signal requires human review')
 page.evaluate("document.querySelector('main').removeAttribute('aria-busy');let d=document.createElement('dialog');d.setAttribute('open','');d.textContent='PRIVATE';document.body.append(d)");x=probe();ck(x['modal'] and all(y['state']!='structural-match' for y in x['controls']),'modal signal requires human review')
 page.evaluate("document.querySelector('dialog').remove();let d=document.createElement('p');d.setAttribute('role','alert');d.textContent='PRIVATE';document.body.append(d)");x=probe();ck(x['alert'] and all(y['state']!='structural-match' for y in x['controls']),'alert signal pauses rather than guessing error or success')
 page.evaluate("document.querySelector('[role=alert]').remove();let form=document.createElement('form');form.innerHTML='<input type=password value=PRIVATE><input type=search>';document.body.append(form)");x=probe([{'feature':'search','selector':'body > form:nth-of-type(1) > input:nth-of-type(2)'}]);ck(x['controls'][0]['state']=='blocked','password form is blocked')
 for bad in [[{'feature':'search','selector':'input[value=PRIVATE]'}],[refs[0],refs[0]],[{**refs[0],'click':True}]]:
  try:probe(bad);raise AssertionError('forged ref accepted')
  except Exception as e:assert '动作预检引用无效' in str(e),str(e)
 ck(True,'arbitrary selector, duplicate feature and action injection rejected')
 try:page.evaluate('r=>ResourceCollector.inspectWorkflowControls("https://wrong.invalid/",r)',refs);raise AssertionError('wrong URL accepted')
 except Exception as e:assert '动作预检上下文无效' in str(e),str(e)
 ck(True,'mismatched page context rejected')
 b.close()
print('TOTAL',len(checks),'PASS; actual offline DOM, no site navigation')
