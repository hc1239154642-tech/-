import assert from "node:assert/strict";
import {createServer} from "node:http";
import {existsSync,readFileSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
const {chromium}=await import(process.env.PLAYWRIGHT_ENTRY||"playwright");

const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"application/javascript; charset=utf-8",".png":"image/png"};
const server=createServer((req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);}
  catch{res.writeHead(400).end("bad url");return;}
  if(pathname==="/")pathname="/gallery.html";
  const file=resolve(root,"."+pathname);
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end("forbidden");return;}
  if(!existsSync(file)){res.writeHead(404).end("not found");return;}
  try{
    res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
    res.end(readFileSync(file));
  }catch{res.writeHead(500).end("read failed");}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const address=server.address();
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:900}});
    // This test targets actual Chromium CSS layout. Extension APIs and unrelated
    // page scripts are deliberately stubbed; the production HTML and CSS load unchanged.
    await page.route("**/*.js",route=>{
      if(["/diagnostics.js","/diagnostic-bugchain.js"].includes(new URL(route.request().url()).pathname))return route.continue();
      return route.fulfill({status:200,contentType:"application/javascript",body:""});
    });
    await page.goto("http://127.0.0.1:"+address.port+"/gallery.html",{waitUntil:"networkidle"});
    const metrics=await page.locator(".source-card .source-actions").evaluate(container=>{
      const buttons=[...container.querySelectorAll(":scope > button")];
      const rects=buttons.map(button=>{
        const r=button.getBoundingClientRect();
        return {left:r.left,top:r.top,width:r.width,height:r.height,
          scrollHeight:button.scrollHeight,clientHeight:button.clientHeight,
          text:button.textContent.trim()};
      });
      const columns=getComputedStyle(container).gridTemplateColumns.trim().split(/\s+/);
      const rows=getComputedStyle(container).gridTemplateRows.trim().split(/\s+/);
      const close=(a,b)=>Math.abs(a-b)<1.1;
      const unique=(values)=>values.reduce((out,value)=>{
        if(!out.some(existing=>close(existing,value)))out.push(value);
        return out;
      },[]);
      const lefts=unique(rects.map(x=>x.left)).sort((a,b)=>a-b);
      const tops=unique(rects.map(x=>x.top)).sort((a,b)=>a-b);
      return {count:buttons.length,columns:columns.length,rows:rows.length,lefts,tops,rects,
        gridAutoFlow:getComputedStyle(container).gridAutoFlow};
    });
    assert.equal(metrics.count,8,"must render exactly eight left-sidebar buttons");
    assert.equal(metrics.columns,2,"must use exactly two columns at viewport "+width);
    assert.equal(metrics.rows,4,"must use exactly four rows at viewport "+width);
    assert.equal(metrics.lefts.length,2,"buttons must share two aligned column starts");
    assert.equal(metrics.tops.length,4,"buttons must share four aligned row starts");
    assert.equal(metrics.gridAutoFlow,"row","buttons must fill in reading order");
    assert.ok(metrics.rects.every((rect,index)=>Math.abs(rect.left-metrics.lefts[index%2])<1.1&&Math.abs(rect.top-metrics.tops[Math.floor(index/2)])<1.1),"button DOM order must map left-to-right, top-to-bottom");
    const widths=metrics.rects.map(x=>x.width),heights=metrics.rects.map(x=>x.height);
    assert.ok(widths.every(x=>Math.abs(x-widths[0])<1.1),"all eight buttons must have equal widths");
    assert.ok(heights.every(x=>Math.abs(x-44)<1.1),"all eight buttons must have equal 44px heights");
    assert.ok(metrics.rects.every(x=>x.scrollHeight<=x.clientHeight+1),
      "button labels must fit inside their aligned hit areas at viewport "+width);
    assert.ok(metrics.rects.every(x=>x.left>=0&&x.left+x.width<=width+1),
      "buttons must not overflow the viewport");
    console.log("PASS Chromium sidebar layout",JSON.stringify({viewport:width,count:metrics.count,
      columns:metrics.columns,rows:metrics.rows,buttonWidth:Math.round(widths[0]),buttonHeight:Math.round(heights[0])}));
    await page.close();
  }
  // Exercise the diagnostics UI with synthetic local-only samples. This proves
  // the new latency summary renders correctly without uploading any image or query.
  const now=Date.now();
  const sample=(engineId,engineName,firstResultMs,totalSearchMs,firstBatchAdded,merged,index)=>({
    id:"sample-"+engineId+"-"+index,engineId,engineName,status:"success",stage:"MERGED",
    createdAt:now-index*1000,durationMs:totalSearchMs,count:merged,
    metrics:{firstResultMs,totalSearchMs,firstBatchAdded,merged,firstBatchParsed:firstBatchAdded,
      firstBatchCollectionMs:120,lastBatchDurationMs:90,totalPages:3}
  });
  const diagnosticLogs=[
    ...[1000,1100,1200,1300,1400].map((value,index)=>({
      ...sample("bing-visual","Bing Visual",value,5000+index*100,7,21,index),
      browserFamily:"Chrome",searchStrategy:"adaptive-direct"
    })),
    ...[1800,1900].map((value,index)=>({
      ...sample("yandex","Yandex",value,7000+index*100,4,12,index),
      browserFamily:"Edge",searchStrategy:"upload-serial"
    })),
    {...sample("bing-visual","Bing Visual",9000,13000,2,3,40),
      browserFamily:"Edge",searchStrategy:"adaptive-direct"},
    {...sample("bing-visual","Bing Visual",8500,12000,2,3,41),
      browserFamily:"Chrome",searchStrategy:"upload-serial"},
    {...sample("bing-visual","Bing Visual",1,3000,0,0,42),
      browserFamily:"Chrome",searchStrategy:"adaptive-direct"},
    {...sample("bing-visual","Bing Visual",0,3000,0,0,43),
      browserFamily:"Chrome",searchStrategy:"adaptive-direct"}
  ];
  const mockData={
    diagnosticTraceEvents:[
      {taskId:"task-bing-visual",engineId:"bing-visual",createdAt:now-12000,
       stage:"INIT",status:"pending",count:0},
      {taskId:"task-bing-visual",engineId:"bing-visual",createdAt:now-11000,
       stage:"PAGE_LOADED",status:"searching",count:0},
      {taskId:"task-bing-visual",engineId:"bing-visual",createdAt:now-10000,
       stage:"PAGE_COLLECTION_FAILED",status:"failed",count:0,
       error:"https://private.invalid/a?token=secret"}
    ],
    diagnosticLogs,
    engineHealth:{
      "bing-visual":{engineName:"Bing Visual",attempts:5,successes:5,totalDurationMs:25000,
        totalResults:105,totalFirstResultMs:6000,firstResultSamples:5,lastStatus:"success",
        lastSuccessAt:now}
    }
  };
  const diagnosticsPage=await browser.newPage({viewport:{width:1280,height:900}});
  await diagnosticsPage.addInitScript({content:
    "window.__bugExports=[]; window.chrome={runtime:{getManifest:()=>({version:'1.19.32'})},"+
    "storage:{local:{get:async()=>("+JSON.stringify(mockData)+"),set:async()=>{}}},"+
    "downloads:{download:async(args)=>{window.__bugExports.push({name:args.filename,json:await(await fetch(args.url)).json()});return 1;}}};"
  });
  const diagnosticErrors=[];
  diagnosticsPage.on("pageerror",error=>diagnosticErrors.push(error.message));
  await diagnosticsPage.goto("http://127.0.0.1:"+address.port+"/diagnostics.html",{waitUntil:"networkidle"});
  const cards=await diagnosticsPage.locator("#performanceGrid .health").evaluateAll(nodes=>nodes.map(node=>node.innerText));
  assert.equal(cards.length,4,"diagnostics must separate same-engine browser and search-strategy samples");
  const bing=cards.find(text=>text.includes("Bing Visual · Chrome · 自适应直搜"));
  const yandex=cards.find(text=>text.includes("Yandex · Edge · 串行上传"));
  const edgeBing=cards.find(text=>text.includes("Bing Visual · Edge · 自适应直搜"));
  const uploadBing=cards.find(text=>text.includes("Bing Visual · Chrome · 串行上传"));
  assert.ok(bing&&bing.includes("首批中位 1200ms")&&bing.includes("P90 1400ms"),
    "diagnostics must exclude empty pages and never mix Edge/upload samples into Chrome/adaptive median");
  assert.ok(bing.includes("已达到 5 次样本")&&bing.includes("仅供趋势参考"),
    "five uncontrolled browser-only samples are not proof of true A/B comparability");
  assert.ok(yandex&&yandex.includes("样本不足（2/5）"),"fewer than five samples must not be presented as a conclusion");
  assert.ok(edgeBing&&edgeBing.includes("首批中位 9000ms"),
    "Edge must not share Chrome latency samples");
  assert.ok(uploadBing&&uploadBing.includes("首批中位 8500ms"),
    "serial upload must not share adaptive-direct samples");
  const healthText=await diagnosticsPage.locator("#healthGrid").innerText();
  assert.ok(healthText.includes("首批平均 1200ms"),"engine health should show average first-result latency");
  console.log("PASS Chromium diagnostics latency panel: median/P90 and 5-sample sufficiency.");
  assert.ok(await diagnosticsPage.locator("#bugChainList .bug-chain").count()>0,
    "diagnostics must render grouped bug trace stages");
  await diagnosticsPage.locator("#exportBugChain").click();
  await diagnosticsPage.waitForFunction(()=>window.__bugExports.length===1);
  const exported=await diagnosticsPage.evaluate(()=>window.__bugExports[0]);
  assert.equal(exported.json.schema,"jingsou-bugchain-v1");
  assert.equal(exported.json.summary.failures,1);
  assert.ok(exported.name.includes("Bug链"));
  assert.ok(!JSON.stringify(exported.json).includes("https://private.invalid"),
    "export must never serialize URL query tokens");
  await diagnosticsPage.locator("#bugTaskFilter").selectOption("task-bing-visual");
  assert.ok(await diagnosticsPage.locator("#bugChainList .bug-chain").count()>=1,
    "task filter must leave only selected task chains");
  assert.deepEqual(diagnosticErrors,[],"diagnostic page must not throw runtime exceptions");
  console.log("PASS Chromium bug-chain UI: grouped stages, task filter, JSON export and privacy.");
  await diagnosticsPage.close();
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
console.log("PASS v1.20 Chromium visual regression: 8 sidebar actions in aligned 4×2 grid at desktop and mobile widths.");
