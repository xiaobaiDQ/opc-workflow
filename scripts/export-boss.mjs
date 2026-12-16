#!/usr/bin/env node
// 老板看板导出单文件（R9.4）：把页面、收集器、记录和截图合成一个离线 HTML，可直接发到手机或转给别人。
// 用法：node scripts/export-boss.mjs [仓库根，默认 .] [--out <文件>]
// 默认写到 boss/export/board-<日期时间>.html（该目录已忽略，不入库）。只读仓库，不联网。
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, resolve } from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
const oi = args.indexOf('--out');
const out = oi >= 0 ? args[oi + 1] : null;
const root = resolve(args.find((a, i) => !a.startsWith('--') && (oi < 0 || i !== oi + 1)) || '.');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
const MAX_ONE = 5 * 1024 * 1024, MAX_ALL = 60 * 1024 * 1024;
const fail = m => { console.error('[boss-export] ' + m); process.exit(1); };

const read = rel => { const p = join(root, rel); if (!existsSync(p)) fail('找不到 ' + rel); return readFileSync(p, 'utf8'); };
const page = read('boss/index.html'), opc = read('boss/opc.js'), log = read('boss/log.js');

// 先在沙箱里跑一遍记录，收集要内嵌的截图
const box = { console: { error() {}, log() {} } }; box.window = box; vm.createContext(box);
try { vm.runInContext(opc, box, { timeout: 2000 }); vm.runInContext(log, box, { timeout: 2000 }); }
catch (e) { fail('boss/log.js 无法执行：' + e.message + '（先跑 boss-check）'); }
const shots = new Set();
box.OPC.db.tasks.forEach(t => t.steps.forEach(s => (Array.isArray(s.shots) ? s.shots : []).forEach(p => shots.add(p))));

const assets = {}, problems = []; let total = 0;
for (const p of shots) {
  const f = join(root, p), mime = MIME[extname(p).toLowerCase()];
  if (!mime) { problems.push(p + '：只支持 png/jpg/webp/gif'); continue; }
  if (!existsSync(f)) { problems.push(p + '：文件不存在'); continue; }
  const size = statSync(f).size;
  if (size > MAX_ONE) { problems.push(p + '：超过 5 MB，先压缩'); continue; }
  total += size;
  assets[p] = 'data:' + mime + ';base64,' + readFileSync(f).toString('base64');
}
if (total > MAX_ALL) problems.push('截图合计超过 60 MB，先压缩');
if (problems.length) fail('有 ' + problems.length + ' 处要改：\n  - ' + problems.join('\n  - '));

const inline = code => '<script>\n' + code.replace(/<\/(script)/gi, '<\\/$1') + '\n</script>';
let html = page;
const swap = (tag, body) => { if (!html.includes(tag)) fail('boss/index.html 里找不到 ' + tag + '（页面被改过？母版文件项目不改）'); html = html.replace(tag, () => body); };
swap('<script src="opc.js"></script>', inline(opc));
swap('<script src="log.js"></script>', inline('window.OPC_ASSETS = ' + JSON.stringify(assets) + ';') + '\n' + inline(log));

const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace(/[-:T]/g, '');
const target = out ? resolve(out) : join(root, 'boss/export', 'board-' + stamp + '.html');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, html);
console.log(`[boss-export] 已导出 ${target}（${(Buffer.byteLength(html) / 1024).toFixed(0)} KB，内嵌截图 ${Object.keys(assets).length} 张）`);
