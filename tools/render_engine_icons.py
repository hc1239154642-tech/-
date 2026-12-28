"""Reproduce the replacement PNGs from verified local original Tabler SVGs."""
import hashlib,json,re,io
from pathlib import Path
import cairosvg
from PIL import Image
from build_gate_checks import require
for row in json.loads(Path('LICENSES/ENGINE-ICON-PROVENANCE.json').read_text()):
    data=Path(row['source_file']).read_bytes()
    require(hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==row['source_git_blob'], 'Source SVG Git Blob mismatch: '+row['source_file'])
    color,w,h=re.search(r'stroke (#[0-9a-f]{6}); rasterized to (\d+)x(\d+)',row['modification']).groups()
    png=cairosvg.svg2png(bytestring=data.replace(b'currentColor',color.encode()),output_width=int(w),output_height=int(h))
    require(hashlib.sha256(png).hexdigest()==row['new_sha256'], 'Renderer/version differs; do not silently overwrite')
    Image.open(io.BytesIO(png)).verify()
    Path(row['runtime_path']).write_bytes(png)
