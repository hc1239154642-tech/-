// Site-specific upload rules. Add a site here without changing the uploader runtime.
globalThis.JingSouUploadRules = {
  hosts: { "lens.google.com": "google-lens", "www.bing.com": "bing-visual", "yandex.com": "yandex", "ya.ru": "yandex-ru", "yandex.com.tr": "yandex-tr", "www.yandex.com.tr": "yandex-tr", "yandex.kz": "yandex-kz", "www.yandex.kz": "yandex-kz", "yandex.by": "yandex-by", "yandex.uz": "yandex-uz", "yandex.az": "yandex-az", "yandex.md": "yandex-md", "yandex.com.am": "yandex-am", "tineye.com": "tineye", "graph.baidu.com": "baidu", "lenso.ai": "lenso", "in.pinterest.com": "pinterest-lens", "www.pinterest.com": "pinterest-lens", "m.lianty.com": "lianty", "saucenao.com": "saucenao", "ascii2d.net": "ascii2d", "iqdb.org": "iqdb", "www.3d66.com": "3d66-image", "pic.sogou.com": "sogou-visual", "image.sogou.com": "sogou-visual" },
  engines: {
    "google-lens": { selectors: ["input[type=file][name=encoded_image]", "input[type=file][jsname=pvR4Pb]"], timeoutMs: 30000 }, "bing-visual": { selectors: ["#sb_fileinput[type=file]", "#sbi_file[type=file]"], timeoutMs: 30000 }, baidu: { selectors: ["input[type='file']"], timeoutMs: 30000 }, lenso: { selectors: ["input.upload-input[type=file]"], timeoutMs: 35000 }, "pinterest-lens": { selectors: ["#lens-file-upload[data-test-id='lens-file-upload'][type='file']", "input[data-test-id='lens-file-upload'][type='file']"], timeoutMs: 45000, needsLensOpen: false }, lianty: { selectors: ["input[type='file']"], timeoutMs: 35000 }, saucenao: { selectors: ["input[type='file']"], timeoutMs: 30000 }, ascii2d: { selectors: ["input[type='file']"], timeoutMs: 30000 }, iqdb: { selectors: ["input[type='file']"], timeoutMs: 30000 }, "3d66-image": { selectors: ["#newNavUploaderInput[type=file]"], timeoutMs: 35000 }, "sogou-visual": { selectors: ["input[type='file']"], timeoutMs: 30000 }, yandex: { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-ru": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-tr": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=file]#image-search.image-search__picker"], timeoutMs: 30000 }, "yandex-kz": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=file]#image-search.image-search__picker"], timeoutMs: 60000 }, "yandex-kz-reverse-images": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=file]#image-search.image-search__picker"], timeoutMs: 60000 }, "yandex-by": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-uz": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-az": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-md": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, "yandex-am": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type='file']"], timeoutMs: 30000 }, tineye: { selectors: ["input[type='file']"], timeoutMs: 30000 }
  }
};

for(const code of ["us","uk","de","fr","jp","ca","au","hk"])
 globalThis.JingSouUploadRules.engines["bing-visual-"+code]=globalThis.JingSouUploadRules.engines["bing-visual"];
for(const code of ["us","uk","de","fr","jp"]){
 globalThis.JingSouUploadRules.engines["pinterest-lens-"+code]=globalThis.JingSouUploadRules.engines["pinterest-lens"];
 if(code!=="us")globalThis.JingSouUploadRules.hosts[code+".pinterest.com"]="pinterest-lens-"+code;
}

// Exact catalog aliases used by both the runtime and the source-reference library.
{
 const aliases=Object.freeze(Object.fromEntries([
  ...["hk","jp","uk","de","fr","ca","au"].map(code=>["google-lens-"+code,"google-lens"]),
  ...["us","uk","de","fr","jp"].map(code=>["pinterest-lens-"+code,"pinterest-lens"]),
  ...["us","uk","de","fr","jp","ca","au","hk"].map(code=>["bing-visual-"+code,"bing-visual"]),
  ["yandex-kz-reverse-images","yandex-kz"]
 ]));
 globalThis.JingSouUploadRules.canonicalEngineId=id=>typeof id==="string"&&Object.prototype.hasOwnProperty.call(aliases,id)?aliases[id]:id;
}

