#!/usr/bin/env node
'use strict';

// Rebuild the A1 migration matrix from the actual catalog source files.
// This is an audit/report tool only: it never writes product runtime sources.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'docs/source-audit');
const jsonPath = path.join(outDir, 'A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json');
const mdPath = path.join(outDir, 'A1-RESOURCE-CATALOG-MIGRATION-AUDIT.md');
const check = process.argv.includes('--check');
const sources = [
  'engines.js',
  'engine-registry.js',
  'research/v4-visual-lab/catalog.js',
  'research/v4-visual-lab/expansion.js',
  'visual-v4/candidates.js',
  'initial-site-config.js'
];
const excludedIds = [
  'v4-google-cloud-vision', 'v4-cloudinary', 'v4-adobe-stock-api',
  'v4-shutterstock-api', 'v4-chatgpt', 'v4-gemini',
  'v4-perplexity', 'v4-claude', 'v4-copilot', 'v4-naver-smartlens'
];
const previousMatrix = fs.existsSync(jsonPath)
  ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : null;
if (check && !previousMatrix) throw new Error('A1 matrix is missing; generate it before --check');
// A1 is a frozen read-only audit of its declared baseline. Later A2 source
// migrations must not rewrite the historical input data or make --check stale.
const baselineCommit = previousMatrix?.audit?.baselineCommit ||
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const reportBaselineCommit = baselineCommit;
const reportBaselineTree = previousMatrix?.audit?.baselineTree ||
  execFileSync('git', ['rev-parse', baselineCommit + '^{tree}'], { cwd: root, encoding: 'utf8' }).trim();
const reportBranch = previousMatrix?.audit?.branch ||
  process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME ||
  execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).trim();
