from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];s=(root/'background.js').read_text();start=s.index('    func: () => {',s.index('async function extractPageImages('));end=s.index('\n  });',start);code=s[start+len('    func: '):end].strip();n=0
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
 ck(try_error,'TinEye verification remains blocked');b.close()
print('TOTAL',n,'PASS; offline DOM and mock page URL')
