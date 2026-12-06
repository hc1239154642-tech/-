'use strict';
const A=require('node:assert/strict');
const C=require('../adapters/result-confirmation.js');
let pass=0;
function t(name,fn){fn();pass++;console.log('PASS',pass,name);}
const good={engineId:'saucenao',url:'https://img.example/thumb.jpg',sourcePage:'https://source.example/work/1'};
t('recognized result route plus one valid collected image confirms media',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[good],uploadInputAccepted:true});
 A.deepEqual(x,{confirmed:true,code:'RESULT_IMAGES_CONFIRMED',count:1});
});
t('unrecognized route never confirms even when images exist',()=>{
 const x=C.check({engineId:'saucenao',route:false,images:[good],uploadInputAccepted:true});
 A.equal(x.confirmed,false);A.equal(x.code,'RESULT_ROUTE_UNCONFIRMED');A.equal(x.count,0);
});
t('unaccepted upload never confirms result media',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[good],uploadInputAccepted:false});
 A.equal(x.confirmed,false);A.equal(x.code,'UPLOAD_NOT_CONFIRMED');A.equal(x.count,0);
});
t('explicit provider rejection takes precedence over parsed media',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[good],siteError:true,uploadInputAccepted:true});
 A.equal(x.confirmed,false);A.equal(x.code,'SITE_REJECTED_UPLOAD');A.equal(x.count,0);
});
t('empty parser output remains unconfirmed',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[],uploadInputAccepted:true});
 A.equal(x.confirmed,false);A.equal(x.code,'RESULT_PARSE_EMPTY');
});
t('suggestions avatars and navigation images are excluded',()=>{
 const images=[
  {...good,isSuggestion:true},
  {...good,isAvatar:true},
  {...good,isNavigation:true}
 ];
 A.equal(C.check({engineId:'saucenao',route:true,images,uploadInputAccepted:true}).confirmed,false);
});
t('invalid schemes and credential-bearing URLs are rejected',()=>{
 for(const url of ['javascript:alert(1)','data:image/png;base64,AAAA','https://user:pass@img.example/a.jpg','not-a-url']){
  A.equal(C.validImage({url}),false,url);
 }
});
t('images explicitly attributed to another engine are ignored',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[{...good,engineId:'iqdb'}],uploadInputAccepted:true});
 A.equal(x.confirmed,false);A.equal(x.code,'RESULT_PARSE_EMPTY');
});
t('duplicate image URLs differing only by fragment count once',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[
  {...good,url:'https://img.example/a.jpg#thumb'},
  {...good,url:'https://img.example/a.jpg#full'}
 ],uploadInputAccepted:true});
 A.equal(x.confirmed,true);A.equal(x.count,1);
});
t('explicit original candidate is accepted as a media candidate but not promoted to verified original',()=>{
 const x=C.check({engineId:'saucenao',route:true,images:[{engineId:'saucenao',url:'https://img.example/thumb.jpg',originalCandidateUrl:'https://cdn.example/full.jpg',originalLinkStatus:'candidate'}],uploadInputAccepted:true});
 A.equal(x.confirmed,true);A.equal(x.count,1);
 A.equal(C.validImage({url:'https://img.example/thumb.jpg',originalCandidateUrl:'https://cdn.example/full.jpg',originalLinkStatus:'candidate'}),true);
});
console.log('TOTAL',pass,'PASS 0 FAIL');
