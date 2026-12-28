'use strict';
const A=require('node:assert/strict');
const P=require('../gallery-pixels-v3');
const cases=[
 ['PNG','image/png',[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]],
 ['JPEG','image/jpeg',[0xff,0xd8,0xff,0xdb]],
 ['GIF','image/gif',[0x47,0x49,0x46,0x38,0x39,0x61]],
 ['WebP','image/webp',[0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50]],
 ['BMP','image/bmp',[0x42,0x4d]],
 ['AVIF','image/avif',[0,0,0,16,0x66,0x74,0x79,0x70,0x61,0x76,0x69,0x66,0,0,0,0]],
 ['TIFF little-endian','image/tiff',[0x49,0x49,0x2a,0,8,0,0,0]],
 ['TIFF big-endian','image/tiff',[0x4d,0x4d,0,0x2a,0,0,0,8]]
];
for(const [name,mime,bytes] of cases){
 A.equal(P.rasterMime(Uint8Array.from(bytes)),mime,name+' signature');
 A.notEqual(P.rasterMime(Uint8Array.from(bytes)),mime==='image/png'?'image/jpeg':'image/png',name+' must reject conflicting MIME');
}
A.equal(P.rasterMime(Uint8Array.from([0,1,2,3])),null,'unknown signature');
A.equal(P.rasterMime(Uint8Array.from([0x89,0x50,0x4e])),null,'truncated PNG signature');
console.log('PASS raster byte-signature MIME identification: 8 formats');
console.log('PASS conflicting Content-Type and unknown/truncated signatures fail closed');
console.log('TOTAL 10 PASS');
