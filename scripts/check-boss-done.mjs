#!/usr/bin/env node
// 老板看板收尾门禁（AGENTS.md 第 9 节、R9.4；pre-commit 在主分支普通提交时调用）
// 规则：本次提交把业务任务卡（tasks/T-XXX*.md、tasks/G-XXX*.md）的「当前状态」改成 done，
//       同一次提交就必须给 boss/log.js 新增 OPC.state('T-XXX', 'done')。漏记老板看板就不算收尾。
// 用法：node scripts/check-boss-done.mjs [仓库根，默认 .]   只读暂存区与 HEAD，不改文件。
import { execFileSync } from 'node:child_process';

const root = process.argv.slice(2).find(a => !a.startsWith('--')) || '.';
const git = (...a) => { try { return execFileSync('git', ['-C', root, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const status = text => ((text || '').match(/\*\*(?:当前)?状态\*\*\s*[：:]\s*`?([A-Za-z]+)/) || [])[1]?.toLowerCase() || '';

const cards = (git('diff', '--cached', '--name-only', '--diff-filter=AM') || '')
  .split('\n').filter(f => /^tasks\/[TG]-[0-9A-Za-z-]+[^/]*\.md$/.test(f));
const turnedDone = [];
for (const f of cards) {
  if (status(git('show', ':' + f)) !== 'done') continue;
  if (status(git('show', 'HEAD:' + f)) === 'done') continue;   // 原本就是 done，不是这次收尾
  const id = f.match(/^tasks\/([TG]-[0-9]+(?:-[0-9]+)?)/)?.[1];
  if (id) turnedDone.push({ id, f });
}
if (!turnedDone.length) process.exit(0);

const newLog = git('show', ':boss/log.js') || '';
const marked = (log, id) => new RegExp(`OPC\\.state\\(\\s*['"]${id}['"]\\s*,\\s*['"]done['"]\\s*\\)`).test(log);
const lacking = turnedDone.filter(({ id }) => !marked(newLog, id));
if (lacking.length) {
  console.error('[boss-done] 这些任务卡本次改成了 done，但 boss/log.js 没记收尾：' + lacking.map(x => x.id).join('、'));
  console.error('  同一次提交给 boss/log.js 追加“合并”一站和 OPC.state(\'<编号>\', \'done\')，跑 boss-check 后一起 git add（R9.4）。');
  process.exit(1);
}
console.log('[boss-done] 收尾已记老板看板：' + turnedDone.map(x => x.id).join('、'));
