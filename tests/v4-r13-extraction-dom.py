from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];s=(root/'background.js').read_text();start=s.index('    func: async () => {',s.index('function extractPageImages('));end=s.index('\n          });',start);assert end>start,'extractPageImages injected function boundary missing';code=s[start+len('    func: '):end].strip();n=0
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);g=b.new_page();g.route('**/*',lambda r:r.abort());base='https://i.pinimg.com/';asset='ab/cd/ef/abcdefabcdefabcdefabcdefabcdefab';src=base+'236x/'+asset+'.jpg';hi=base+'736x/'+asset+'.jpg';orig=base+'originals/'+asset+'.jpg';other=base+'originals/'+asset.replace('abcdef','123456')+'.jpg';g.set_content(f'<meta property="og:image" content="{orig}"><meta property="og:image:secure_url" content="{other}"><picture><source srcset="{hi} 736w"><img src="{src}" data-srcset="{hi} 736w, {other} 1600w"></picture>')
 def extract(url):return g.evaluate('(url)=>{const location=new URL(url);return ('+code+')()}',url)
 result=extract('https://www.pinterest.com/pin/123/');r=result[0];ck(r['originalUrl']==orig,'same asset Pin metadata preferred');ck(other not in r['originalCandidateUrls'],'unrelated asset excluded');ck(hi in [r['url'],*r['originalCandidateUrls']] and orig in r['originalCandidateUrls'] and r['sourcePage']=='https://www.pinterest.com/pin/123/','responsive and source evidence retained');g.set_content('<img src="https://example.com/a.jpg" data-srcset="https://example.com/b.jpg 800w, https://example.com/c.jpg 1200w">');r=extract('https://example.com/page')[0];ck(r['originalUrl']=='https://example.com/c.jpg','generic image extraction and srcset works without undefined rule');g.set_content('<body>Verify you are human</body>');try_error=False
 try:extract('https://tineye.com/search')
 except Exception as e:try_error='SITE_REQUIRES_VERIFICATION' in str(e)
 ck(try_error,'TinEye verification remains blocked')

 # Bounded lazy-load, explicit load-more and pseudo-element background discovery.
 # The original scroll position is restored; only exact visible button labels are clicked.
 g.set_content('''<!doctype html><html><head><style>
   body{height:2400px} #pseudo::before{content:"";display:block;width:20px;height:20px;background-image:url("https://assets.example/pseudo.png")}
 </style></head><body><div id="pseudo"></div><img id="lazy" data-src="https://assets.example/lazy.png"></body></html>''')
 g.evaluate('''()=>{window.scrollTo(0,0);const img=document.querySelector('#lazy');window.addEventListener('scroll',()=>{if(window.scrollY>0&&!img.src)img.src=img.dataset.src;},{once:true});window.scrollTo(0,125);}''')
 before_scroll=g.evaluate('window.scrollY')
 rows=extract('https://example.com/lazy-page')
 ck(any('lazy.png' in x['url'] for x in rows),'bounded scroll activates lazy-loaded image')
 ck(any('pseudo.png' in x['url'] for x in rows),'CSS pseudo-element background image is extracted')
 ck(g.evaluate('window.scrollY')==before_scroll,'page scroll position is restored after extraction')


 # Only a unique, visible, explicitly labelled non-form button may load more.
 g.set_content('''<!doctype html><html><body>
   <button id="more" type="button">Load more images</button>
   <img id="existing" src="https://assets.example/existing.png">
 </body></html>''')
 g.evaluate('''()=>{window.__moreClicks=0;document.querySelector('#more').addEventListener('click',()=>{
   window.__moreClicks++;const image=document.createElement('img');image.src='https://assets.example/loaded-more.png';
   document.body.append(image);document.querySelector('#more').remove();
 })}''')
 rows=extract('https://example.com/load-more')
 ck(any('loaded-more.png' in x['url'] for x in rows),'explicit load-more button adds its image')
 ck(g.evaluate('window.__moreClicks')==1,'unique load-more control clicked exactly once')

 # Multiple matching controls, form controls and anchor controls are not clicked.
 g.set_content('''<!doctype html><html><body>
   <form><button id="form-more" type="button">Load more</button></form>
   <a id="anchor-more" role="button" href="/next">Load more</a>
   <button id="one" type="button">Load more</button>
   <button id="two" type="button">Load more</button>
 </body></html>''')
 g.evaluate('''()=>{window.__unsafeClicks=0;for(const id of ['form-more','anchor-more','one','two'])
   document.querySelector('#'+id).addEventListener('click',()=>window.__unsafeClicks++)}''')
 extract('https://example.com/ambiguous-load-more')
 ck(g.evaluate('window.__unsafeClicks')==0,'form, anchor and ambiguous load-more controls are not clicked')

 # Publisher OG and JSON-LD image values are exposed only as low-confidence candidates.
 g.set_content('''<!doctype html><html><head>
   <meta property="og:image" content="https://assets.example/og-candidate.jpg">
   <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","image":[{"url":"https://assets.example/jsonld-candidate.jpg"},"https://assets.example/jsonld-second.jpg"]}</script>
   <script type="application/ld+json">{"@type":"Article","image":"javascript:alert(1)"}</script>
 </head><body><img src="https://assets.example/visible.jpg"></body></html>''')
 rows=extract('https://example.com/metadata-page')
 for name in ['og-candidate.jpg','jsonld-candidate.jpg','jsonld-second.jpg']:
  row=next((x for x in rows if name in x['url']),None)
  ck(bool(row),'publisher metadata candidate collected: '+name)
  ck(row.get('candidateKind')=='publisher-metadata' and row.get('candidateConfidence')=='low' and not row.get('originalUrl'),
     'metadata candidate remains low confidence and is not promoted: '+name)
 ck(not any('javascript:' in x['url'] for x in rows),'unsafe metadata URL rejected')

 # Open shadow roots and same-origin iframe documents are scanned with a shared cap.
 g.unroute('**/*')
 frame_documents={
  'https://example.com/frame-page':'<!doctype html><html><body><div id="shadow-host"></div><iframe id="same-origin"></iframe><iframe id="cross-origin" src="https://cross-origin.example/blocked"></iframe></body></html>',
  'https://example.com/frame-child':'<!doctype html><html><body><img src="https://assets.example/frame-image.png"><div id="frame-pseudo"></div><style>#frame-pseudo::after{content:"";display:block;width:10px;height:10px;background-image:url("https://assets.example/frame-pseudo.png")}</style></body></html>'
 }
 def frame_route(route):
  url=route.request.url.split('?',1)[0]
  body=frame_documents.get(url)
  if body is None:
   route.abort();return
  route.fulfill(status=200,content_type='text/html',body=body)
 g.route('**/*',frame_route)
 g.goto('https://example.com/frame-page')
 ck(g.evaluate('location.origin')=='https://example.com','same-origin iframe fixture uses a real matching document origin')
 g.evaluate('''()=> {
   const host=document.querySelector('#shadow-host'),shadow=host.attachShadow({mode:'open'});
   shadow.innerHTML='<img src="https://assets.example/shadow-image.png"><div id="shadow-pseudo"></div>';
   const style=document.createElement('style');
   style.textContent='#shadow-pseudo::before{content:"";display:block;width:10px;height:10px;background-image:url("https://assets.example/shadow-pseudo.png")}';
   shadow.append(style);
   const frame=document.querySelector('#same-origin');
   frame.src='https://example.com/frame-child';
 }''')
 g.wait_for_function("(()=>{const d=document.querySelector('#same-origin')?.contentDocument;return !!d?.querySelector('img')&&d.URL==='https://example.com/frame-child'&&d.readyState==='complete'})()")
 frame_probe=g.evaluate('''()=>{const f=document.querySelector('#same-origin'),d=f.contentDocument;return {top:location.origin,child:d?.location.origin,url:d?.URL,ready:d?.readyState}}''')
 ck(frame_probe=={'top':'https://example.com','child':'https://example.com','url':'https://example.com/frame-child','ready':'complete'},'iframe fixture has an actual same-origin child document; actual='+str(frame_probe))
 rows=extract('https://example.com/frame-page')
 for name in ['shadow-image.png','shadow-pseudo.png','frame-image.png','frame-pseudo.png']:
  ck(any(name in x['url'] for x in rows),'open shadow/same-origin iframe extracts '+name)
 ck(not any('cross-origin.example' in x['url'] for x in rows),'cross-origin iframe is not traversed')

 b.close()
print('TOTAL',n,'PASS; offline DOM and mock page URL')
