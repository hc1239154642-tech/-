'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');

const background=fs.readFileSync('background.js','utf8');
const gallery=fs.readFileSync('gallery.js','utf8');
const start=background.indexOf('const googleLink = (raw, imageLinks) => {');
const end=background.indexOf('\n      for (const img',start);
A.ok(start>=0&&end>start,'Google source helpers remain inside the production collector');
const helperSource=background.slice(start,end);
const publisherUrl=raw=>{
  try{
    const u=new URL(raw);
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return '';
    if(/(^|\.)(?:google\.[a-z.]+|gstatic\.com|googleusercontent\.com)$/.test(u.hostname))return '';
    return u.href;
  }catch{return '';}
};
const publisherPageUrl=raw=>{
  const value=publisherUrl(raw);if(!value)return '';
  try{return /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?|svg)$/i.test(new URL(value).pathname)?'':value;}catch{return '';}
};
const location={href:'https://www.google.com/search?tbm=isch&q=landscape'};
const helpers=new Function('URL','location','publisherUrl','publisherPageUrl',
  helperSource+'\nreturn {googleLink,googleSourcePage};')(URL,location,publisherUrl,publisherPageUrl);
const image='https://encrypted-tbn0.gstatic.com/images?q=tbn:abc';
const page='https://publisher.example/projects/landscape';
const imageLinks=[image,'https://cdn.publisher.example/photo.jpg'];
function node(attrs={},parent=null,anchors=[],images=1){
  return {
    parentElement:parent,
    getAttribute(name){return Object.hasOwn(attrs,name)?attrs[name]:null;},
    querySelectorAll(selector){return selector==='a[href]'?anchors:selector==='img'?Array.from({length:images},()=>({})):[];}
  };
}
function anchor(href){return {href};}

A.equal(helpers.googleLink('https://www.google.com/imgres?imgurl='+encodeURIComponent(image)+'&imgrefurl='+encodeURIComponent(page),imageLinks),page);
A.equal(helpers.googleLink('https://www.google.com/url?q='+encodeURIComponent(page),imageLinks),page);
A.equal(helpers.googleLink(page,imageLinks),page);
A.equal(helpers.googleLink('https://www.google.com/imgres?imgurl='+encodeURIComponent(image),imageLinks),'');

const imgWithLpage=node({'data-lpage':page});
A.equal(helpers.googleSourcePage(imgWithLpage,null,[],imageLinks,null),page);
const meta=node({'data-m':JSON.stringify({purl:page})});
const imgInMeta=node({},meta);
A.equal(helpers.googleSourcePage(imgInMeta,meta,[],imageLinks,null),page);
const card=node({},null,[anchor(page)]);
const imgInCard=node({},card);
A.equal(helpers.googleSourcePage(imgInCard,card,[anchor(page)],imageLinks,null),page);
const wrapped=new URL('https://www.google.com/imgres?imgurl='+encodeURIComponent(image)+'&imgrefurl='+encodeURIComponent(page));
A.equal(helpers.googleSourcePage(node(),null,[],imageLinks,wrapped),page);

A.equal(helpers.googleSourcePage(node(),null,[anchor('https://www.google.com/search?tbm=isch&q=x')],imageLinks,null),'');
A.equal(helpers.googleSourcePage(node(),null,[anchor(image)],imageLinks,null),'');
A.equal(helpers.googleSourcePage(node(),null,[anchor('https://user:pass@publisher.example/private')],imageLinks,null),'');
A.equal(helpers.googleSourcePage(node(),null,[anchor('https://publisher.example/photo.jpg')],imageLinks,null),'');
A.equal(helpers.googleSourcePage(node(),null,[anchor('https://publisher.example/projects/landscape')],['https://publisher.example/projects/landscape'],null),'');

A.match(background,/sourcePageStatus:source\?"found":"missing"/);
A.match(background,/sourcePageStatus:\(chosen\.sourcePage\|\|existing\.sourcePage/);
A.match(background,/const source\\s*=\\s*engineId\\.startsWith\\("google-"\\)\\s*\\?\\s*publisherPageUrl\\(sourcePage\\)\\s*:\\s*publisherUrl\\(sourcePage\\)/);
A.match(background,/const source = googleSourcePage\(img, card, distinctLinks, imageLinks, wrapped\);/);
A.match(gallery,/Google 来源缺失/);
A.match(gallery,/createUnavailableSourceBadge\(image\)/);

console.log('PASS Google source URL extraction: wrapped imgrefurl, /url?q, data-lpage, metadata purl, card anchors');
console.log('PASS Google source URL rejection: search page, image/CDN URL, credentials, image-file URL, source/image collision');
console.log('PASS provenance status persists through candidate merge and unavailable-source UI is explicit');
console.log('TOTAL 3 groups PASS (production helper extracted; DOM fixtures synthetic; no live Google page)');
