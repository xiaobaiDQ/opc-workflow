#!/usr/bin/env node
// 老板看板记录检查（AGENTS.md 第 9 节、docs/OPC-BOSS.md R9.4）
// 用法：node scripts/check-boss.mjs [仓库根，默认 .] [--staged]
//   --staged  检查暂存区里的 boss/log.js（pre-commit 用），否则检查工作区
// 只读：把 boss/opc.js 与 boss/log.js 放进隔离沙箱执行，不联网、不写文件。
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
const root = args.find(a => !a.startsWith('--')) || '.';
const staged = args.includes('--staged');
const read = rel => staged
  ? execFileSync('git', ['-C', root, 'show', ':' + rel], { encoding: 'utf8' })
  : readFileSync(join(root, rel), 'utf8');

const hasFile = rel => {
  if (!staged) return existsSync(join(root, rel));
  try { execFileSync('git', ['-C', root, 'cat-file', '-e', ':' + rel], { stdio: 'ignore' }); return true; } catch { return false; }
};
const KINDS = ['决策', '完成一批', '审查', '体验', '打回', '返工', '待拍板', '拍板', '老板打回', '熔断', '合并', '更正', '取消'];
const VERDICTS = ['ok', 'fail', 'warn'];
const STATES = ['doing', 'done', 'paused', 'dropped'];

if (!staged && !existsSync(join(root, 'boss/log.js'))) { console.log('[boss-check] 没有 boss/log.js，跳过'); process.exit(0); }

const sandbox = { console: { error() {}, log() {} } };
sandbox.window = sandbox;
vm.createContext(sandbox);
const problems = [];
try {
  vm.runInContext(read('boss/opc.js'), sandbox, { filename: 'boss/opc.js', timeout: 2000 });
  vm.runInContext(read('boss/log.js'), sandbox, { filename: 'boss/log.js', timeout: 2000 });
} catch (e) {
  console.error('[boss-check] boss/log.js 无法执行（语法错误或写错函数名）：' + e.message);
  process.exit(1);
}
const db = sandbox.OPC.db;
db.errors.forEach(m => problems.push(m));
const lines = (db.project.bizlines || []).map(b => b.id);
if (!db.project.name || /^（/.test(db.project.name)) problems.push('OPC.project 没填项目名');

for (const t of db.tasks) {
  const at = t.id;
  if (!/^[TGM]-\d+(-\d+)?$/.test(t.id || '')) problems.push(`${at} 编号要写成 T-012 或 G-1216-1 这种格式`);
  if (!t.title) problems.push(`${at} 没写 title`);
  if (lines.length && !lines.includes(t.biz)) problems.push(`${at} 的业务线 biz='${t.biz}' 不在 OPC.project 的 bizlines 里`);
  if (!STATES.includes(t.state)) problems.push(`${at} 状态 '${t.state}' 无效，只能是 ${STATES.join(' / ')}`);
  if (t.state === 'done' && !t.steps.some(s => s.kind === '合并' || s.kind === '取消')) problems.push(`${at} 标了 done，但没有“合并”这一站`);
  for (const s of t.steps) {
    const r = s.ref;
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s.at || '')) problems.push(`${r} 时间 at 要写成 'YYYY-MM-DD HH:mm'（取对应提交或文件的落库时间）`);
    if (!s.who) problems.push(`${r} 没写 who（角色 · 模型）`);
    if (!KINDS.includes(s.kind)) problems.push(`${r} kind '${s.kind}' 不在约定里：${KINDS.join('、')}`);
    if (s.verdict && !VERDICTS.includes(s.verdict)) problems.push(`${r} verdict 只能是 ok / fail / warn`);
    if (['打回', '老板打回', '熔断'].includes(s.kind) && s.verdict !== 'fail') problems.push(`${r} 打回要写 verdict: 'fail'`);
    if (s.kind === '拍板' && s.answers !== undefined && ![].concat(s.answers).every(a => t.steps.some(x => x.ref === a && x.kind === '待拍板'))) problems.push(`${r} answers 要写本任务里某个“待拍板”站的编号，如 '${t.id}.S03'`);
    if (s.kind === '待拍板' && s.verdict !== 'warn') problems.push(`${r} 待拍板要写 verdict: 'warn'`);
    if (!s.plain) problems.push(`${r} 没写 plain（给老板的大白话）`);
    else if (s.plain.length > 120) problems.push(`${r} plain 超过 120 字，拆成两站或精简`);
    if (!s.raw) problems.push(`${r} 没写 raw（原文出处）`);
    if (s.decision && (!s.decision.chose || !Array.isArray(s.decision.dropped))) problems.push(`${r} decision 要写 { chose, dropped: [{ opt, why }] }`);
    if (s.kind === '合并' && /^T-/.test(t.id)) {
      const c = s.cover;
      if (!c || !['ran', 'reused', 'none'].every(k => Array.isArray(c[k]))) problems.push(`${r} 合并站要写 cover: { ran: [...], reused: [...], none: [...] }（照抄任务卡覆盖小结，R9.5）`);
    }
    if (s.url && !/^https?:\/\//.test(s.url)) problems.push(`${r} url 要写完整地址（http:// 或 https:// 开头），发出前先实测能打开`);
    if (s.shots !== undefined) {
      if (!Array.isArray(s.shots)) problems.push(`${r} shots 要写成数组：['tasks/reviews/assets/...png']`);
      else for (const p of s.shots) {
        if (typeof p !== 'string' || !/\.(png|jpe?g|webp|gif)$/i.test(p)) { problems.push(`${r} 截图 ${p} 只支持 png/jpg/webp/gif`); continue; }
        if (/^(\/|[a-z]:|\.\.)/i.test(p)) { problems.push(`${r} 截图 ${p} 要写仓库内相对路径`); continue; }
        if (!hasFile(p)) problems.push(`${r} 截图 ${p} 不在仓库里（先把压缩过的截图提交到 tasks/reviews/assets/ 等目录）`);
        else if (!staged && statSync(join(root, p)).size > 5 * 1024 * 1024) problems.push(`${r} 截图 ${p} 超过 5 MB，先压缩`);
      }
    }
  }
}

if (problems.length) {
  console.error('[boss-check] 看板记录有 ' + problems.length + ' 处问题：\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`[boss-check] 通过：${db.tasks.length} 个任务，${db.tasks.reduce((a, t) => a + t.steps.length, 0)} 站`);
