import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,html
R=Path(os.environ.get('RUNTIME',str(Path(__file__).resolve().parents[2]))); out=[]
def test(group,name,fn):
 try: fn();out.append(dict(group=group,name=name,status='PASS'))
 except Exception as e: out.append(dict(group=group,name=name,status='FAIL',detail=str(e)[:600]))
def eq(a,b): assert a==b,(a,b)
src=(R/'background.js').read_text(); start=src.index('func: async (engineId, engineName, rule, shouldPrimeScroll) => {',src.index('async function collectImagesFromTab'))+len('func: ');end=src.index('\n  }}));',start);parser=src[start:end]+'\n  }'
img='<img src="https://cdn.example.org/a.jpg" width="320" height="240" data-original="https://cdn.example.org/full.jpg">'; logo='<img src="https://cdn.example.org/logo.jpg" width="320" height="240" alt="logo">'; pin='<div data-test-id="pin"><a href="/pin/123456/">'+img+'</a></div>'
def metadata(tag,attr,obj,extra=''):return '<'+tag+' '+attr+'="'+html.escape(json.dumps(obj),quote=True)+'" '+extra+'></'+tag+'>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(3500);page.route('**/*',lambda route:route.abort())
 def setup(url,body):
  page.set_content('<base href="'+url+'">'+body,wait_until='domcontentloaded');page.evaluate('(u)=>window.fixtureLocation=new URL(u)',url)
 def js(file,loc=False):
  s=(R/file).read_text();page.evaluate('(s)=>{new Function("location","document",s)(window.fixtureLocation,new Proxy(document,{get(t,k){if(k==="location")return window.fixtureLocation;const v=Reflect.get(t,k,t);return typeof v==="function"?v.bind(t):v}}))}',s) if loc else page.add_script_tag(content=s)
 def parse(id,url,body):
  setup(url,body);js('adapters/result-rules.js');return page.evaluate('async ([id,s])=>new Function("location","return ("+s+")")(fixtureLocation)(id,id,JingSouResultRules[id]||{},false)',[id,parser])
 def count(id,url,body,n): eq(len(parse(id,url,body)),n)
 for region,host in [('','in'),('-us','www'),('-uk','uk'),('-de','de'),('-fr','fr'),('-jp','jp')]:
  id='pinterest-lens'+region;u='https://'+host+'.pinterest.com/lens-search/'
  for label,url,body,n in [('pin only',u,pin+logo,1),('home reject','https://'+host+'.pinterest.com/',pin+logo,0),('keyword reject','https://'+host+'.pinterest.com/search/pins/?q=x',pin+logo,0),('invalid pin',u,pin.replace('/pin/123456/','/pin/not-a-pin/')+logo,0),('foreign pin',u,pin.replace('/pin/123456/','https://evil.invalid/pin/123456/'),0),('dedup',u,pin+pin,1)]:test('Pinterest',id+' '+label,lambda id=id,url=url,body=body,n=n:count(id,url,body,n))
 for id,host in [('yandex','yandex.com'),('yandex-ru','ya.ru'),('yandex-tr','yandex.com.tr'),('yandex-kz','yandex.kz'),('yandex-by','yandex.by'),('yandex-uz','yandex.uz'),('yandex-az','yandex.az'),('yandex-ge','yandex.ge'),('yandex-md','yandex.md'),('yandex-am','yandex.com.am')]:
  u='https://'+host+'/images/search?cbir_id=fixture';record={'origUrl':'https://cdn.example.org/full.jpg','thumb':{'url':'https://cdn.example.org/a.jpg'},'viewerData':{'url':'https://publisher.example.org/post'},'title':'fixture'}
  for mode,items in [('array',[record]),('entities',{'entities':{'one':record}}),('keys',{'keys':['one'],'entities':{'one':record}})]:test('Yandex',id+' '+mode,lambda id=id,u=u,items=items:count(id,u,metadata('div','data-state',{'serpList':{'items':items}}),1))
  test('Yandex',id+' landing logo reject',lambda id=id,host=host:count(id,'https://'+host+'/',logo,0))
 for id in ['bing-visual','bing-visual-us','bing-visual-uk','bing-visual-de','bing-visual-fr','bing-visual-jp','bing-visual-ca','bing-visual-au','bing-visual-hk']:
  u='https://www.bing.com/search?bcid=fixture&FORM=SBIIRP';m={'murl':'https://cdn.example.org/full.jpg','turl':'https://cdn.example.org/a.jpg','purl':'https://publisher.example.org/post','t':'庭院'}
  test('Bing',id+' flat metadata',lambda id=id:count(id,u,metadata('a','m',m,'class="iusc"'),1));test('Bing',id+' duplicate',lambda id=id:count(id,u,metadata('a','m',m,'class="iusc"')*2,1));test('Bing',id+' home',lambda id=id:count(id,'https://www.bing.com/images/',logo,0))
 for id in ['google-lens','google-lens-hk','google-lens-jp','google-lens-uk','google-lens-de','google-lens-fr','google-lens-ca','google-lens-au']:
  test('Google',id+' linked preview',lambda id=id:count(id,'https://lens.google.com/search?vsrid=fixture','<a href="https://publisher.example.org/post">'+img+'</a>',1));test('Google',id+' home',lambda id=id:count(id,'https://lens.google.com/',logo,0))
 for id,u,body,n in [('lenso','https://lenso.ai/zh/results/abc?w=1&h=1&page=1&r=90','<article class="result" data-source-url="https://publisher.example.org/post">'+img+'</article>',1),('lenso','https://lenso.ai/zh','<article class="result">'+img+'</article>',0),('baidu','https://graph.baidu.com/pcpage/result','<div data-objurl="https://cdn.example.org/full.jpg">'+img+'</div>',1),('sogou-visual','https://pic.sogou.com/ris?query=fixture','<div class="imgbox">'+img+'</div>',1),('3d66-image','https://www.3d66.com/sotu/search_result/index?file_img=https%3A%2F%2Fcdn.example.org%2Fupload.jpg','<a href="https://publisher.example.org/post">'+img+'</a>',1),('3d66-image','https://www.3d66.com/',img,0)]:test('other-parser',id+' '+u,lambda id=id,u=u,body=body,n=n:count(id,u,body,n))
 # use actual runtime with real browser File and DataTransfer, mocked page location; no upload to network
 def upload(id,url,body,expected_clicks):
  setup(url,body);js('adapters/upload-rules.js');js('adapters/upload-confirmation.js');js('adapters/visual-entry.js',True);js('adapters/upload-runtime.js',True)
  page.evaluate('''()=>{window.clicks=0;window.changes=0;document.body.addEventListener('click',e=>{if(e.target.closest('button')){clicks++;if(e.target.closest('button').dataset.input)document.body.insertAdjacentHTML('beforeend',e.target.closest('button').dataset.input)}});document.body.addEventListener('change',e=>{if(e.target.type==='file')changes++});}''')
  result=page.evaluate('''async ([id,url])=>{const c=document.createElement('canvas');c.width=256;c.height=256;let ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,256,256);const d=c.toDataURL();const ok=await JingSouUploadRuntime.start({dataUrl:d,origin:new URL(url).origin,entryUrl:url,engineId:id});return {ok,clicks,changes,e:JingSouUploadRuntime.lastEvidence,files:[...document.querySelectorAll('input[type=file]')].map(x=>x.files.length)}}''',[id,url]);assert result['ok'] is True,result;eq(result['clicks'],expected_clicks);eq(result['changes'],1);eq(result['e']['confirmed'],False);eq(sum(result['files']),1);eq(result['e']['fileInputAccepted'],True)
 def button(label,entry,cls=''):return '<button class="'+cls+'" data-input="'+html.escape(entry,quote=True)+'">'+label+'</button>'
 input_pin='<input id="lens-file-upload" data-test-id="lens-file-upload" type="file" accept="image/*">'
 for region,host in [('','in'),('-us','www'),('-uk','uk'),('-de','de'),('-fr','fr'),('-jp','jp')]:
  id='pinterest-lens'+region;u='https://'+host+'.pinterest.com/lens-search/'
  test('upload-dom',id+' red priority',lambda id=id,u=u:upload(id,u,'<p>出了点问题</p>'+'<button>other</button>'*260+'<button aria-label="visual search">camera</button>'+button('搜索新图片',input_pin),1));test('upload-dom',id+' exact input',lambda id=id,u=u:upload(id,u,input_pin+'<input type="file" id="create-pin">',0))
 test('upload-dom','KZ exact hidden input',lambda:upload('yandex-kz','https://yandex.kz/?source=tabbar','<input type="file" id="image-search" class="image-search__picker" style="display:none">',0))
 test('upload-dom','Lenso result new search',lambda:upload('lenso','https://lenso.ai/zh/results/abc?w=1&h=1&page=1&r=90',button('新搜索','<input class="upload-input" type="file" accept="image/*">','editor-settings__upload-button'),1))
 def rotate(angle,w,h):
  setup('https://example.org/','');js('image-rotation.js');v=page.evaluate('''async a=>{let c=document.createElement('canvas');c.width=40;c.height=20;let x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,20,20);x.fillStyle='blue';x.fillRect(20,0,20,20);let data=c.toDataURL();let r=await JingSouImageRotation.rotate(data,a);let i=new Image();i.src=r.dataUrl;await i.decode();return [i.width,i.height,r.angle,r.dataUrl===data]}''',angle);eq(v[:2],[w,h]);eq(v[3],angle%360==0)
 for angle,w,h in [(0,40,20),(90,20,40),(-90,20,40),(180,40,20),(45,43,43)]:test('rotation-dom',str(angle),lambda angle=angle,w=w,h=h:rotate(angle,w,h))
 b.close()
 totals={}
 for x in out:
  r=totals.setdefault(x['group'],{'PASS':0,'FAIL':0});r[x['status']]+=1
 print(json.dumps(totals,ensure_ascii=False));print('TOTAL',len(out),'PASS',sum(x['status']=='PASS' for x in out),'FAIL',sum(x['status']=='FAIL' for x in out));print(json.dumps([x for x in out if x['status']=='FAIL'],ensure_ascii=False,indent=2));(Path(__file__).parent/'site-results.json').write_text(json.dumps({'totals':totals,'results':out},ensure_ascii=False,indent=2))
