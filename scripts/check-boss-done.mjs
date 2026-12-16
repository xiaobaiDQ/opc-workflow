#!/usr/bin/env node
// 老板看板收尾门禁（AGENTS.md 第 9 节、R9.4；pre-commit 调用，只读暂存区与 HEAD）
// 默认（主分支，含合并提交）：本次提交把业务任务卡 tasks/T-XXX*.md 的「当前状态」改成 done（含改名），
//   暂存区的 boss/log.js 执行后该任务必须是 done 状态（OPC.state('T-XXX', 'done')）。注释、字符串不算。
// --branch（非主分支普通提交）：任务卡一律不许在分支上改成 done，done 由 GM 合并后在主分支改（R3.7）。
// 用法：node scripts/check-boss-done.mjs [仓库根，默认 .] [--branch]
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const args = process.argv.slice(2);
const root = args.find(a => !a.startsWith('--')) || '.';
const onBranch = args.includes('--branch');
const git = (...a) => { try { return execFileSync('git', ['-C', root, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const status = text => ((text || '').match(/\*\*(?:当前)?状态\*\*\s*[：:]\s*`?([A-Za-z]+)/) || [])[1]?.toLowerCase() || '';
const idOf = f => (f.match(/^tasks\/(T-\d+)(?![0-9])[^/]*\.md$/) || [])[1];

// 暂存的任务卡（含改名：取改名前路径查 HEAD 状态）
const turnedDone = [];
for (const row of (git('diff', '--cached', '--name-status', '-M', '--diff-filter=AMR') || '').split('\n')) {
  const parts = row.split('\t'); if (parts.length < 2) continue;
  const now = parts[parts.length - 1], before = parts[0].startsWith('R') ? parts[1] : now;
  const id = idOf(now); if (!id) continue;
  if (status(git('show', ':' + now)) !== 'done') continue;
  if (status(git('show', 'HEAD:' + before)) === 'done') continue;   // 原本就是 done，不是这次收尾
  turnedDone.push(id);
}
if (!turnedDone.length) process.exit(0);

if (onBranch) {
  console.error('[boss-done] 分支上不许把任务卡改成 done：' + turnedDone.join('、'));
  console.error('  交卷改 review；done 由 GM 合并后在主分支改，同一提交记老板看板（R3.7、R9.4）。');
  process.exit(1);
}

// 执行暂存区的 opc.js + log.js，按执行结果判断（注释与字符串里的示例不算）
const box = { console: { error() {}, log() {} } }; box.window = box; vm.createContext(box);
try {
  vm.runInContext(git('show', ':boss/opc.js') || '', box, { timeout: 2000 });
  vm.runInContext(git('show', ':boss/log.js') || '', box, { timeout: 2000 });
} catch (e) {
  console.error('[boss-done] boss/log.js 无法执行：' + e.message); process.exit(1);
}
const lacking = turnedDone.filter(id => box.OPC?.db?.byId?.[id]?.state !== 'done');
if (lacking.length) {
  console.error('[boss-done] 这些任务卡本次改成了 done，但 boss/log.js 没记收尾：' + lacking.join('、'));
  console.error('  同一次提交给 boss/log.js 追加“合并”一站和 OPC.state(\'<编号>\', \'done\')，跑 boss-check 后一起 git add（R9.4）。');
  process.exit(1);
}
console.log('[boss-done] 收尾已记老板看板：' + turnedDone.join('、'));
