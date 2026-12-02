/* JingSou shared identity contract. IDs are opaque except assetId, which is content-addressed by verified bytes. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.JingSouIdentity=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const KINDS=new Set(['task','run','gallery','item','evidence','source','verification','session','event','document']);
  const HEX=/^[a-f0-9]{64}$/i;
  function required(value,name,max=512){
    if(typeof value!=='string'||!value.trim()||value.length>max||value!==value.trim())throw Error(name+' invalid');
    return value;
  }
  function id(value,name){return required(value,name,512);}
  function createId(kind,cryptoProvider){
    if(!KINDS.has(kind))throw Error('identity kind unsupported');
    const c=cryptoProvider||(typeof globalThis!=='undefined'?globalThis.crypto:null);
    if(!c||typeof c.randomUUID!=='function')throw Error('secure randomUUID unavailable');
    return kind+':'+c.randomUUID();
  }
  function assertSha256(value){if(typeof value!=='string'||!HEX.test(value))throw Error('asset SHA-256 invalid');return value.toLowerCase();}
  async function assetIdFromBytes(bytes,cryptoProvider){
    const c=cryptoProvider||(typeof globalThis!=='undefined'?globalThis.crypto:null);
    if(!c||!c.subtle||typeof c.subtle.digest!=='function')throw Error('WebCrypto SHA-256 unavailable');
    let input;
    if(bytes instanceof ArrayBuffer)input=bytes;
    else if(ArrayBuffer.isView(bytes))input=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
    else if(bytes&&typeof bytes.arrayBuffer==='function')input=await bytes.arrayBuffer();
    else throw Error('actual image bytes required');
    if(!input.byteLength)throw Error('empty image bytes rejected');
    const digest=await c.subtle.digest('SHA-256',input);
    return 'asset:sha256:'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function createActionEventId(sessionId,documentId,sequence){
    id(sessionId,'sessionId');id(documentId,'documentId');
    if(!Number.isSafeInteger(sequence)||sequence<1)throw Error('event sequence invalid');
    return 'event:'+JSON.stringify([sessionId,documentId,sequence]);
  }
  function validateRefs(value){
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('identity record invalid');
    const requiredKeys=['searchTaskId','engineRunId','galleryId','galleryItemId','evidenceId','sourceId','verificationId','sessionId'];
    for(const key of requiredKeys)id(value[key],key);
    if(value.assetId!==null&&value.assetId!==undefined){
      if(typeof value.assetId!=='string'||!value.assetId.startsWith('asset:sha256:'))throw Error('assetId invalid');
      assertSha256(value.assetId.slice('asset:sha256:'.length));
    }
    if(value.engineRunId===value.searchTaskId)throw Error('engineRunId must be distinct from searchTaskId');
    if(value.galleryItemId===value.galleryId)throw Error('galleryItemId must be distinct from galleryId');
    return Object.freeze({
      searchTaskId:value.searchTaskId,engineRunId:value.engineRunId,galleryId:value.galleryId,
      galleryItemId:value.galleryItemId,assetId:value.assetId||null,evidenceId:value.evidenceId,
      sourceId:value.sourceId,verificationId:value.verificationId,sessionId:value.sessionId
    });
  }
  function createIdentitySet(cryptoProvider){
    const task=createId('task',cryptoProvider),gallery=createId('gallery',cryptoProvider);
    return validateRefs({
      searchTaskId:task,engineRunId:createId('run',cryptoProvider),galleryId:gallery,
      galleryItemId:createId('item',cryptoProvider),assetId:null,evidenceId:createId('evidence',cryptoProvider),
      sourceId:createId('source',cryptoProvider),verificationId:createId('verification',cryptoProvider),
      sessionId:createId('session',cryptoProvider)
    });
  }
  return Object.freeze({version:1,createId,assertSha256,assetIdFromBytes,createActionEventId,validateRefs,createIdentitySet});
});
