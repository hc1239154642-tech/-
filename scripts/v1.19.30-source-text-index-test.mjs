import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const index=require("../page-text-index.js");
const resultA={url:"https://img.example/a.jpg",sourcePage:"https://publisher.example/a",
  sourcePageTitle:"现代景观入口设计",sourceText:"枫香与石材铺装，秋季实景"};
const resultB={url:"https://img.example/b.jpg",sourcePage:"https://publisher.example/b",
  title:"城市花园",description:"草坪与绿篱"};
const resultC={url:"https://img.example/c.jpg",sourcePage:"https://publisher.example/c"};
assert.equal(index.score(resultA,"入口 枫香",{requireAll:true}).matched,true);
assert.equal(index.score(resultA,"入口 玻璃",{requireAll:true}).matched,false);
assert.equal(index.score(resultB,"草坪",{requireAll:true}).matched,true);
assert.equal(index.score(resultC,"枫香",{requireAll:true}).matched,false);
assert.equal(index.score(resultA,"入口 枫香").score,7);
assert.equal(index.rank([resultB,resultC,resultA],"枫香")[0].url,resultA.url);
assert.equal(index.rank([resultB,resultC],"枫香").length,0);
assert.equal(index.score({sourcePageTitles:{"https://publisher.example/a":"乡村庭院"}}, "乡村",{requireAll:true}).matched,true);
assert.deepEqual(index.terms("木材，秋色、木材"),["木材","秋色"]);
assert.equal(index.plain("<script>bad</script> 标题").includes("<"),false);
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
const background=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const popup=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
assert.match(html,/page-text-index\.js/);
assert.match(html,/keywordAllTerms/);
assert.match(html,/id="indexPublisherPages"/);
assert.match(gallery,/chrome\.permissions\.request\(\{origins\}\)/);
assert.match(gallery,/credentials:"omit"/);
assert.match(gallery,/redirect:"manual"/);
assert.match(gallery,/512\*1024/);
assert.match(gallery,/sourcePageTitles:titles/);

assert.match(gallery,/JingSouPageTextIndex\.score/);
assert.match(gallery,/JingSouPageTextIndex\.rank/);
assert.match(background,/textConstraints: textConstraints/);
assert.match(background,/sourceText:String\(sourceText/);
assert.match(popup,/textConstraints, sourceImage:/);
console.log("PASS publisher metadata index: title/body snippet relevance, all terms, no phantom matches, and gallery integration. Not a proof of full external publisher HTML crawling.");
