"""Offline Google Cloud Vision request preparation; no network or credentials.
Only use non-confidential, authorized images. Output contains complete image bytes.
"""
import argparse, base64, json
from pathlib import Path

def prepare(path):
    with Path(path).open('rb') as f: b=f.read(8*1024*1024+1)
    if not 24 <= len(b) <= 8*1024*1024: raise ValueError('size')
    if not (b.startswith(b'\x89PNG\r\n\x1a\n') and b[12:16]==b'IHDR' or b.startswith(b'\xff\xd8\xff') and b.endswith(b'\xff\xd9')): raise ValueError('format preflight')
    return {'requests':[{'image':{'content':base64.b64encode(b).decode('ascii')},'features':[{'type':'WEB_DETECTION'}]}]}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('image');p.add_argument('output');p.add_argument('--authorized',action='store_true');a=p.parse_args()
    if not a.authorized: p.error('explicit authorization required')
    data=prepare(a.image)
    with Path(a.output).open('x',encoding='utf-8') as f: json.dump(data,f)
