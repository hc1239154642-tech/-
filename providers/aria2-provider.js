/* JingSou optional aria2 download-provider contract. Prototype only: NO direct network requests.
 * Transport must be an explicitly approved Chrome Native Messaging host.
 * This module never sends credentials or logs downloadable URLs.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.JingSouAria2Provider=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const STATES=Object.freeze({active:"downloading",waiting:"queued",paused:"paused",
  complete:"completed",error:"interrupted",removed:"canceled"});
const DEFAULTS=Object.freeze({concurrency:4,connections:4,retries:2});
function bounded(n,min,max,fallback){
  const val=Number(n);return Number.isFinite(val)?Math.max(min,Math.min(max,Math.floor(val))):fallback;
}
function validateUrl(value){
  if(typeof value!=="string"||value.length>8192)throw new Error("INVALID_URL");
  let url;try{url=new URL(value);}catch{throw new Error("INVALID_URL");}
  // Only authenticated public HTTPS resources in the prototype. Reject IP literals,
  // internal hostname suffixes, userinfo and hash fragments.
  const host=url.hostname.toLowerCase();
  if(url.protocol!=="https:"||url.username||url.password||url.hash||
      !host.includes(".")||/^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)||
      /(?:\.local|\.localhost|\.internal|\.test|\.invalid)$/.test(host)||
      /^\[/.test(host)||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host))throw new Error("UNSAFE_DOWNLOAD_URL");
  return url.href;
}
function normalizeSettings(input={}){
  return {concurrency:bounded(input.concurrency,1,12,DEFAULTS.concurrency),
    connections:bounded(input.connections,1,16,DEFAULTS.connections),
    retries:bounded(input.retries,0,5,DEFAULTS.retries)};
}
function parseStatus(status,identity){
  if(!status||typeof status!=="object")throw new Error("INVALID_PROVIDER_STATUS");
  const state=STATES[status.status]||"unknown";
  const nonneg=v=>Math.max(0,Number(v)||0);
  return {provider:"aria2",providerJobId:String(status.gid||identity.providerJobId||""),
    taskId:identity.taskId,resultId:identity.resultId,status:state,
    bytesReceived:nonneg(status.completedLength),totalBytes:nonneg(status.totalLength),
    speedBytesPerSec:state==="downloading"?nonneg(status.downloadSpeed):0,
    errorCategory:status.status==="error"?"DOWNLOAD_INTERRUPTED":null,
    // The aria2 'complete' state alone cannot establish pixel quality.
    verification:"unverified"};
}
class Aria2Provider {
  constructor(transport){if(typeof transport!=="function")throw new TypeError("transport required");this.transport=transport;}
  async request(op,args){
    const response=await this.transport({protocol:"jingsou-provider-v1",provider:"aria2",op,args});
    if(!response||response.ok!==true)throw new Error(String(response?.errorCode||"ARIA2_UNAVAILABLE"));
    return response.data;
  }
  async capabilities(){return this.request("capabilities",{});}
  async enqueue({taskId,resultId,url,settings={}}){
    if(!taskId||!resultId)throw new Error("MISSING_RESULT_ID");
    const link=validateUrl(url),options=normalizeSettings(settings);
    const data=await this.request("enqueue",{taskId:String(taskId).slice(0,140),
      resultId:String(resultId).slice(0,140),url:link,settings:options});
    if(!/^[a-f\d]{16}$/i.test(String(data?.gid||"")))throw new Error("INVALID_GID");
    return {provider:"aria2",providerJobId:data.gid,taskId:String(taskId),resultId:String(resultId),
      status:"queued",verification:"unverified"};
  }
  async getStatus(job){
    if(!/^[a-f\d]{16}$/i.test(String(job?.providerJobId||"")))throw new Error("INVALID_GID");
    const result=await this.request("status",{gid:job.providerJobId});
    return parseStatus(result,job);
  }
  async pause(job){return this._control("pause",job);}
  async resume(job){return this._control("resume",job);}
  async cancel(job){return this._control("cancel",job);}
  async _control(op,job){
    if(!/^[a-f\d]{16}$/i.test(String(job?.providerJobId||"")))throw new Error("INVALID_GID");
    return this.request(op,{gid:job.providerJobId});
  }
}
return {Aria2Provider,validateUrl,normalizeSettings,parseStatus,STATES};
});
