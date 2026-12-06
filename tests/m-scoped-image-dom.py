"""Real PNG decode through learner's shared comparator; offline intercepted requests only."""
from pathlib import Path
from io import BytesIO
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
base='https://images.unsplash.com/photo-1234567890123-abcdef123456?ixid=abc&w=400'
def png(w,h):
    im=Image.new('RGB',(w,h),'#ebd9b2');ImageDraw.Draw(im).rectangle((w//4,h//4,w//2,h*3//4),fill='#233956');b=BytesIO();im.save(b,format='PNG');return b.getvalue()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page();page.set_content('<body></body>');requests=[]
    def route(r):
        requests.append(r.request.url);data=png(40,30) if r.request.url.endswith('w=400') else png(80,60);r.fulfill(status=200,headers={'content-type':'image/png','access-control-allow-origin':'*'},body=data)
    page.route('https://images.unsplash.com/**',route)
    for f in ['gallery-quality.js','gallery-hd-rules.js','gallery-pixels-v3.js','visual-score.js','gallery-hd-background.js','resource/scoped-learning.js']:page.add_script_tag(content=(R/f).read_text())
    page.evaluate('''()=>{window.verify=async (url,permission)=>JingSouScopedLearning.verifyImageCandidate(url,{quality:JingSouGalleryQuality,hd:JingSouHDRules,visual:JingSouVisualScore,load:JingSouHDBackground.descriptor,permitted:permission});}''')
    r=page.evaluate('u=>verify(u,async()=>true)',base);assert r['reference']=={'width':40,'height':30} and r['comparison']['best']['width']==80 and r['originalVerified'] is False,r
    assert len(requests)==3 and requests[1].endswith('w=2400') and requests[2]==base;print('PASS actual image decode and bounded site candidate visual comparison; no original claim')
    before=len(requests);r=page.evaluate('async u=>{try{await verify(u,async()=>false);return false}catch{return true}}',base);assert r and len(requests)==before;print('PASS ungranted source not fetched')
    r=page.evaluate('async u=>{let n=0;try{await verify(u,async()=>++n<3);return false}catch{return true}}',base);assert r;print('PASS revocation during comparison prevents publication')
    before=len(requests);r=page.evaluate('u=>verify(u,async()=>true)','https://images.unsplash.com/photo-invalid?w=400');assert r['state']=='no-public-candidate' and len(requests)==before;print('PASS unsupported site recipe not fetched or guessed')
    def learned_route(r):
        from urllib.parse import urlparse,parse_qs
        q=parse_qs(urlparse(r.request.url).query);w=int(q['w'][0]) if 'w' in q else int(q['h'][0])*4//3;h=w*3//4 if 'w' in q else int(q['h'][0]);r.fulfill(status=200,headers={'content-type':'image/png','access-control-allow-origin':'*'},body=png(w,h))
    page.route('https://images.example.test/**',learned_route)
    result=page.evaluate('''async()=>{const H=JingSouHDRules,pairs=['a','b'].map(x=>({preview:'https://images.example.test/photos/'+x+'.png?w=200',candidate:'https://images.example.test/photos/'+x+'.png?w=800'}));const rule=await H.learnPublicSizeRule(pairs,{load:JingSouHDBackground.descriptor,similarity:JingSouVisualScore.similarity,permitted:async()=>true});H.setLearnedSizeRules([rule]);return H.learnedWidthCandidates('https://images.example.test/photos/c.png?w=400')}''');assert result and result[0]['url'].endswith('w=800'),result;print('PASS two actual image pairs learned through decoded pixels and third asset candidate');
    result=page.evaluate('''async()=>{const H=JingSouHDRules,pairs=['a','b'].map(x=>({preview:'https://images.example.test/photos/'+x+'.png?h=240',candidate:'https://images.example.test/photos/'+x+'.png?h=960'}));const rule=await H.learnPublicSizeRule(pairs,{load:JingSouHDBackground.descriptor,similarity:JingSouVisualScore.similarity,permitted:async()=>true});H.setLearnedSizeRules([rule]);return [rule,H.candidateIndex([]).forImage({url:'https://images.example.test/photos/c.png?h=480'})]}''');assert result[0]['height']==960 and result[1][0]['url'].endswith('h=960'),result;print('PASS actual image height learning feeds the normal gallery index')
    browser.close();print('TOTAL 6 PASS')
