// Site-specific upload rules. Add a site here without changing the uploader runtime.
globalThis.JingSouUploadRules = {
  hosts: { "lens.google.com": "google-lens", "www.bing.com": "bing-visual", "yandex.com": "yandex", "ya.ru": "yandex-ru", "yandex.com.tr": "yandex-tr", "yandex.kz": "yandex-kz", "yandex.by": "yandex-by", "yandex.uz": "yandex-uz", "yandex.az": "yandex-az", "yandex.ge": "yandex-ge", "yandex.md": "yandex-md", "yandex.com.am": "yandex-am", "tineye.com": "tineye", "graph.baidu.com": "baidu", "lenso.ai": "lenso", "in.pinterest.com": "pinterest-lens", "www.pinterest.com": "pinterest-lens", "m.lianty.com": "lianty", "saucenao.com": "saucenao", "ascii2d.net": "ascii2d", "iqdb.org": "iqdb", "www.3d66.com": "3d66-image", "pic.sogou.com": "sogou-visual", "image.sogou.com": "sogou-visual" },
  engines: {
    "google-lens": { selectors: ["input[type=file][name=encoded_image]"], timeoutMs: 30000 }, "bing-visual": { selectors: ["#sb_fileinput[type=file]", "#sbi_file[type=file]"], timeoutMs: 30000 }, baidu: { selectors: ["input[type='file']"], timeoutMs: 30000 }, lenso: { selectors: ["input.upload-input[type=file]"], timeoutMs: 35000 }, "pinterest-lens": { selectors: ["#lens-file-upload[data-test-id='lens-file-upload'][type='file']", "input[data-test-id='lens-file-upload'][type='file']"], timeoutMs: 45000, needsLensOpen: false }, lianty: { selectors: ["input[type='file']"], timeoutMs: 35000 }, saucenao: { selectors: ["input[type='file']"], timeoutMs: 30000 }, ascii2d: { selectors: ["input[type='file']"], timeoutMs: 30000 }, iqdb: { selectors: ["input[type='file']"], timeoutMs: 30000 }, "3d66-image": { selectors: ["#newNavUploaderInput[type=file]"], timeoutMs: 35000 }, "sogou-visual": { selectors: ["input[type='file']"], timeoutMs: 30000 }, yandex: { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-ru": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-tr": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-kz": { selectors: ["input[type=file]#image-search.image-search__picker"], timeoutMs: 30000 }, "yandex-by": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-uz": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-az": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-ge": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-md": { selectors: ["input[type='file']"], timeoutMs: 30000 }, "yandex-am": { selectors: ["input[type='file']"], timeoutMs: 30000 }, tineye: { selectors: ["input[type='file']"], timeoutMs: 30000 }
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
  ...["us","uk","de","fr","jp","ca","au","hk"].map(code=>["bing-visual-"+code,"bing-visual"])
 ]));
 globalThis.JingSouUploadRules.canonicalEngineId=id=>typeof id==="string"&&Object.prototype.hasOwnProperty.call(aliases,id)?aliases[id]:id;
}

// R09: executable upload constraints and learning references share one source.
// Unknown provider limits stay unknown; they are not copied across families.
{
const uploadLimits=Object.freeze({
 lenso:Object.freeze({maxBytes:10485760,minWidth:200,minHeight:200}),
 // TinEye public web FAQ says 20 MB, without specifying decimal/binary units.
 // Use a conservative decimal cap; the documented format examples are not exhaustive.
 tineye:Object.freeze({maxBytes:20000000,source:'https://tineye.com/faq'}),
 // Public IQDB web form, not the rules for other IQDB subdomains.
 iqdb:Object.freeze({maxBytes:8192*1024,maxWidth:7500,maxHeight:7500,types:Object.freeze(['image/jpeg','image/png','image/gif']),source:'https://iqdb.org/'})
});
globalThis.JingSouUploadRules.limits=uploadLimits;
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