// R09: executable upload constraints and learning references share one source.
// Unknown provider limits stay unknown; they are not copied across families.
{
const uploadLimits=Object.freeze({
 // The public web-upload product page states 10 MB and 200x200. The official
 // FAQ also says 100x100 and lists more formats. Keep the stricter web-page
 // threshold until a live browser upload resolves the discrepancy; do not
 // narrow the MIME list while the official sources conflict.
 lenso:Object.freeze({maxBytes:10000000,minWidth:200,minHeight:200,
  source:'https://lenso.ai/zh/page/reverse-image-search',
  additionalSources:Object.freeze(['https://api.lenso.ai/en/faq/about-lenso']),
  sourceConflict:Object.freeze({reportedMinimums:[100,200],enforcedMinimum:200,reportedTypes:[['image/jpeg','image/png','image/webp'],['image/jpeg','image/png','image/webp','image/tiff','image/heic','image/avif']],reason:'official FAQ and web product page differ; web product page used as conservative upload guard until live verification'}),
  documentedTypes:Object.freeze(['image/jpeg','image/png','image/webp','image/tiff','image/heic','image/avif']),
  productPageTypes:Object.freeze(['image/jpeg','image/png','image/webp']),formatPolicy:'official-sources-differ'}),
 // TinEye FAQ: 20 MB maximum; 100 px in either dimension is the hard floor.
 // 300 px is a recommendation, not a rejection threshold. Its format examples
 // are non-exhaustive, so they are documented but not enforced as a whitelist.
 tineye:Object.freeze({maxBytes:20000000,minWidth:100,minHeight:100,
  recommendedMinSide:300,documentedTypes:Object.freeze(['image/jpeg','image/png','image/gif','image/bmp','image/tiff','image/webp']),
  formatPolicy:'non-exclusive',source:'https://tineye.com/faq'}),
 // Public IQDB web form, not the rules for other IQDB subdomains.
 iqdb:Object.freeze({maxBytes:8192*1024,maxWidth:7500,maxHeight:7500,types:Object.freeze(['image/jpeg','image/png','image/gif']),source:'https://iqdb.org/'})
});
// Explicit evidence is separate from executable limits. These providers expose
// web file upload, but no public numeric web-upload cap was found. API quotas
// must never be copied into browser-upload constraints.
const limitEvidence=Object.freeze({
 // The public 3D66 web search product is distinct from the desktop library
 // and the material-publishing upload service. No numeric cap is documented.
 '3d66-image':Object.freeze({status:'official-web-formats-only',source:'https://www.3d66.com/sotu',documentedTypes:Object.freeze(['image/jpeg','image/png']),note:'Official image-search page lists JPG/JPEG/PNG and local file, drag, screenshot and image URL input. No numeric cap is stated. Reference only; existing runtime conversion is unchanged.'}),
 lianty:Object.freeze({status:'desktop-workflow-not-web-upload',source:'https://www.lianty.com/localguide.html',additionalSources:Object.freeze(['https://www.lianty.com/?isappinstalled=0']),note:'Official local-search instructions require the desktop client; the local search product does not require cloud upload. This is not a browser-upload contract. Keep existing blocked-web preflight.'}),
 'sogou-visual':Object.freeze({status:'official-image-query-help-no-numeric-limit',source:'https://help.sogou.com/h5/pages/help/picture',note:'Official help describes camera-based picture search. It does not establish a numeric upload limit or pagination contract; reference only.'}),
 baidu:Object.freeze({status:'community-claim-unverified',reportedMaxBytes:5000000,source:'https://developer.baidu.com/article/detail.html?id=9437911',note:'Community-authored developer-center article, not a current product upload contract. Advisory only; do not enforce before live verification.'}),
 google:Object.freeze({status:'no-numeric-limit-in-official-help',source:'https://support.google.com/websearch/answer/1325808?hl=en-GB',note:'Official computer help documents upload, drag/drop and image-URL search, but publishes no numeric file-size or dimension cap.'}),
 bing:Object.freeze({status:'no-numeric-limit-in-official-help',source:'https://support.microsoft.com/en-us/bing/using-bing-visual-search',note:'Official Microsoft help documents upload, drag/drop, webcam and image-URL input, but publishes no numeric file-size or dimension cap.'}),
 yandex:Object.freeze({status:'no-numeric-limit-in-official-help',source:'https://yandex.com/support/browser/en/search-and-browse/search-image',note:'Official Yandex Browser help documents selecting an image from the computer, but publishes no numeric file-size or dimension cap.'}),
 pinterest:Object.freeze({status:'pin-based-flow-no-local-file-limit-published',source:'https://help.pinterest.com/en-gb/article/use-visual-search-features',note:'Official help describes visual search on existing Pins and selecting/cropping objects; it does not document a local-file upload size limit for this flow.'}),
 saucenao:Object.freeze({status:'no-public-web-file-limit-found',source:'https://saucenao.com/',note:'The public web form exposes file selection; no file-size or dimension ceiling is stated. API request quotas are not web-upload limits.'}),
 ascii2d:Object.freeze({status:'no-public-web-file-limit-found',source:'https://ascii2d.net/',note:'The public form exposes local-file and image-URL search; no file-size or dimension ceiling is stated.'})
});
globalThis.JingSouUploadRules.limits=uploadLimits;
globalThis.JingSouUploadRules.limitEvidence=limitEvidence;
globalThis.JingSouUploadRules.checkSource=async function(engineId,blob,decode){
  const rule=Object.prototype.hasOwnProperty.call(uploadLimits,engineId)?uploadLimits[engineId]:null;
  if(!rule)return {ok:true};
  if(!Number.isSafeInteger(blob?.size)||blob.size<=0||blob.size>rule.maxBytes)return {ok:false,reason:'size'};
  if(rule.types&&!rule.types.includes(String(blob?.type||'').toLowerCase()))return {ok:false,reason:'format'};
  if(typeof decode!=='function')return {ok:false,reason:'decode'};
  let bitmap,result;
  try{
    bitmap=await decode(blob);
    result=(!Number.isSafeInteger(bitmap?.width)||!Number.isSafeInteger(bitmap?.height)||bitmap.width<(rule.minWidth??1)||bitmap.height<(rule.minHeight??1)||bitmap.width>(rule.maxWidth??Infinity)||bitmap.height>(rule.maxHeight??Infinity))
      ?{ok:false,reason:'dimensions'}:{ok:true};
  }catch{result={ok:false,reason:'decode'};}
  // Cleanup is part of the source-validation boundary. A failing close must
  // fail closed with a classified result, never escape as an unhandled error.
  try{bitmap?.close?.();}catch{return {ok:false,reason:'cleanup'};}
  return result;
};
}
