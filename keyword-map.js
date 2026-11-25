const KEYWORD_TRANSLATIONS = [
  // Grounded object-label translations only; no inferred design style or plant species.
  [/\b(gazebo|pergola|pavilion)\b/i,"亭廊构筑物"], [/\b(patio|terrace|courtyard)\b/i,"庭院"],
  [/\b(fountain|waterfall)\b/i,"水景"], [/\b(bridge|footbridge|viaduct)\b/i,"桥梁"],
  [/\b(park bench|bench)\b/i,"景观座椅"], [/\b(stone wall|retaining wall)\b/i,"石墙"],
  [/\b(fence|picket fence)\b/i,"围栏"], [/\b(garden|flower garden|greenhouse)\b/i,"花园"],
  [/\b(sidewalk|walkway|boardwalk|path)\b/i,"步道"], [/\b(lawn|grass)\b/i,"草坪"],
  [/\b(cat|kitten|tabby|siamese|persian cat)\b/i, "猫"], [/\b(dog|puppy|retriever|terrier|hound|husky|poodle|corgi)\b/i, "狗"],
  [/\b(bird|eagle|owl|parrot|penguin|duck|goose)\b/i, "鸟类"], [/\b(fish|shark|goldfish)\b/i, "鱼类"],
  [/\b(horse|zebra)\b/i, "马"], [/\b(elephant)\b/i, "大象"], [/\b(bear|panda)\b/i, "熊"], [/\b(lion|tiger|leopard|cheetah)\b/i, "大型猫科动物"],
  [/\b(sofa|couch)\b/i, "沙发"], [/\b(chair|stool|seat)\b/i, "椅子"], [/\b(table|desk)\b/i, "桌子"], [/\b(bed|bedroom)\b/i, "床"],
  [/\b(bookcase|cabinet|wardrobe|closet|chest)\b/i, "柜体家具"], [/\b(lamp|light|chandelier)\b/i, "灯具"], [/\b(vase|flowerpot|pot)\b/i, "花瓶摆件"],
  [/\b(interior|room|home theater)\b/i, "室内空间"], [/\b(building|house|palace|castle|church|mosque|monastery)\b/i, "建筑"],
  [/\b(car|automobile|vehicle|taxi|jeep|minivan|limousine)\b/i, "汽车"], [/\b(bicycle|bike|motorcycle|scooter)\b/i, "自行车或摩托车"],
  [/\b(phone|cellular telephone|mobile phone)\b/i, "手机"], [/\b(laptop|computer|monitor|keyboard)\b/i, "电脑设备"], [/\b(camera)\b/i, "相机"],
  [/\b(shoe|sandal|boot|sneaker|running shoe)\b/i, "鞋"], [/\b(bag|backpack|purse|wallet)\b/i, "包袋"], [/\b(dress|gown|shirt|coat|suit|jacket)\b/i, "服装"],
  [/\b(tree|forest|plant|flower|daisy|rose)\b/i, "植物"], [/\b(mountain|valley|cliff)\b/i, "山地景观"], [/\b(seashore|beach|ocean|lake|lakeside)\b/i, "水域风景"],
  [/\b(food|plate|dish|pizza|bread|cake|fruit|banana|orange|lemon|strawberry)\b/i, "食物"], [/\b(bottle|cup|mug|glass)\b/i, "杯瓶容器"]
];
const COLOR_ZH = { white:"白色", black:"黑色", gray:"灰色", red:"红色", orange:"橙色", yellow:"黄色", green:"绿色", blue:"蓝色", neutral:"中性色" };
const ASPECT_ZH = { landscape:"横向构图", portrait:"竖向构图", square:"方形构图" };

function buildBilingualKeywords(predictions, visual={}) {
  const en = [], zh = [];
  for (const prediction of (Array.isArray(predictions)?predictions:[]).slice(0,20)) {
    const raw=typeof prediction?.className==="string"?prediction.className.trim().slice(0,200):"";
    if(!raw)continue;
    const label=raw.split(",")[0].trim().toLowerCase();
    if(label&&!en.includes(label))en.push(label);
    const translated=KEYWORD_TRANSLATIONS.find(([pattern])=>pattern.test(raw))?.[1];
    if(translated&&!zh.includes(translated))zh.push(translated);
  }
  if(Object.hasOwn(COLOR_ZH,visual?.color)&&visual.color!=="neutral"){en.push(visual.color);zh.push(COLOR_ZH[visual.color]);}
  if(Object.hasOwn(ASPECT_ZH,visual?.aspect)){en.push(visual.aspect+" composition");zh.push(ASPECT_ZH[visual.aspect]);}
  if(!zh.length)zh.push("图片主体","视觉参考");
  return {en:[...new Set(en)].slice(0,8),zh:[...new Set(zh)].slice(0,8)};
}
// Manual search intent only: preserve the user's batch separators and append
// the explicitly chosen term to every non-empty query, without firing a search.
function appendDesignTerm(value,term){
 const source=String(value||""),word=String(term||"").trim();
 if(!word)return source;
 if(!source.trim())return word;
 const chunks=source.split(/([\n；;|｜])/);
 return chunks.map((part,index)=>{
  if(index%2||!part.trim())return part;
  const text=part.trim();
  return text.includes(word)?text:text+" "+word;
 }).join("");
}
globalThis.buildBilingualKeywords = buildBilingualKeywords;
globalThis.JingSouDesignKeywords={appendDesignTerm,buildBilingualKeywords};
if(typeof module==="object"&&module.exports)module.exports=globalThis.JingSouDesignKeywords;
