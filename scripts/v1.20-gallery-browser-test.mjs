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
    await page.route("**/*.js",route=>route.fulfill({
      status:200,contentType:"application/javascript",body:""
    }));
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
      return {count:buttons.length,children:[...container.children].map(x=>({tag:x.tagName,id:x.id,display:getComputedStyle(x).display,gridRow:getComputedStyle(x).gridRow,gridColumn:getComputedStyle(x).gridColumn})),before:getComputedStyle(container,"::before").content,after:getComputedStyle(container,"::after").content,columns:columns.length,rows:rows.length,computedRows:getComputedStyle(container).gridTemplateRows,computedColumns:getComputedStyle(container).gridTemplateColumns,lefts,tops,rects,gridAutoFlow:getComputedStyle(container).gridAutoFlow,containerWidth:container.getBoundingClientRect().width};
    });
    console.log("DEBUG Chromium sidebar",JSON.stringify({viewport:width,...metrics}));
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
}finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
console.log("PASS v1.20 Chromium visual regression: 8 sidebar actions in aligned 4×2 grid at desktop and mobile widths.");
