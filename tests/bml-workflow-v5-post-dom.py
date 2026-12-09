"""Native Chromium form navigation against an isolated local HTTPS fixture."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from tempfile import TemporaryDirectory
from threading import Thread
import hashlib
import ssl
import struct
import subprocess
import zlib
from pathlib import Path
from urllib.parse import parse_qs, quote
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
entry='https://workflow-fixture.example/'
action=entry+'query'
source=(root/'resource/collector.js').read_text()
selector='body > form:nth-of-type(1) > input:nth-of-type(1)'
n=0
good='<form method=post action="/query"><input type=search name=q><button>Search</button></form>'
state={'markup':good,'posts':[],'requests':[],'redirect':None}

def png(color):
 def chunk(name,data):
  return struct.pack('!I',len(data))+name+data+struct.pack('!I',zlib.crc32(name+data))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\x00'+color*2)*2))+chunk(b'IEND',b'')

images=[png(b'\xff\x00\x00'),png(b'\x00\x00\xff')]
state.update(image_reads=0,mutate_image=False,wrong_receipt=False)

class Fixture(BaseHTTPRequestHandler):
 def log_message(self,*_):
  pass

 def do_GET(self):
  url=entry.rstrip('/')+self.path
  state['requests'].append(('GET',url))
  content_type='text/html; charset=utf-8'
  if self.path=='/':
   data=state['markup'].encode()
  elif self.path.startswith('/search?'):
   is_second=self.path.endswith('&page=2')
   suffix='2' if is_second else '1'
   content=f'<main data-operation-id="search-operation-{suffix}"><article><a href="/detail/a{suffix}">A</a></article><article><a href="/detail/b{suffix}">B</a></article></main>'
   if not is_second:content+='<a rel="next" href="/search?q=garden&amp;page=2">Next</a>'
   data=content.encode()
  elif self.path.startswith('/receipts/search-operation-'):
   operation=self.path.rsplit('/',1)[1] if not state['wrong_receipt'] else 'another-operation'
   data=f'{{"id":"{operation}","status":"complete"}}'.encode()
   content_type='application/json'
  elif self.path=='/detail/a2':
   data=b'<link rel="canonical" href="/detail/a2"><link rel="image_src" href="/image.png"><main>Publisher detail</main>'
  elif self.path=='/image.png':
   data=images[int(state['mutate_image'] and state['image_reads']>0)]
   state['image_reads']+=1
   content_type='image/png'
  else:
   self.send_error(404)
   return
  self.send_response(200)
  self.send_header('Content-Type',content_type)
  self.send_header('Content-Length',str(len(data)))
  if content_type=='image/png':self.send_header('Cache-Control','public, max-age=3600')
  self.end_headers()
  self.wfile.write(data)

 def do_POST(self):
  if self.path!='/query':
   self.send_error(404)
   return
  state['requests'].append(('POST',action))
  data=self.rfile.read(int(self.headers['Content-Length'])).decode()
  state['posts'].append((data,self.headers.get('Content-Type','')))
  q=parse_qs(data,keep_blank_values=True)['q'][0]
  self.send_response(303)
  self.send_header('Location',state['redirect'] or entry+'search?q='+quote(q,safe="~!*'()"))
  self.send_header('Content-Length','0')
  self.end_headers()

with TemporaryDirectory() as tmp, ThreadingHTTPServer(('127.0.0.1',0),Fixture) as server, sync_playwright() as p:
 cert,key=Path(tmp)/'cert.pem',Path(tmp)/'key.pem'
 subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=workflow-fixture.example','-keyout',str(key),'-out',str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
 tls.load_cert_chain(cert,key)
 server.socket=tls.wrap_socket(server.socket,server_side=True)
 thread=Thread(target=server.serve_forever,daemon=True)
 thread.start()
 mapping='--host-resolver-rules=MAP workflow-fixture.example 127.0.0.1:'+str(server.server_port)
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--no-proxy-server',mapping]);page=b.new_page(ignore_https_errors=True);page.set_default_timeout(5000)
 def ck(ok,label):
  global n
  assert ok,label;n+=1;print('PASS',n,label,flush=True)
 def prepare(markup):
  state.update(markup=markup,posts=[],requests=[],redirect=None);page.goto(entry);page.add_script_tag(content=source)
 def submit(q='garden',dest=None,act=action,sel=selector,page_param=None):
  dest=dest or entry+'search?q='+quote(q,safe="~!*'()")
  return page.evaluate('''([entry,sel,q,dest,act,pageParam])=>{try{return {receipt:ResourceCollector.submitWorkflowGetForm(entry,sel,'q',q,dest,act,pageParam)}}catch(e){return {error:e.message}}}''',[entry,sel,q,dest,act,page_param])
 for q in ['garden','landscape design','园林设计','a&b+c=1']:
  prepare(good);dest=entry+'search?q='+quote(q,safe="~!*'()")
  r=submit(q,dest);page.wait_for_url(dest);page.wait_for_load_state()
  ck(r['receipt']['status']=='native-post-dispatched' and len(state['posts'])==1 and parse_qs(state['posts'][0][0])=={'q':[q]} and state['posts'][0][1].startswith('application/x-www-form-urlencoded') and ('GET',dest) in state['requests'],'native POST and exact redirected GET result: '+q)
 for label,markup in [('GET method',good.replace('method=post','method=get')),('wrong action',good.replace('/query','/other')),('cross-origin action',good.replace('/query','https://other.example/query')),('hidden token',good.replace('<button>','<input type=hidden name=csrf value=secret><button>')),('file input',good.replace('<button>','<input type=file name=photo><button>')),('multipart',good.replace('method=post','method=post enctype=multipart/form-data')),('unknown enctype',good.replace('method=post','method=post enctype=bad')),('extra field',good.replace('<button>','<input name=extra><button>')),('submit override',good.replace('<button>','<button formmethod=get>')),('busy',good+'<div aria-busy=true></div>'),('modal',good+'<dialog open></dialog>'),('disabled',good.replace('type=search','type=search disabled')),('target',good.replace('method=post','method=post target=_blank')),('password',good.replace('<button>','<input type=password name=pass><button>'))]:
  prepare(markup);r=submit();ck('error' in r and not state['posts'] and page.url==entry,label+' rejected before dispatch')
 for label,act,dest in [('cross-origin plan','https://other.example/query',None),('sensitive action',entry+'delete',None),('action query',action+'?x=1',None),('wrong result query',action,entry+'search?q=wrong'),('duplicate result query',action,entry+'search?q=garden&q=garden')]:
  prepare(good);r=submit(act=act,dest=dest);ck('error' in r and not state['posts'],label+' rejected')
 # Real POST -> 303 -> exact first numeric GET -> verified GET next link.
 prepare(good)
 dest=entry+'search?q=garden&page=1'
 state['redirect']=dest
 r=submit(dest=dest,page_param='page');page.wait_for_url(dest);page.wait_for_load_state()
 ck(r['receipt']['status']=='native-post-dispatched' and len(state['posts'])==1 and parse_qs(state['posts'][0][0])=={'q':['garden']} and state['requests'].count(('GET',dest))==1,'native POST numeric redirect sends keyword only')
 page.add_script_tag(content=source)
 next_url=entry+'search?q=garden&page=2'
 ck(page.evaluate("([u,v])=>ResourceCollector.verifyNextPageLink(u,v,'a[rel=next]')",[dest,next_url]),'native POST result has exact reviewed next link')
 page.goto(next_url)
 ck(len(state['posts'])==1 and state['requests'].count(('GET',next_url))==1,'next page GET never resubmits POST')
 details='body > details:nth-of-type(1)'
 search=details+' > form:nth-of-type(1) > input:nth-of-type(1)'
 prepare('<details><summary>Search</summary><form action="/search"><input type=search name=q><input type=hidden name=page value=1><button>Search</button></form></details>')
 dest=entry+'search?q=garden&page=1'
 r=page.evaluate('''([entry,details,search,dest])=>{
  if(!ResourceCollector.openWorkflowSearchDetails(entry,details,search))return null;
  return ResourceCollector.submitWorkflowGetForm(entry,search,'q','garden',dest,null,'page');
 }''',[entry,details,search,dest])
 page.wait_for_url(dest)
 ck(r['status']=='native-get-dispatched' and state['requests'].count(('GET',dest))==1 and not state['posts'],'native GET opens disclosure and sends exact numeric first page once')
 page.add_script_tag(content=source)
 next_url=entry+'search?q=garden&page=2'
 ck(page.evaluate("([u,v])=>ResourceCollector.verifyNextPageLink(u,v,'a[rel=next]')",[dest,next_url]),'native result document advertises the exact reviewed next page')
 rule={'card':'main article','title':'a','link':'a'}
 read_results=lambda u:page.evaluate('([u,r])=>ResourceCollector.extract(u,r)',[u,rule])
 page_one=read_results(dest)
 page.goto(next_url)
 ck(state['requests'].count(('GET',dest))==1 and state['requests'].count(('GET',next_url))==1,'native second-page navigation does not resubmit the first page')
 page.add_script_tag(content=source)
 page_two=read_results(next_url)
 evidence=page.evaluate('([a,b,x,y])=>ResourceCollector.verifyExtraction([a,b],[x,y])',[dest,next_url,page_one,page_two])
 ck(evidence==[{'count':2},{'count':2}] and {x['url'] for x in page_one}.isdisjoint(x['url'] for x in page_two),'native result pages produce distinct real extraction samples')
 # Mirror the production identity dependency before quality on every new document.
 for script in ['resource/identity.js','gallery-quality.js','resource/scoped-learning.js']:
  page.add_script_tag(content=(root/script).read_text())
 verify_receipt=lambda:page.evaluate('''async()=>{
  const id=ResourceCollector.readSearchOperationId(location.href,'main[data-operation-id]');
  return JingSouScopedLearning.verifyBusinessReceipt({url:location.origin+'/receipts/'+id,operationId:id,idField:'id',statusField:'status',expectedStatus:'complete'},{
   site:location.origin,quality:JingSouGalleryQuality,permitted:()=>true,current:()=>ResourceCollector.readSearchOperationId(location.href,'main[data-operation-id]')===id
  });
 }''')
 ck(verify_receipt()['state']=='supplied-contract-matched','real public HTTPS receipt matches the result document operation')
 state['wrong_receipt']=True
 ck(verify_receipt()['state']=='contract-not-matched','real public HTTPS receipt for another operation does not match')
 page.goto(page_two[0]['url'])
 for script in ['resource/collector.js','resource/identity.js','gallery-quality.js','gallery-hd-rules.js','gallery-pixels-v3.js','visual-score.js','gallery-hd-background.js','resource/scoped-learning.js']:
  page.add_script_tag(content=(root/script).read_text())
 verify_image=lambda:page.evaluate('''async()=>{
  const source=location.href,first=ResourceCollector.inspectPublisherImageDeclaration(source);
  try{
   return await JingSouScopedLearning.verifyPublisherImage(first,{quality:JingSouGalleryQuality,load:JingSouHDBackground.descriptor,permitted:o=>o===location.origin,current:()=>location.href===source&&JSON.stringify(ResourceCollector.inspectPublisherImageDeclaration(source))===JSON.stringify(first)});
  }catch(e){return {error:e.message};}
 }''')
 result=verify_image()
 ck(result.get('width')==2 and result.get('height')==2 and result.get('sha256')==hashlib.sha256(images[0]).hexdigest() and result.get('originalVerified') is False and state['image_reads']==2,'real image response is fetched twice, decoded and hashed')
 state.update(mutate_image=True,image_reads=0)
 result=verify_image()
 ck('字节或尺寸已变化' in result.get('error','') and state['image_reads']==2,'same image URL returning different bytes fails despite cacheable responses')
 b.close()
 server.shutdown()
 thread.join()
print('TOTAL',n,'PASS; native Chromium navigation and HTTPS requests to loopback fixture')
