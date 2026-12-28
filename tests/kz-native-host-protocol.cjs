'use strict';
const assert=require('node:assert/strict');
let assertionCount=0;
const A={ok(...args){assertionCount++;return assert.ok(...args)},equal(...args){assertionCount++;return assert.equal(...args)}};
const {spawn}=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');

async function main(){
  const exe=process.argv[2];
  if(!exe)throw Error('usage: node tests/kz-native-host-protocol.cjs <host.exe>');
  const child=spawn(exe,[],{stdio:['pipe','pipe','pipe']});
  const exitPromise=new Promise(resolve=>child.once('exit',resolve));
  let buffer=Buffer.alloc(0),stderr='';
  const pending=new Map();
  child.stderr.on('data',chunk=>stderr+=chunk.toString('utf8'));
  child.stdout.on('data',chunk=>{
    try{
      buffer=Buffer.concat([buffer,chunk]);
      while(buffer.length>=4){
        const size=buffer.readInt32LE(0);
        if(size<=0||size>1024*1024)throw Error('HOST_REPLY_LENGTH_INVALID');
        if(buffer.length<4+size)break;
        const reply=JSON.parse(buffer.subarray(4,4+size).toString('utf8'));
        buffer=buffer.subarray(4+size);
        const wait=pending.get(reply.requestId);
        if(wait){pending.delete(reply.requestId);clearTimeout(wait.timer);wait.resolve(reply);}
        else if(pending.size){
          for(const [expectedId,orphan] of pending){pending.delete(expectedId);clearTimeout(orphan.timer);orphan.reject(Error('HOST_REPLY_ID_MISMATCH:'+String(reply.requestId)+' code='+String(reply.code)));}
        }
      }
    }catch(error){
      for(const wait of pending.values()){clearTimeout(wait.timer);wait.reject(error);}
      pending.clear();
      child.kill();
    }
  });
  child.on('exit',(code,signal)=>{
    for(const wait of pending.values()){clearTimeout(wait.timer);wait.reject(Error('HOST_EXIT_'+code+'_'+signal+' '+stderr));}
    pending.clear();
  });
  function call(payload){
    const requestId=randomUUID(),body=Buffer.from(JSON.stringify({...payload,requestId}),'utf8');
    const header=Buffer.alloc(4);header.writeInt32LE(body.length,0);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('HOST_REPLY_TIMEOUT:'+payload.command+' stderr='+stderr));},10000);
      pending.set(requestId,{resolve,reject,timer});
      child.stdin.write(Buffer.concat([header,body]));
    });
  }
  try{
  const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=','base64');
  const sha=createHash('sha256').update(image).digest('hex');
  const binding={taskId:randomUUID(),tabId:42,documentId:'protocol-test-document',url:'https://yandex.kz/?source=tabbar'};
  const base={...binding,fileName:'protocol-test.png',mime:'image/png',byteLength:image.length,sha256:sha,ttlMs:120000};
  const badUrl=await call({command:'begin',...base,url:'https://yandex.kz/images/'});
  A.equal(badUrl.ok,false);A.equal(badUrl.code,'NATIVE_BEGIN_INVALID');
  const badTtl=await call({command:'begin',...base,ttlMs:1000});
  A.equal(badTtl.ok,false);A.equal(badTtl.code,'NATIVE_TTL_INVALID');

  const started=await call({command:'begin',...base});
  A.equal(started.ok,true);A.ok(started.sessionId);
  const sessionId=started.sessionId,chunkCount=1,data=image.toString('base64');
  const earlyArm=await call({command:'arm',...binding,sessionId});
  A.equal(earlyArm.ok,false);A.equal(earlyArm.code,'NATIVE_SESSION_NOT_FINALIZED');
  const wrongTab=await call({command:'chunk',...binding,tabId:43,sessionId,chunkIndex:0,chunkCount,data});
  A.equal(wrongTab.ok,false);A.equal(wrongTab.code,'NATIVE_IDENTITY_MISMATCH');
  const wrongOrder=await call({command:'chunk',...binding,sessionId,chunkIndex:1,chunkCount,data});
  A.equal(wrongOrder.ok,false);A.equal(wrongOrder.code,'NATIVE_CHUNK_ORDER_INVALID');
  const wrongSize=await call({command:'chunk',...binding,sessionId,chunkIndex:0,chunkCount,data:image.subarray(1).toString('base64')});
  A.equal(wrongSize.ok,false);A.equal(wrongSize.code,'NATIVE_CHUNK_SIZE_INVALID');
  const chunk=await call({command:'chunk',...binding,sessionId,chunkIndex:0,chunkCount,data});
  A.equal(chunk.ok,true);A.equal(chunk.receivedBytes,image.length);
  const finalized=await call({command:'finalize',...binding,sessionId});
  A.equal(finalized.ok,true);A.equal(finalized.sha256,sha);A.equal(finalized.receivedBytes,image.length);
  const armed=await call({command:'arm',...binding,sessionId});
  A.equal(armed.ok,false);A.equal(armed.code,'NATIVE_PARENT_NOT_CHROME');
  const unarmedSelect=await call({command:'select',...binding,sessionId});
  A.equal(unarmedSelect.ok,false);A.equal(unarmedSelect.code,'NATIVE_SESSION_NOT_ARMED');
  const ack=await call({command:'ack',...binding,sessionId});
  A.equal(ack.ok,true);A.equal(ack.code,'NATIVE_SESSION_ACKNOWLEDGED');

  const wrongHash=await call({command:'begin',...base,sha256:'0'.repeat(64)});
  A.equal(wrongHash.ok,true);
  const badSession=wrongHash.sessionId;
  const badChunk=await call({command:'chunk',...binding,sessionId:badSession,chunkIndex:0,chunkCount,data});
  A.equal(badChunk.ok,true);
  const badFinalize=await call({command:'finalize',...binding,sessionId:badSession});
  A.equal(badFinalize.ok,false);A.equal(badFinalize.code,'NATIVE_IMAGE_INTEGRITY_MISMATCH');

  child.stdin.end();
  const exit=await Promise.race([exitPromise,new Promise(resolve=>setTimeout(()=>resolve(null),5000))]);
  if(exit===null)throw Error('HOST_EXIT_TIMEOUT: native host did not exit after stdin EOF');
  A.equal(exit,0,'host must exit cleanly after protocol stream closes');
  console.log('PASS KZ native host framed protocol: '+assertionCount+' assertions (identity, chunk order/size, SHA-256, TTL, cleanup, fail-closed arm)');
  }finally{
    if(child.exitCode===null&&child.signalCode===null){
      child.stdin.end();
      const ended=await Promise.race([exitPromise,new Promise(resolve=>setTimeout(()=>resolve(null),5000))]);
      if(ended===null){child.kill();await Promise.race([exitPromise,new Promise(resolve=>setTimeout(resolve,5000))]);}
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
