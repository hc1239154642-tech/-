const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const order=require("../reverse-engine-order.js");
const engines=[
 {id:"google-lens",category:"reverse",name:"Google"},
 {id:"bing-visual",category:"reverse",name:"Bing"},
 {id:"yandex",category:"reverse",name:"Yandex"},
 {id:"custom-fr",category:"reverse",name:"French custom"},
 {id:"google-images",category:"keyword",name:"keyword only"}
];
test("migration default preserves builtin order and custom additions",()=>{
 assert.deepEqual(order.normalize(undefined,engines),
  ["google-lens","bing-visual","yandex","custom-fr"]);
 assert.deepEqual(order.arrange(engines,[]).map(e=>e.id),
  ["google-lens","bing-visual","yandex","custom-fr"]);
});
test("drag reorders builtins and customs and preserves all ids",()=>{
 const next=order.move([],engines,"custom-fr","google-lens");
 assert.deepEqual(next,["custom-fr","google-lens","bing-visual","yandex"]);
 assert.deepEqual(order.arrange(engines,next).map(x=>x.id),next);
 assert.equal(engines[3].name,"French custom");
});
test("up/down supports first and last boundaries, no deletions",()=>{
 assert.deepEqual(order.shift([],engines,"custom-fr",-1),
  ["google-lens","bing-visual","custom-fr","yandex"]);
 assert.deepEqual(order.shift([],engines,"google-lens",-1),
  ["google-lens","bing-visual","yandex","custom-fr"]);
 assert.deepEqual(order.shift([],engines,"custom-fr",1),
  ["google-lens","bing-visual","yandex","custom-fr"]);
});
test("stale ids, duplicates and keyword ids are ignored; new website appended",()=>{
 const saved=["deleted","custom-fr","custom-fr","google-images","yandex"];
 assert.deepEqual(order.normalize(saved,engines),
  ["custom-fr","yandex","google-lens","bing-visual"]);
 const newEngines=[...engines,{id:"custom-ca",category:"reverse",name:"Canada"}];
 assert.deepEqual(order.normalize(saved,newEngines),
  ["custom-fr","yandex","google-lens","bing-visual","custom-ca"]);
 assert.equal(new Set(order.normalize(saved,newEngines)).size,5);
});
test("unknown drag targets cannot mutate stored order",()=>{
 assert.deepEqual(order.move([],engines,"missing","yandex"),order.normalize([],engines));
 assert.deepEqual(order.move([],engines,"google-lens","missing"),order.normalize([],engines));
});
test("UI wiring exists in both settings and popup, preserving storage categories",()=>{
 const popup=fs.readFileSync("popup.js","utf8");
 const html=fs.readFileSync("popup.html","utf8");
 const groups=fs.readFileSync("group-management.html","utf8");
 const options=fs.readFileSync("options.js","utf8");
 assert.match(popup,/JingSouReverseOrder\.arrange\(jingsouVisibleEngines\(ENGINE_CATALOG\.concat\(state\.customEngines\),state\.hiddenEngineKeys\),state\.reverseEngineOrder\)/);
 assert.match(popup,/changes\.reverseEngineOrder/);
 assert.match(options,/function renderReverseOrder\(/);
 assert.match(options,/function saveReverseOrder\(/);
 assert.match(options,/reverseEngineOrder:normalized/);
 assert.match(options,/JingSouReverseOrder\.move\(/);
 assert.match(options,/JingSouReverseOrder\.shift\(/);
 assert.match(groups,/id="reverseOrderList"/);
 assert.match(groups,/id="resetReverseOrder"/);
 assert.match(html,/src="reverse-engine-order\.js"/);
 assert.match(options,/customEngines:next\.engines/);
});
