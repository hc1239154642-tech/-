const A=require('node:assert/strict'),N=require('../gallery-near-v3'),cp=require('node:child_process'),Module=require('node:module');
let n=0;function t(name,f){f();console.log('PASS',name);n++;}
const prior=new Module('beta3-near');prior._compile(cp.execFileSync('git',['show','75b73aa:gallery-near-v3.js'],{encoding:'utf8'}),'beta3-near.js');const old=prior.exports;
let seed=127;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
const make=()=>{const cells=Array.from({length:192},()=>Math.floor(rand()*256)),lum=Array.from({length:64},(_,i)=>Math.round(.299*cells[i*3]+.587*cells[i*3+1]+.114*cells[i*3+2]));return{ratio:1,cells,lum};};
t('1000 deterministic pair comparisons match Beta3 exactly',()=>{for(let i=0;i<1000;i++){const a=make(),b=i%3===0?make():{ratio:i%5===0?1.06:1,cells:a.cells.map(v=>Math.max(0,Math.min(255,v+Math.round(rand()*30-15)))),lum:a.lum.map(v=>Math.max(0,Math.min(255,v+Math.round(rand()*30-15))))};A.equal(JSON.stringify(N.compare(a,b)),JSON.stringify(old.compare(a,b)),String(i));}});
const d=make(),imgs=[{resultId:'a',url:'a'},{resultId:'b',url:'b'}],m=new Map(imgs.map((x,i)=>[x.resultId,{taskId:'t',url:x.url,fingerprint:'64x64:'+String(i+1).repeat(64),near:d}]));
t('valid evidence stays visible',()=>A.equal(N.annotate(imgs,m,'t').pairs,1));
t('raw URL mismatch rejects stale projected row',()=>A.equal(N.annotate(imgs,m,'t',[{...imgs[0],url:'changed'},imgs[1]]).pairs,0));
t('duplicate visible ID rejected',()=>A.equal(N.annotate([...imgs,imgs[0]],m,'t',imgs).pairs,0));
t('prior annotations cleared on task switch, no input mutation',()=>{const prior=N.annotate(imgs,m,'t').images;const next=N.annotate(prior,m,'other');A.ok(prior[0]._nearPreview);A.ok(!('_nearPreview' in next.images[0]));});
t('descriptor impossible aspect rejected',()=>A.equal(N.compare({...d,ratio:1000}, {...d,ratio:1000}),null));
t('sparse descriptor rejected',()=>A.equal(N.compare({...d,cells:Array(192)},d),null));
const rows=Array.from({length:10000},(_,i)=>({resultId:String(i),url:'https://example.test/'+i})),records=new Map(rows.slice(0,240).map((x,i)=>[x.resultId,{url:x.url,taskId:'t',fingerprint:'64x64:'+i.toString(16).padStart(64,'0'),near:d}]));
t('bounded 240 evidence and 10000 retained, compare logical timing',()=>{const durations=[];for(const mod of [old,N]){const runs=[];for(let i=0;i<5;i++){const start=performance.now(),r=mod.annotate(rows,records,'t');runs.push(performance.now()-start);A.equal(r.pairs,28680);A.equal(r.images.length,10000);}durations.push(runs.sort((a,b)=>a-b)[2]);}console.log('NODE_MEDIAN_MS_BETA3_RC1',...durations.map(x=>x.toFixed(2)));});
console.log('TOTAL',n);
