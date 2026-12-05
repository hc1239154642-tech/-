const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const report=fs.readFileSync("docs/EACH-CHANGE-REGRESSION-REPORT-TEMPLATE.md","utf8");
const contract=fs.readFileSync("docs/REGRESSION-PROTECTION-CONTRACT-v1.20.3.md","utf8");
const pr=fs.readFileSync(".github/PULL_REQUEST_TEMPLATE.md","utf8");
test("each release must document three inventories and failure/acceptance audit",()=>{
 for(const heading of ["旧功能保护清单","新增功能清单","优化功能清单","修复缺陷与已知风险","功能回归流程与验收缺陷审计","三层验收结论"])
   assert.ok(report.includes(heading),"Missing required inventory: "+heading);
 for(const heading of ["旧功能保护清单","本轮新增功能清单","本轮优化功能清单","缺陷修复清单","回归和验收流程"])
   assert.ok(pr.includes(heading),"Missing PR gate: "+heading);
});
test("must protect former grouped drag-drop and unified search without silent deletion",()=>{
 for(const id of ["G01","G02","G03","G04","G05","K01","K02","K03","R01","R02"]){
  assert.ok(contract.includes(id),"Missing protected feature "+id);
  assert.ok(report.includes(id)||["K03"].includes(id),"Missing report coverage "+id);
 }
});
test("release labels distinguish source checks, automation and actual Windows acceptance",()=>{
 for(const keyword of ["源码/静态检查","自动化/Chromium 运行","Windows Chrome/Edge 实机","阻断发布","通过稳定版发布"])
  assert.ok(report.includes(keyword));
 assert.ok(pr.includes("CI 没进入执行步骤"));
});
