// Local MobileNet/Imagenet label mapping. This is a controlled vocabulary,
// not a general English-to-Chinese translator or a scene-understanding model.
const KEYWORD_TRANSLATIONS = [
  [/\b(tabby|tiger cat|persian cat|siamese cat|egyptian cat|kitten|cat)\b/i, "猫"],
  [/\b(golden retriever|labrador retriever|terrier|hound|husky|poodle|corgi|puppy|dog)\b/i, "狗"],
  [/\b(eagle|owl|parrot|penguin|duck|goose|bird)\b/i, "鸟类"],
  [/\b(shark|goldfish|fish)\b/i, "鱼类"],
  [/\b(zebra|horse)\b/i, "马"],
  [/\b(elephant)\b/i, "大象"],
  [/\b(panda|bear)\b/i, "熊"],
  [/\b(lion|tiger|leopard|cheetah)\b/i, "大型猫科动物"],
  [/\b(sofa|couch)\b/i, "沙发"], [/\b(rocking chair|folding chair|barber chair|chair|stool)\b/i, "椅子"],
  [/\b(dining table|desk|table)\b/i, "桌子"], [/\b(bed|bedroom)\b/i, "床"],
  [/\b(bookcase|cabinet|wardrobe|closet|chest of drawers)\b/i, "柜体家具"],
  [/\b(chandelier|table lamp|floor lamp|lamp|light fixture)\b/i, "灯具"],
  [/\b(vase|flowerpot)\b/i, "花瓶"],
  [/\b(restaurant|library|studio couch|home theater|interior|room)\b/i, "室内空间"],
  [/\b(skyscraper|high-rise|office building)\b/i, "高层建筑"],
  [/\b(palace|castle|church|mosque|monastery|building|house)\b/i, "建筑"],
  [/\b(viaduct|suspension bridge|steel arch bridge|bridge)\b/i, "桥梁"],
  [/\b(patio|terrace|courtyard|porch|veranda)\b/i, "庭院露台"],
  [/\b(fountain|waterfall|water feature)\b/i, "景观水景"],
  [/\b(gazebo|pergola|pavilion)\b/i, "园林亭廊"],
  [/\b(park bench|bench)\b/i, "户外座椅"],
  [/\b(picket fence|chainlink fence|fence)\b/i, "围栏"],
  [/\b(greenhouse|conservatory)\b/i, "温室"],
  [/\b(lakeside|lake|pond)\b/i, "湖泊水体"],
  [/\b(seashore|beach|ocean)\b/i, "海岸景观"],
  [/\b(valley|cliff|mountain)\b/i, "山地景观"],
  [/\b(rapeseed|sunflower|rose|daisy|flower)\b/i, "花卉"],
  [/\b(palm|oak|maple|willow|tree|forest)\b/i, "乔木林地"],
  [/\b(lawn|grass|meadow)\b/i, "草坪草地"],
  [/\b(bonsai|plant)\b/i, "绿化植物"],
  [/\b(car|automobile|vehicle|taxi|jeep|minivan|limousine)\b/i, "汽车"],
  [/\b(bicycle|bike)\b/i, "自行车"], [/\b(motorcycle|scooter)\b/i, "摩托车"],
  [/\b(phone|cellular telephone|mobile phone)\b/i, "手机"],
  [/\b(laptop|computer|monitor|keyboard)\b/i, "电脑设备"],
  [/\b(camera)\b/i, "相机"],
  [/\b(shoe|sandal|boot|sneaker|running shoe)\b/i, "鞋"],
  [/\b(bag|backpack|purse|wallet)\b/i, "包袋"],
  [/\b(dress|gown|shirt|coat|suit|jacket)\b/i, "服装"],
  [/\b(pizza|bread|cake|fruit|banana|orange|lemon|strawberry|food|plate|dish)\b/i, "食物"],
  [/\b(bottle|cup|mug|glass)\b/i, "杯瓶容器"]
];

const COLOR_ZH = { white:"白色", black:"黑色", gray:"灰色", red:"红色", orange:"橙色", yellow:"黄色", green:"绿色", blue:"蓝色", neutral:"中性色" };
const ASPECT_ZH = { landscape:"横向构图", portrait:"竖向构图", square:"方形构图" };
const MIN_SUBJECT_CONFIDENCE = 0.22;
const MIN_RELATIVE_CONFIDENCE = 0.52;

// Predictions are ImageNet classes, not captions. Do not concatenate unrelated
// low-confidence guesses, and never claim a Chinese subject for an unmapped class.
function buildBilingualKeywords(predictions = [], visual = {}) {
  const ranked = predictions
    .map(p => ({ label: String(p.className || "").trim(), score: Number(p.probability) }))
    .filter(p => p.label && Number.isFinite(p.score) && p.score >= 0 && p.score <= 1)
    .sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score || 0;
  const selected = ranked.filter(p => p.score >= MIN_SUBJECT_CONFIDENCE &&
    p.score >= top * MIN_RELATIVE_CONFIDENCE).slice(0, 3);
  const zh = [], en = [], detail = [];
  for (const item of selected) {
    const canonical = item.label.split(",")[0].trim().toLowerCase();
    const mapped = KEYWORD_TRANSLATIONS.find(([pattern]) => pattern.test(item.label))?.[1];
    if (!mapped) continue;
    if (!zh.includes(mapped)) zh.push(mapped);
    if (!en.includes(canonical)) en.push(canonical);
    detail.push({ en: canonical, zh: mapped, confidence: Math.round(item.score * 1000) / 1000 });
  }
  const confident = zh.length > 0 && top >= 0.35;
  const suggested = zh.length > 0 && top >= MIN_SUBJECT_CONFIDENCE;
  const featuresZh = [];
  const featuresEn = [];
  if (visual.color && visual.color !== "neutral" && COLOR_ZH[visual.color]) {
    featuresZh.push(COLOR_ZH[visual.color]);
    featuresEn.push(visual.color);
  }
  if (ASPECT_ZH[visual.aspect]) {
    featuresZh.push(ASPECT_ZH[visual.aspect]);
    featuresEn.push(`${visual.aspect} composition`);
  }
  return {
    zh, en,
    featuresZh, featuresEn,
    detail,
    confidence: top,
    quality: confident ? "moderate" : suggested ? "low" : "unknown",
    warning: confident
      ? "本地通用分类模型仅供参考，景观、建筑和室内场景需人工核对。"
      : suggested
        ? "主体识别置信度偏低，关键词仅供候选，请核对后再搜索。"
        : "未可靠识别图片主体；请手工输入景观/建筑/物体名称后搜索。"
  };
}

globalThis.buildBilingualKeywords = buildBilingualKeywords;