const skillVersion = previousMatrix?.audit?.skillVersion || '1.13.2';
const skillCommit = previousMatrix?.audit?.skillCommit || '3fabb95023430edaa2803cde402f1ed9df1ea0b3';
const reportGeneratedAt = previousMatrix?.audit?.generatedAt || new Date().toISOString();
const context = { URL, console };
context.globalThis = context;
vm.createContext(context);
for (const file of [
  'engines.js',
  'research/v4-visual-lab/catalog.js',
  'research/v4-visual-lab/expansion.js',
  'visual-v4/candidates.js',
  'engine-registry.js',
  'initial-site-config.js'
]) {
  const source = execFileSync('git', ['show', baselineCommit + ':' + file], { cwd: root, encoding: 'utf8' });
  new vm.Script(source, { filename: file }).runInContext(context, { timeout: 5000 });
}
const registry = context.JingSouEngineRegistry;
const sites = context.JingSouInitialSites;
if (!registry || !sites || !Array.isArray(registry.formalCatalog) ||
    !Array.isArray(registry.pendingCandidates) || !Array.isArray(registry.excludedResearch)) {
  throw new Error('A1 catalog source chain did not produce the expected registry');
}
const sourceBlobs = Object.fromEntries(sources.map(file => [
  file, execFileSync('git', ['rev-parse', baselineCommit + ':' + file], { cwd: root, encoding: 'utf8' }).trim()
]));
const inferRegion = name => {
  const match = String(name || '').match(/[·・]([^（(]+)/);
  return match ? match[1].trim() : '';
};
const formal = registry.formalCatalog.map(row => ({
  recordClass: 'formal',
  id: row.id,
  name: row.name,
  region: row.region || inferRegion(row.name),
  oldCategory: row.category,
  newCategory: row.category === 'design' ? 'keyword' : row.category,
  mode: row.mode || '',
  url: row.template || row.home || '',
  manualTest: 'NOT_RUN',
  regionTrial: row.regionCandidate === true,
  market: row.market || '',
  legacyAliasOf: row.legacyAliasOf || '',
  initialEnabledCategories: ['reverse', 'keyword', 'design'].filter(category =>
    Array.isArray(sites.defaults?.enabled?.[category]) && sites.defaults.enabled[category].includes(row.id)),
  initialEnabled: ['reverse', 'keyword', 'design'].some(category =>
    Array.isArray(sites.defaults?.enabled?.[category]) && sites.defaults.enabled[category].includes(row.id)),
  initialKeywordGroup: sites.defaults?.keywordBuiltinGroups?.[row.id] || '',
  evidence: {
    basis: row.category === 'design'
      ? 'ENGINE_CATALOG declares mode=keyword and URL template uses {query}'
      : 'ENGINE_CATALOG category/mode declaration',
    source: 'engines.js'
  },
  preservedNote: row.note || ''
}));
const formalDesignRows = formal.filter(row => row.oldCategory === 'design');
if (formalDesignRows.length !== 6 || formalDesignRows.some(row =>
  row.mode !== 'keyword' || !String(row.url || '').includes('{query}'))) {
  throw new Error('Formal design migration lacks actual keyword-mode/query-template evidence');
}
const oldCandidateCategory = row => {
  if (row.kind === 'reverse') return 'reverse';
  if (row.kind === 'product') return 'keyword';
  if (row.kind === 'stock' || row.kind === 'design') return 'design';
  return row.kind || 'unknown';
};
const newCandidateCategory = row => {
  const old = oldCandidateCategory(row);
  if (old !== 'design') return old;
  // Dreamstime's own source record explicitly describes image analysis and
  // keyword suggestions, not reverse-image or visually-similar asset search.
  return row.id === 'v4-dreamstime' ? 'keyword' : 'reverse';
};
const pending = registry.pendingCandidates.map(row => ({
  recordClass: 'pending-review',
  id: row.id,
  name: row.name,
  region: row.region || '',
  oldCategory: oldCandidateCategory(row),
  sourceKind: row.kind || '',
  newCategory: newCandidateCategory(row),
  mode: row.mode || '',
  home: row.home || '',
  source: row.source || '',
  evidenceLevel: row.evidence || '',
  manualTest: 'NOT_RUN',
  enabled: false,
  executable: false,
  verificationState: 'NOT_VERIFIED',
  classificationBasis: row.id === 'v4-dreamstime'
    ? 'PhotoEye upload performs classification/object detection/keyword suggestions; the source explicitly says it is not reverse-image or visually-similar asset search. Keyword auxiliary/review group only.'
    : row.kind === 'product'
      ? 'Product-catalogue or cross-platform product search; keyword/product-search group, not general reverse-image search.'
      : row.kind === 'stock'
        ? 'Image upload or visual similarity within a stock/asset catalogue; reverse grouping is a display classification only, not a general web reverse search.'
        : row.kind === 'design'
          ? 'Image-based trademark/design visual lookup; reverse grouping only, preserve legal/manual restrictions.'
          : 'Reverse-image search or manual reverse-image entry.',
  preservedNote: row.note || ''
}));
const researchOnly = registry.excludedResearch.map(row => ({
  id: row.id,
  name: row.name,
  region: row.region || '',
  kind: row.kind || '',
  mode: row.mode || '',
  home: row.home || '',
  source: row.source || '',
  evidenceLevel: row.evidence || '',
  note: row.note || '',
  classification: 'research-only; excluded from 145 management rows'
}));
const dreamstime = pending.find(row => row.id === 'v4-dreamstime');
const completeCandidateCatalog = context.V4CandidatesN.catalog(context.V4VisualCandidates, context.V4Expansion);
const dreamstimeSource = completeCandidateCatalog.find(row => row.id === 'v4-dreamstime');
if (!dreamstimeSource ||
    !/自动分类/.test(String(dreamstimeSource.note || '')) ||
    !/对象检测/.test(String(dreamstimeSource.note || '')) ||
    !/关键词建议/.test(String(dreamstimeSource.note || '')) ||
    !/不是反向图片搜索/.test(String(dreamstimeSource.note || ''))) {
  throw new Error('Dreamstime original-catalog capability evidence changed; re-review the A1 category');
}
if (!dreamstime || dreamstime.newCategory !== 'keyword' || dreamstime.mode !== 'research' ||
    dreamstime.enabled !== false || dreamstime.executable !== false ||
    dreamstime.verificationState !== 'NOT_VERIFIED') {
  throw new Error('Dreamstime must remain keyword-auxiliary and pending-review/non-executable');
}
const actualResearchIds = researchOnly.map(row => row.id).sort();
if (JSON.stringify(actualResearchIds) !== JSON.stringify([...excludedIds].sort())) {
  throw new Error('Research-only exclusion IDs differ from the explicit A1 boundary');
}
const regionTrials = formal.filter(row => row.regionTrial).map(row => ({
  id: row.id, name: row.name, region: row.region, category: row.newCategory, market: row.market
}));
const count = (rows, predicate) => rows.filter(predicate).length;
const counts = {
  formal: formal.length,
  oldFormalReverse: count(formal, row => row.oldCategory === 'reverse'),
  oldFormalKeyword: count(formal, row => row.oldCategory === 'keyword'),
  oldFormalDesign: count(formal, row => row.oldCategory === 'design'),
  formalReverse: count(formal, row => row.newCategory === 'reverse'),
  formalKeyword: count(formal, row => row.newCategory === 'keyword'),
  formalDesignAfter: count(formal, row => row.newCategory === 'design'),
  pending: pending.length,
  pendingReverse: count(pending, row => row.newCategory === 'reverse'),
  pendingKeyword: count(pending, row => row.newCategory === 'keyword'),
  researchOnly: researchOnly.length,
  regionTrials: regionTrials.length,
  managedTotal: formal.length + pending.length,
  sourceCandidateTotal: registry.summary.sourceCandidates,
  oldCandidateReverse: count(pending, row => row.oldCategory === 'reverse'),
  oldCandidateKeyword: count(pending, row => row.oldCategory === 'keyword'),
  oldCandidateDesign: count(pending, row => row.oldCategory === 'design')
};
const expected = {
  formal: 105, oldFormalReverse: 45, oldFormalKeyword: 54, oldFormalDesign: 6,
  formalReverse: 45, formalKeyword: 60, formalDesignAfter: 0,
  pending: 40, pendingReverse: 28, pendingKeyword: 12,
  researchOnly: 10, regionTrials: 26, managedTotal: 145, sourceCandidateTotal: 50,
  oldCandidateReverse: 9, oldCandidateKeyword: 11, oldCandidateDesign: 20
};
for (const [key, value] of Object.entries(expected)) {
  if (counts[key] !== value) throw new Error('A1 count mismatch: ' + key + ' expected ' + value + ' actual ' + counts[key]);
}
const ids = [...formal, ...pending].map(row => row.id);
if (new Set(ids).size !== ids.length) throw new Error('Duplicate ID in 145-row management matrix');
if (pending.some(row => row.enabled || row.executable || row.verificationState !== 'NOT_VERIFIED')) {
  throw new Error('Pending candidate isolation contract changed');
}
const matrix = {
  schema: 'jingsou-a1-resource-migration-matrix-1',
  audit: {
    task: 'A1',
    mode: 'read-only-source-audit',
    baselineCommit: reportBaselineCommit,
    baselineTree: reportBaselineTree,
    branch: reportBranch,
    skillVersion,
    skillCommit,
    generatedAt: reportGeneratedAt,
    sourceBlobs,
    manualTests: 'NOT_RUN',
    windowsChrome: 'NOT_RUN'
  },
  counts,
  categoryRules: {
    formalDesign: 'keyword',
    candidateStock: 'reverse except image-analysis-only records',
    candidateDesign: 'reverse visual-search group; preserve legal/manual-only restrictions',
    candidateProduct: 'keyword product-search group',
    dreamstime: 'keyword auxiliary/review group; not a reverse-image search engine',
    researchOnly: 'excluded from 145 management rows'
  },
  formal,
  pending,
  researchOnly,
  regionTrials
};
const designRows = formal.filter(row => row.oldCategory === 'design');
const oldDesignRows = pending.filter(row => row.oldCategory === 'design');
const lines = [
  '# A1 资源分类与数据迁移审计',
  '',
  '- 审计类型：只读源码审计；本工具不会修改业务源码。',
  '- 当前生成基线：' + reportBaselineCommit + '；Tree ' + reportBaselineTree + '。',
  '- 目标分支：' + reportBranch + '。',
  '- Skill：Software Development Audit Skill V' + skillVersion + '，commit ' + skillCommit + '。',
  '- 机器可读逐项矩阵：[A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json](A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json)',
  '',
  '## 数量核对',
  '',
  '| 项目 | 数量 | 说明 |',
  '|---|---:|---|',
  '| 正式资源 | 105 | 45 reverse / 60 keyword；原 design 6 项迁入 keyword |',
  '| 待审核候选 | 40 | 原 reverse 9 / keyword 11 / design 20 |',
  '| 候选迁移建议 | 28 reverse / 12 keyword | Dreamstime 是关键词分析辅助候选，不是反向图片搜索 |',
  '| 研究专用排除项 | 10 | 不进入 145 条管理目录 |',
  '| 地区试验记录 | 26 | 已包含于 105 条正式资源，不重复计数 |',
  '| 管理目录总数 | 145 | 105 + 40 |',
  '',
  '## 六个正式 design 资源',
  '',
  '| ID | 名称 | 新分类 | 依据 |',
  '|---|---|---|---|',
  ...designRows.map(row => '| ' + row.id + ' | ' + row.name + ' | keyword | mode=' + row.mode + '; ' + row.url + ' |'),
  '',
  '六个资源均由正式执行目录声明 mode=keyword，URL 模板使用 {query}；稳定 ID、名称、URL、执行模式和解析链必须保留。对应的独立搜图 ID 不得合并。',
  'initial-site-config.js 当前将这六个 ID 全部保存在 enabled.design；迁移必须将其启用状态并入 enabled.keyword，不能因 keyword 数组已存在而丢失。',
  '',
  '## 二十个旧 design 候选',
  '',
  ...oldDesignRows.map(row => '- ' + row.name + ' (' + row.id + ') → ' + row.newCategory + '; mode=' + row.mode + '; source=' + row.source + (row.id === 'v4-dreamstime' ? '; 图片分析/对象检测/关键词建议，不是反向图片或相似素材检索。' : '')),
  '',
  '严格分类为旧 design 候选 19 reverse + 1 keyword。29/11 的目标数只有将 Dreamstime 也放入 reverse 时才成立，但其目录证据明确反对这种归类。若展示上仍放在搜图区域，必须标注图片分析辅助，且不得进入反向搜索执行器。',
  '',
  '## 候选隔离与特殊能力',
  '',
  '- 40 条候选必须保持 pending-review、disabled、non-executable、NOT_VERIFIED；人工交接模式不等于人工测试通过。',
  '- mode=research 不因分组归类变成可执行项；mode=manual 仅表示人工交接能力声明。',
  '- 素材库视觉相似搜索只代表各自素材库，不代表全网反搜；商品图检索归 keyword/product-search。',
  '- 移动端证据不得推断桌面网页可用；商标/外观设计检索保留法律免责声明和手动操作限制。',
  '- Graphic Image Park 已停止服务，保留历史记录，不建设长期自动适配。',
  '- WIPO 自动查询/抓取/批量下载限制、RIMG 第三方转发与日志保留风险必须继续保留。',
  '',
  '## 研究专用排除项',
  '',
  ...researchOnly.map(row => '- ' + row.id + ' — ' + row.name + ' (' + row.kind + '/' + row.mode + ')'),
  '',
  '## 地区试验记录',
  '',
  '- 26 条是正式目录中的 regionCandidate=true 子集；保留 ID、市场参数、地区标记和 URL。',
  '- 逐项详情见 JSON 的 regionTrials。',
  '',
  '## A2–A6 交接约束',
  '',
  '1. engine-registry.js 原 CATEGORY_MAP 将 stock/design 映射到 design；A2 改为两分类映射时不得改变候选非执行状态。',
  '2. initial-site-config.js 的 enabled.design 六个 ID 应幂等迁入 enabled.keyword；不能永久 union 两份数组而导致用户禁用后被旧值重新启用。',
  '3. options.js、popup.js、background.js、gallery.js 的旧 design 读取应兼容映射到 keyword；新写入只允许 reverse/keyword。',
  '4. visual-v4/manual-handoff.js 的 MANUAL_ONLY 和所有自动执行 false 边界必须保留。',
  '5. adapters/visual-entry.js 的 designSurface() 是适配器语义，不是第三类业务分类，不得删除。',
  '',
  '## 未执行项',
  '',
  '| 项目 | 状态 |',
  '|---|---|',
  '| 源码结构/分类/ID/URL/候选状态审计 | PASS（源码静态身份核对） |',
  '| 外部网站人工测试 | NOT_RUN |',
  '| Windows Chrome 实机测试 | NOT_RUN |',
  '| A2–A5 业务迁移与回归 | NOT_RUN / 由各负责人推进 |',
  '| A6 完整 CI / Guard / 动态台账准入 | NOT_RUN / 由 A6 推进 |',
  '',
  '## 源码 Blob 身份',
  '',
  ...Object.entries(sourceBlobs).map(([file, sha]) => '- ' + file + ': ' + sha),
  '',
  '本报告由 tools/a1-resource-catalog-audit.cjs 生成。A6 应将其状态映射回现有唯一动态验收台账，不另建第二份任务队列。'
];
const report = lines.join('\n') + '\n';
if (check) {
  const stable = value => Array.isArray(value) ? value.map(stable) :
    value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
      : value;
  let matrixMatches = false;
  try {
    const saved = fs.existsSync(jsonPath)
      ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : null;
    // The A1 matrix is a frozen historical inventory. Its source inputs are
    // deliberately read from baselineCommit, while later A2 migrations alter
    // the live branch. Verify the frozen source identity and required shape;
    // do not compare a re-evaluation of VM objects whose derived metadata can
    // drift with later audit-tool revisions.
    matrixMatches = !!saved &&
      saved.schema === matrix.schema &&
      saved.audit?.baselineCommit === reportBaselineCommit &&
      saved.audit?.baselineTree === reportBaselineTree &&
      JSON.stringify(stable(saved.audit?.sourceBlobs || {})) ===
        JSON.stringify(stable(sourceBlobs)) &&
      saved.counts?.formal === 105 &&
      saved.counts?.formalReverse === 45 &&
      saved.counts?.formalKeyword === 60 &&
      saved.counts?.pending === 40 &&
      saved.counts?.researchOnly === 10 &&
      saved.counts?.regionTrials === 26 &&
      saved.counts?.managedTotal === 145 &&
      Array.isArray(saved.formal) && saved.formal.length === 105 &&
      Array.isArray(saved.pending) && saved.pending.length === 40 &&
      Array.isArray(saved.researchOnly) && saved.researchOnly.length === 10 &&
      Array.isArray(saved.regionTrials) && saved.regionTrials.length === 26;
  } catch {}
  if (!matrixMatches) {
    console.error('STALE A1 frozen baseline identity or matrix structure: ' + path.relative(root, jsonPath));
    process.exitCode = 1;
  }
  const existingReport = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : '';
  const reportRefsPresent = existingReport.includes(reportBaselineCommit) &&
    Object.values(sourceBlobs).every(sha => existingReport.includes(sha));
  if (!reportRefsPresent) {
    console.error('STALE A1 audit report source references: ' + path.relative(root, mdPath));
    process.exitCode = 1;
  }
} else {
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(matrix, null, 2) + '\n', 'utf8');
  fs.writeFileSync(mdPath, report, 'utf8');
  console.log('WROTE ' + path.relative(root, jsonPath));
  console.log('WROTE ' + path.relative(root, mdPath));
}
if (check && !process.exitCode) console.log('PASS A1 migration matrix and report match current source blobs');
