#!/usr/bin/env node
// 规则文件自检（零依赖）：防止规则拆分后引用断链、核心文件重新长胖。
// 用法：node scripts/check-rules.mjs [仓库根，默认 .]
// 查：① AGENTS.md 不超过上限；② 正文里引用的 R<节>.<序> 都能在细则文件里找到定义；
//     ③ 引用的 docs/OPC-*.md 都存在；④ 「AGENTS.md 第 N 节」的 N 在 1~10；⑤ 不再引用已删除的 docs/OPC-REFERENCE.md。
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv.slice(2).find(a => !a.startsWith('--')) || '.';
const CORE_MAX = 12 * 1024;                       // 核心上限；要调高须老板同意
const MODULES = ['docs/OPC-REVIEW.md', 'docs/OPC-DELIVERY.md', 'docs/OPC-BOSS.md', 'docs/OPC-GM.md'];
const SCAN_DIRS = ['roles', 'docs', 'tasks', 'scripts', '.githooks', 'boss'];
const SCAN_FILES = ['AGENTS.md', 'README.md', 'CLAUDE.md', 'Makefile'];
const SKIP = /(^|\/)(CHANGELOG\.md|FEEDBACK\.md|reviews\/|node_modules\/|check-rules\.mjs$)/;

const problems = [];
const read = rel => readFileSync(join(root, rel), 'utf8');
const walk = dir => {
  const abs = join(root, dir); if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap(n => {
    const p = join(abs, n), rel = relative(root, p).replace(/\\/g, '/');
    return statSync(p).isDirectory() ? walk(rel) : /\.(md|mjs|js|html|ps1|sh)$|^[^.]+$/.test(n) ? [rel] : [];
  });
};

// ① 核心大小
if (!existsSync(join(root, 'AGENTS.md'))) problems.push('缺 AGENTS.md');
else {
  const size = Buffer.byteLength(read('AGENTS.md'));
  if (size > CORE_MAX) problems.push(`AGENTS.md ${size} 字节，超过上限 ${CORE_MAX}：新细则写进 docs/OPC-*.md，核心只留一句和指向`);
}

// 细则里定义过的 R 编号（形如 **R3.12 标题**）
const defined = new Set();
for (const m of MODULES) {
  if (!existsSync(join(root, m))) { problems.push(`缺细则文件 ${m}`); continue; }
  for (const x of read(m).matchAll(/\*\*R(\d+\.\d+)\b/g)) defined.add(x[1]);
}

const files = [...new Set([...SCAN_FILES.filter(f => existsSync(join(root, f))), ...SCAN_DIRS.flatMap(walk)])].filter(f => !SKIP.test(f));
for (const f of files) {
  const text = read(f);
  text.split('\n').forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    // ② R 编号引用（去掉“原 …”这类出处说明）
    for (const x of line.matchAll(/(?<![A-Za-z0-9])R(\d+)\.(\d+)(?:[–-](\d+))?/g)) {
      const [sec, a, b] = [x[1], +x[2], x[3] ? +x[3] : +x[2]];
      for (let n = a; n <= b; n++) if (!defined.has(`${sec}.${n}`)) problems.push(`${at} 引用的 R${sec}.${n} 在细则文件里找不到`);
    }
    // ③ 细则文件路径
    for (const x of line.matchAll(/docs\/OPC-[A-Z]+\.md/g)) {
      if (x[0] === 'docs/OPC-REFERENCE.md') { if (!/原\s*`?docs\/OPC-REFERENCE/.test(line)) problems.push(`${at} 还在引用已拆分删除的 docs/OPC-REFERENCE.md`); }
      else if (!existsSync(join(root, x[0]))) problems.push(`${at} 引用的 ${x[0]} 不存在`);
    }
    // ④ 核心节号
    for (const x of line.matchAll(/AGENTS\.md`?\s*第\s*(\d+)\s*节/g)) if (+x[1] < 1 || +x[1] > 10) problems.push(`${at} AGENTS.md 只有第 1~10 节，引用了第 ${x[1]} 节`);
  });
}

if (problems.length) {
  console.error(`[rules-check] ${problems.length} 处要改：\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log(`[rules-check] 通过：查了 ${files.length} 个文件，细则定义 ${defined.size} 条 R 编号，AGENTS.md ${Buffer.byteLength(read('AGENTS.md'))} 字节`);
