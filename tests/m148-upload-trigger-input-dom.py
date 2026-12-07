from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
src=(ROOT/'resource/collector.js').read_text(encoding='utf-8')
start=src.index('async function customUploadInput(')
end=src.index('// Shared explicit handoff for custom search',start)
fn=src[start:end]
PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
def rule(method,trigger='#uploadBtn'):
 return {'relation':'visible-trigger-to-file-input-v1','inputSelector':'#realFile','triggerSelector':trigger,'samples':[{'association':{'method':method}},{'association':{'method':method}}]}
RULE=rule('unique-ancestor')
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox'])
 page=b.new_page()
 page.route('https://example.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><html><body></body></html>'))
 page.goto('https://example.test/search')
 page.add_script_tag(content=fn)
 def fixture(html):
  page.set_content(html)
 def run(rule=RULE,replace=False):
  if replace:
   page.evaluate('''()=>{const f=window.fetch.bind(window);window.fetch=async(...a)=>{const n=document.querySelector('#uploadBtn');if(n)n.replaceWith(n.cloneNode(true));return f(...a)}}''')
  return page.evaluate('''async ([rule,png])=>customUploadInput(location.href,'#realFile',png,null,'',[],null,rule)''',[rule,PNG])
 def ck(ok,name):
  assert ok,name
  print('PASS',name,flush=True)
 fixture('<div><button id="uploadBtn" type="button">Upload</button><div><input id="realFile" type="file" accept="image/png" hidden></div></div>')
 result=run()
 ck(result=='','visible trigger maps to the unique real file input and handoff is allowed')
 ck(page.locator('#realFile').evaluate('(n)=>n.files.length')==1,'file input receives exactly one file')
 fixture('<button id="uploadBtn" type="button">Upload</button><input id="realFile" type="file" accept="image/png">')
 result=run(rule('unique-ancestor','#missing'))
 ck('不安全状态' in result and page.locator('#realFile').evaluate('(n)=>n.files.length')==0,'missing trigger fails closed before file assignment')
 fixture('<button id="uploadBtn" type="button">Upload</button><input id="realFile" type="file" accept="image/png"><input id="other" type="file">')
 result=run()
 ck('不安全状态' in result and page.locator('#realFile').evaluate('(n)=>n.files.length')==0,'ambiguous trigger-to-input ancestor scope is rejected')
 fixture('<label id="uploadLabel" for="realFile">Choose image</label><input id="realFile" type="file" accept="image/png">')
 result=run(rule('label-for','#uploadLabel'))
 ck(result=='' and page.locator('#realFile').evaluate('(n)=>n.files.length')==1,'label-for trigger resolves its exact file input')
 fixture('<label id="uploadLabel" for="realFile">Choose image</label><input id="realFile" type="file" accept="image/png">')
 result=run(rule('unique-ancestor','#uploadLabel'))
 ck('不安全状态' in result and page.locator('#realFile').evaluate('(n)=>n.files.length')==0,'label-for runtime relation is rejected when no independent sample learned that method')
 fixture('<button id="uploadBtn" type="button">Upload</button><div></div><input id="realFile" type="file" accept="image/png">')
 result=run(rule('unique-document'))
 ck(result=='' and page.locator('#realFile').evaluate('(n)=>n.files.length')==1,'unique document-level input association is accepted only when sampled')
 fixture('<input id="realFile" type="file" accept="image/png">')
 result=run(rule('self','#realFile'))
 ck(result=='' and page.locator('#realFile').evaluate('(n)=>n.files.length')==1,'visible file input may be its own explicit trigger')
 fixture('<button id="uploadBtn" type="button">Upload</button><input id="realFile" type="file" accept="image/png">')
 result=run(rule('unique-document'),replace=True)
 ck('无效' in result and page.locator('#realFile').evaluate('(n)=>n.files.length')==0,'trigger node replacement during asynchronous handoff is rejected')
 b.close()
print('TOTAL 8 PASS; visible-trigger to real-input binding and replacement fences')
