#!/usr/bin/env python3
"""Produce original JingSou extension icons, no third-party logo or package needed."""
import math
import struct
import zlib
from pathlib import Path

SAMPLES=4

def mix(a,b,t):
    return tuple(a[i]*(1-t)+b[i]*t for i in range(3))

def roundrect(x,y,x0,y0,x1,y1,r):
    cx=(x0+x1)/2;cy=(y0+y1)/2
    qx=abs(x-cx)-(x1-x0)/2+r
    qy=abs(y-cy)-(y1-y0)/2+r
    return math.hypot(max(qx,0),max(qy,0))+min(max(qx,qy),0)-r

def segment(x,y,x0,y0,x1,y1,r):
    dx=x1-x0;dy=y1-y0
    u=max(0,min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-x0-u*dx,y-y0-u*dy)-r

def pixel(x,y):
    if roundrect(x,y,2.5,2.5,125.5,125.5,27)>0:return (0,0,0,0)
    c=mix((26,34,68),(50,61,122),max(0,min(1,(y+x*.25)/150)))
    if 16<x<114 and 11<y<97 and 36.5<math.hypot(x-61,y-58)<41.5:
        c=mix(c,(81,106,169),.25)
    d=math.hypot(x-56.5,y-54)
    if d<30.5:
        c=(249,252,255)
        if d<21.5:c=(40,60,113)
        if d<12:c=mix((40,60,113),(46,110,157),(12-d)/12)
        if math.hypot(x-56,y-52)<6.5:c=(89,227,224)
    if segment(x,y,78,78,100,101,8.2)<0:c=(89,227,224)
    if segment(x,y,82,82,99,99,3.2)<0:c=(43,165,184)
    if 96<x<115 and 19<y<41:
        star=min(abs(x-106)/3.1+abs(y-29.5)/10.5,abs(x-106)/10.5+abs(y-29.5)/3.1)
        if star<1:c=(247,192,93)
    return tuple(map(int,c))+(255,)

def chunk(tag,data):
    return struct.pack('!I',len(data))+tag+data+struct.pack('!I',zlib.crc32(tag+data)&0xffffffff)

def encode_png(size,rows):
    raw=b''.join(b'\x00'+bytes(channel for rgba in row for channel in rgba) for row in rows)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',size,size,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')

def build(output):
    output.mkdir(parents=True,exist_ok=True)
    for size in (16,32,128):
        rows=[]
        for py in range(size):
            row=[]
            for px in range(size):
                acc=[0,0,0,0]
                for sy in range(SAMPLES):
                    for sx in range(SAMPLES):
                        x=(px+(sx+.5)/SAMPLES)*128/size
                        y=(py+(sy+.5)/SAMPLES)*128/size
                        for i,v in enumerate(pixel(x,y)):acc[i]+=v
                row.append(tuple(int(round(v/(SAMPLES*SAMPLES))) for v in acc))
            rows.append(row)
        path=output/f'icon{size}.png'
        path.write_bytes(encode_png(size,rows))
        print(f'Generated {path} ({path.stat().st_size} bytes)')

if __name__=='__main__':
    build(Path(__file__).resolve().parents[1]/'icons')
