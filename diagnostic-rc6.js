/* RC6 privacy-safe rule triage.
 * Hints are workflow suggestions, not proof of remote cause or server status.
 * Operates on the already-sanitized Bug-chain timeline, never raw DOM/URLs.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouRC6Triage=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const safeCode=value=>{
 const word=String(value||"").toUpperCase();
 if(!/^[A-Z][A-Z0-9_]{2,60}$/.test(word))return "UNKNOWN";
 return /^(?:SITE_|YANDEX_|UPLOAD_|VISUAL_|RESULT_|IMAGE_|DOWNLOAD_|NETWORK_|LOCAL_|PAGE_|SEARCH_|TASK_|SELECTED_IMAGE_|PINTEREST_|FILE_|AUTH|UNKNOWN|ERROR|WAIT_|AUTO_|COLLECT_)/.test(word)?word:"UNKNOWN";
};
const safeEngine=value=>{
 const id=String(value||"");
 return /^[a-z][a-z0-9_-]{1,45}$/i.test(id)?id:"unknown";
};
const terminal=new Set(["failed","partial","site-unreachable","verification-required","interrupted"]);
const cases=[
 [/SITE_REQUIRES_VERIFICATION|CAPTCHA|LOGIN_REQUIRED/,
  "site-interaction","manual-required","网站可能要求登录或人工验证；不得自动绕过"],
 [/YANDEX_UPLOAD_NOT_CONFIRMED|UPLOAD_INPUT_EMPTY|UPLOAD_CONTROL_NOT_FOUND|VISUAL_ENTRY_NOT_FOUND/,
  "upload-entry","action-needed","未证实图片上传完成；核对识图按钮、文件控件和地区语言"],
 [/RESULT_ROUTE_UNCONFIRMED|RESULT_PARSE_EMPTY|RESULT_CONTEXT_CHANGED/,
  "result-route","investigate","页面进入或结果采集尚未证实；保存最小复现和结果页证据"],
 [/SELECTED_IMAGE_TOO_LARGE|SELECTED_IMAGE_SOURCE_TOO_LARGE|SELECTED_IMAGE_DECODE_TOO_LARGE/,
  "image-upload-size","action-needed","原图太大或像素超出安全范围；尝试选择预览图搜索，不影响原图下载"],
 [/SELECTED_IMAGE_EMPTY|SELECTED_IMAGE_INVALID_FORMAT|SELECTED_IMAGE_MIME_MISMATCH|SELECTED_IMAGE_DECODE_FAILED/,
  "image-upload-invalid","investigate","图片源返回空内容或非真实图片文件；检查 CDN 和图片格式，不判为 14MB 超限"],
 [/IMAGE_LOAD_FAILED|IMAGE_UNAVAILABLE|TIMEOUT_OR_UNAVAILABLE|EXPIRED_CDN|ACCESS_DENIED/,
  "remote-image","investigate","原图候选无法读取；保留候选回退与实际像素核验，勿判为低清"],
 [/DOWNLOAD_INTERRUPTED|NETWORK_ERROR|LOCAL_FILE_ERROR|FILE_NO_SPACE/,
  "download","action-needed","浏览器下载未完成；查看本地下载记录与下载质量账本"],
 [/PAGE_LOAD_TIMEOUT|PAGE_COLLECTION_FAILED|SEARCH_TAB_REMOVED/,
  "collector","investigate","页面或采集流程异常；核对是否网站改版、标签页关闭或加载超时"]
];
function triage(chain){
 const timeline=Array.isArray(chain?.timeline)?chain.timeline:[];
 const faults=timeline.filter(e=>terminal.has(e?.status)&&e?.stage);
 const latest=timeline[timeline.length-1]||{};
 const lastFault=faults[faults.length-1]||{};
 const code=safeCode(lastFault.errorCode||chain?.errorCode||"UNKNOWN");
 const stage=safeCode(lastFault.stage||chain?.failureStage||"UNKNOWN");
 const engineId=safeEngine(chain?.engineId||"unknown");
 const hasImages=timeline.some(e=>e?.stage==="RESULT_IMAGES_CONFIRMED"&&Number(e.count)>0);
 const recovered=Boolean(faults.length&&hasImages&&
   timeline.findLastIndex(e=>e?.stage==="RESULT_IMAGES_CONFIRMED"&&Number(e.count)>0)>
     timeline.lastIndexOf(lastFault));
 let category="uncategorized",level=faults.length?"investigate":"no-error";
 let hint=faults.length?"暂无法从脱敏日志判定具体原因，请对照实机截图与站点状态":
  "无已识别错误；是否真正有图片命中仍要查看结果数量";
 for(const [pattern,kind,risk,message] of cases){
  if(pattern.test(code)||pattern.test(stage)){category=kind;level=risk;hint=message;break;}
 }
 if(recovered){level="recovered";hint="后续已采集到实际图片；保留历史失败，但当前不应继续标记为未恢复故障";}
 return {category,level,recovered,diagnosticHint:hint,
   fingerprint:faults.length?["RC6",engineId,stage,code].join("_"):"",
   evidence:"rule-based-from-sanitized-stages-only"};
}
return {triage};
});
