import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const progress=require("../gallery-hd-progress.js");
const html=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../gallery.css",import.meta.url),"utf8");
const controller=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");

class FakeElement{
 constructor(){this.attrs={};this.hidden=true;this.dataset={};this.textContent="";this.value=0;this.max=0;}
 setAttribute(k,v){this.attrs[k]=String(v);}
}
const elements=Object.fromEntries([
 "highResolutionProgressBar","highResolutionProgressTitle","highResolutionProgressCount",
 "highResolutionProgressDetails"].map(id=>[id,new FakeElement()]));
const root=new FakeElement();root.querySelector=selector=>elements[selector.slice(1)];
const states=[
 {phase:"running",total:12,completed:0,large:0},
 {phase:"running",total:12,completed:3,large:2,below:1,attempted:6},
 {phase:"running",total:12,completed:8,large:4,below:2,noOriginal:1,failed:1,attempted:14},
 {phase:"done",total:12,completed:12,large:7,below:3,noOriginal:1,failed:1,attempted:19}
];
for(const [i,state] of states.entries()){
 const normalized=progress.update(root,state);
 assert.equal(normalized.percent,[0,25,67,100][i]);
 assert.equal(elements.highResolutionProgressBar.value,normalized.percent);
 assert.equal(elements.highResolutionProgressBar.max,100);
 assert.equal(elements.highResolutionProgressCount.textContent,
   normalized.completed+"/"+normalized.total+" · "+normalized.percent+"%");
 assert.equal(root.hidden,false);
}
assert.equal(root.dataset.phase,"done");
assert.equal(elements.highResolutionProgressTitle.textContent,"核验完成");
assert.match(elements.highResolutionProgressDetails.textContent,/≥4MP 7/);
assert.match(elements.highResolutionProgressDetails.textContent,/无法核验 1/);
assert.match(elements.highResolutionProgressDetails.textContent,/候选尝试 19/);

const canceled=progress.update(root,{phase:"cancelled",total:12,completed:2});
assert.equal(canceled.percent,17);
assert.equal(elements.highResolutionProgressBar.value,17,
 "cancelled search MUST NOT fake 100%");
assert.equal(root.dataset.phase,"cancelled");
const error=progress.update(root,{phase:"error",total:12,completed:4});
assert.equal(error.percent,33);
assert.equal(elements.highResolutionProgressTitle.textContent,"核验异常");
const noImages=progress.update(root,{phase:"empty",total:0,completed:0});
assert.equal(noImages.percent,0);
assert.equal(elements.highResolutionProgressBar.max,100);
assert.equal(elements.highResolutionProgressBar.value,0);
const bounded=progress.normalize({phase:"done",total:2,completed:100});
assert.equal(bounded.percent,100);
assert.equal(bounded.completed,2);
console.log("PASS RC2 HD progress model: 0-25-67-100%, cancellation, exception, zero and bounds");

for(const id of ["highResolutionProgress","highResolutionProgressTitle",
  "highResolutionProgressCount","highResolutionProgressBar","highResolutionProgressDetails"])
 assert.ok(html.includes('id="'+id+'"'),"Missing visible DOM "+id);
assert.ok(html.includes('<progress id="highResolutionProgressBar"'));
assert.ok(html.includes('<script src="gallery-hd-progress.js"></script>'));
assert.ok(css.includes(".hd-progress[hidden]{display:none!important}"));
assert.ok(css.includes(".hd-progress progress{display:block;width:100%"));
assert.ok(controller.includes('const shown=show("running");'));
assert.ok(controller.includes('show("done","写入 "+applied+"/"+counts.completed+" 张；未能读取的图片不等于低分辨率")'));
assert.ok(controller.includes('show("cancelled","任务切换；停止写入旧任务")'));
assert.ok(controller.includes('show("error","核验未全部完成，请查看诊断日志")'));
assert.ok(controller.includes("highResolutionVerificationRunning=true"));
console.log("PASS RC2 HD progress wiring: sidebar control, accessible native progress, actual batch progress and error handling");
