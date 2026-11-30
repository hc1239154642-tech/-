/* N01: research leads, not host acceptance. No private endpoint guesses. */
(function(root){'use strict';
const raw=[
['v4-picdetective','Pic Detective','国际','reverse','research','provider-doc','https://picdetective.com/','https://picdetective.com/terms','临时上传链接可能被持有者访问；Terms 仅允许个人非商业使用，商业集成第三方应用须事先取得书面授权。镜搜不自动提交、不集成其搜索服务。'],
['v4-rimg','RIMG','国际','reverse','manual','provider-doc','https://rimg.us/','https://rimg.us/','官网有上传入口，独立索引及转发待核；仅非保密测试图。'],
['v4-reversely','Reversely.ai','国际','reverse','research','provider-doc','https://www.reversely.ai/','https://www.reversely.ai/terms-of-service','仅研究非人脸图像检索；人脸功能不接入。'],
['v4-imagereverse','ImageReverse','国际','reverse','research','provider-doc','https://imagereverse.net/','https://imagereverse.net/','官网声明上传；不接入人脸功能，保留政策待核。'],
['v4-duplichecker','DupliChecker','国际','reverse','research','provider-doc','https://www.duplichecker.com/reverse-image-search.php','https://www.duplichecker.com/reverse-image-search.php','可能聚合其他引擎；不自动上传。'],
['v4-reverly','Reverly','国际','reverse','research','provider-doc','https://www.reverly.ai/','https://www.reverly.ai/','独立服务名称；不接入人脸功能，保留政策待核。'],
['v4-alibaba','Alibaba.com','中国','product','manual','provider-doc','https://www.alibaba.com/','https://seller.alibaba.com/businessblogs/a-current-guide-to-buying-alibabacom-products-that-are-ready-to-ship-px0se665','官方卖家指南明确商品搜索栏可用 Upload Image 从本地图片找产品；人工交接，账户状态、地区可用性及自动化授权仍待核。'],
['v4-etsy','Etsy','美国','product','research','mobile-doc','https://www.etsy.com/','https://www.etsy.com/pl/news/cant-describe-what-youre-looking-for-search-with-images-instead-dupe','历史官方移动端说明，当前桌面能力未知。'],
['v4-ebay','eBay','美国','product','research','mobile-doc','https://www.ebay.com/','https://pages.ebay.com/mobile-app/','eBay 官方 App 页面确认 Search with pics：用户可在手机 App 上传图片查找匹配商品；当前为移动端入口证据，不推定桌面网页可上传，也不启用浏览器自动提交。'],
['v4-aliexpress','AliExpress','中国','product','research','community-list','https://www.aliexpress.com/','https://www.aiprice.com/resources/feature/doc/search_by_image.html','AiPrice 官方说明支持跨平台商品图搜索；这是第三方聚合入口，不证明 AliExpress 自有网页或 API 开放图片搜索。'],
['v4-taobao','淘宝','中国','product','research','community-list','https://www.taobao.com/','https://www.aiprice.com/resources/feature/doc/search_by_image.html','AiPrice 官方说明支持 Taobao Lite 图片搜索；属于第三方聚合/扩展能力，不证明淘宝桌面站开放通用上传接口。'],
['v4-1688','1688','中国','product','research','community-list','https://www.1688.com/','https://www.aiprice.com/resources/feature/doc/search_by_image.html','AiPrice 官方说明支持 1688 商品图搜索；属于第三方聚合/扩展能力，不证明 1688 桌面站开放通用上传接口。'],
['v4-amazon','Amazon','美国','product','research','mobile-doc','https://www.amazon.com/','https://www.aboutamazon.com/news/retail/how-to-use-amazon-lens','Amazon 官方确认 Amazon Lens 可从相册上传图片查找相似商品；官方说明入口为 Amazon Shopping App（iOS/Android），不把 App 功能误标为桌面网页上传能力。'],
['v4-aliprice','AiPrice（原 AliPrice）','国际','product','research','provider-doc','https://www.aiprice.com/Search/','https://www.aiprice.com/resources/feature/doc/search_by_image.html','官方于 2026-02-05 公告品牌升级为 AiPrice；官方文档支持本地图片上传、粘贴、拖拽、网页图片/右键/截图搜索。它是跨平台聚合工具，不代表各目标商城原生接口开放。'],
['v4-searchbyimage','SearchByImage.com','国际','product','research','provider-doc','https://searchbyimage.com/','https://searchbyimage.com/?lang=en','商品聚合平台，来源及图片保留待核。'],
['v4-cloudinary','Cloudinary Visual Search','国际','api','research','provider-doc','https://cloudinary.com/','https://cloudinary.com/documentation/visual_search','仅自有产品环境/索引，不是全网反搜。'],
['v4-claude','Claude','国际','semantic','semantic','provider-doc','https://claude.ai/','https://support.claude.com/en/articles/8241126-upload-files-to-claude','官方图片上传；联网权限独立确认。'],
['v4-copilot','Microsoft Copilot','国际','semantic','research','provider-doc','https://copilot.microsoft.com/','https://support.microsoft.com/en-us/microsoft-copilot/using-image-generation-in-microsoft-copilot','图片输入说明不证明实际联网反搜。'],
['v4-adobe-stock-api','Adobe Stock API','美国','api','research','provider-doc','https://developer.adobe.com/stock/docs/','https://developer.adobe.com/stock/docs/api/11-search-reference','官方相似图 POST，授权及参数另验，与网页同平台。'],
['v4-shutterstock-api','Shutterstock API','美国','api','api-offline','provider-doc','https://api-reference.shutterstock.com/','https://api-reference.shutterstock.com/','官方两阶段图片上传协议；须获得访问许可，与网页同平台。']
];
function catalog(base,expansion){const list=expansion.catalog(base).map(x=>x.id==='v4-istock'?{...x,mode:'manual',evidence:'provider-doc',source:'https://www.istockphoto.com/search-guide',note:'官方 Search by Image 上传入口及视觉相似结果已确认；上传限制、隐私政策和自动适配仍待实测，素材许可逐项核验。'}:x.id==='v4-google-cloud-vision'?{...x,mode:'api-offline'}:x);return Object.freeze([...list,...raw.map(([id,name,region,kind,mode,evidence,home,source,note])=>({id,name,region,kind,mode,evidence,home,source,note,enabled:false,hostVerified:false,collectionVerified:false}))].map(Object.freeze));}
const api={catalog};if(typeof module==='object'&&module.exports)module.exports=api;else root.V4CandidatesN=api;
})(globalThis);
