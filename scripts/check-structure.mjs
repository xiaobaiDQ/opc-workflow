#!/usr/bin/env node
/**
 * 结构棘轮检查（零依赖，Node >= 16）：坏指标只许减、不许增。规则见 governance/structure.json，基线见 governance/baseline.json。
 * 用法：node scripts/check-structure.mjs [仓库根目录] [--staged | --update | --init | --report]
 *  - 默认：全量扫描工作区，与基线逐文件比较，任何文件的指标高于基线即失败。
 *  - --staged：提交钩子用，只查暂存区里新增/修改/改名的文件（改名继承原路径基线）；暂存的基线若被调高（含新增条目）也失败，经老板同意设 OPC_BASELINE_UP=1。
 *  - --update：在没有任何指标上升时，把基线下调到当前值（重构减少后在同一提交里跑）。
 *  - --init：首次接入时按当前存量生成基线（提交它需老板同意，见 --staged）。
 *  - --report：列出各规则最严重的文件，供里程碑体检开治理卡。
 * 规则两种：maxLines（文件行数超过阈值即计入，基线记行数：超长文件不许再变长）；pattern（正则命中次数）。
 * 规则字段：files（路径正则，限定范围）、excludeFiles（路径正则，排除，如测试文件、共享 HTTP 客户端）。
 * 行内豁免：命中行或其上一行写 `opc: allow <规则id> <原因>` 不计入；maxLines 规则把该标记写在文件前 5 行。没写原因不算豁免。--report 列出全部豁免。
 * 未配置 governance/structure.json 或规则为空时直接通过。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const root = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
const staged = has("--staged"), update = has("--update"), init = has("--init"), report = has("--report");
const CFG = "governance/structure.json", BASE = "governance/baseline.json";
const git = (a) => execFileSync("git", ["-c", "core.quotepath=off", ...a], { cwd: root, encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", "ignore"] });
const tryGit = (a) => { try { return git(a); } catch { return null; } };
const readWork = (p) => { try { return fs.readFileSync(path.join(root, p), "utf8"); } catch { return null; } };
const readIdx = (p) => tryGit(["show", `:${p}`]);
const readHead = (p) => tryGit(["show", `HEAD:${p}`]);
const read = staged ? readIdx : readWork;

const cfgText = read(CFG);
if (!cfgText) process.exit(0);
const cfg = JSON.parse(cfgText);
const rules = (cfg.rules || []).map((r) => ({ ...r, file: new RegExp(r.files || "."), skip: r.excludeFiles ? new RegExp(r.excludeFiles, "i") : null, re: r.pattern ? new RegExp(r.pattern, "gm") : null }));
if (!rules.length) process.exit(0);
const include = cfg.include || [""], exclude = cfg.exclude || [];
const inScope = (p) => include.some((i) => p.startsWith(i)) && !exclude.some((e) => p.startsWith(e)) && !p.startsWith("governance/");

const parse = (t) => { try { return t ? JSON.parse(t) : {}; } catch { console.error(`[FAIL] ${BASE} 不是合法 JSON`); process.exit(1); } };
const base = init ? {} : parse(read(BASE));
const get = (b, id, f) => (b[id] && b[id][f]) || 0;

const allows = [], badAllows = [];
// 某行是否带该规则的豁免标记：返回原因；标记存在但没写原因返回 ""，没有标记返回 null
const allowOf = (line, id) => {
  const m = line && line.match(new RegExp(`opc:\\s*allow\\s+${id.replace(/[-]/g, "\\-")}(?![\\w-])\\s*(.*)$`));
  return m ? m[1].replace(/\*\/|-->|#}/g, "").trim() : null;
};
function measure(file, text) {
  const out = {}, lines = text.split("\n");
  for (const r of rules) {
    if (!r.file.test(file) || (r.skip && r.skip.test(file))) continue;
    let v = 0;
    if (r.maxLines) {
      const n = lines.length - (text.endsWith("\n") ? 1 : 0);
      if (n > r.maxLines) {
        const why = lines.slice(0, 5).map((l) => allowOf(l, r.id)).find((x) => x !== null);
        if (why) allows.push(`${file}: ${r.id}（${n} 行）— ${why}`); else { v = n; if (why === "") badAllows.push(`${file}: ${r.id} 豁免没写原因`); }
      }
    } else if (r.re) {
      r.re.lastIndex = 0;
      let m;
      while ((m = r.re.exec(text))) {
        if (m[0] === "") { r.re.lastIndex++; continue; }
        const ln = text.slice(0, m.index).split("\n").length - 1;
        const why = [allowOf(lines[ln], r.id), allowOf(lines[ln - 1], r.id)].find((x) => x !== null);
        if (why) allows.push(`${file}:${ln + 1}: ${r.id} — ${why}`);
        else { v++; if (why === "") badAllows.push(`${file}:${ln + 1}: ${r.id} 豁免没写原因`); }
      }
    }
    if (v) out[r.id] = v;
  }
  return out;
}

// 待查文件：staged 只查改动文件（改名带原路径），否则全量
let targets = [];
if (staged) {
  for (const line of git(["diff", "--cached", "-M", "--name-status", "--diff-filter=ACMR"]).split("\n").filter(Boolean)) {
    const [st, a, b] = line.split("\t");
    targets.push(st.startsWith("R") ? { file: b, from: a } : { file: a, from: a });
  }
} else {
  targets = git(["ls-files", "-co", "--exclude-standard"]).split("\n").filter(Boolean).map((f) => ({ file: f, from: f }));
}
targets = targets.filter((t) => inScope(t.file));

const errors = [], downs = [], cur = {};
for (const { file, from } of targets) {
  const text = read(file);
  if (text == null || text.includes("\0")) continue;
  const m = measure(file, text);
  for (const r of rules) {
    const v = m[r.id] || 0, b = Math.max(get(base, r.id, file), get(base, r.id, from));
    if (v) (cur[r.id] ||= {})[file] = v;
    if (v > b) errors.push(`${file}: ${r.desc || r.id} ${b} → ${v}${r.maxLines ? " 行" : " 处"}`);
    else if (v < b) downs.push(`${file}: ${r.id} ${b} → ${v}`);
  }
}

// staged：基线不许私自调高
if (staged && !process.env.OPC_BASELINE_UP) {
  const headBase = parse(readHead(BASE)), idxBase = parse(readIdx(BASE));
  for (const id of Object.keys(idxBase)) for (const f of Object.keys(idxBase[id] || {}))
    if (idxBase[id][f] > get(headBase, id, f)) errors.push(`${BASE}: ${id} / ${f} 基线被调高 ${get(headBase, id, f)} → ${idxBase[id][f]}（须老板同意：OPC_BASELINE_UP=1）`);
}

if (report) {
  for (const r of rules) {
    const rows = Object.entries(cur[r.id] || {}).sort((a, b) => b[1] - a[1]);
    console.log(`\n## ${r.id}（${r.desc || ""}）：${rows.length} 个文件`);
    rows.slice(0, 10).forEach(([f, v]) => console.log(`  ${String(v).padStart(6)}  ${f}`));
  }
  console.log(`\n## 行内豁免：${allows.length} 处`);
  allows.forEach((a) => console.log(`  ${a}`));
  process.exit(0);
}

if (init || update) {
  if (update && errors.length) { errors.forEach((e) => console.error(`[FAIL] ${e}`)); console.error("有指标上升，拒绝更新基线：先修掉，或经老板同意后改用 --init 重建"); process.exit(1); }
  fs.writeFileSync(path.join(root, BASE), JSON.stringify(cur, null, 2) + "\n", "utf8");
  console.log(`已写入 ${BASE}（${Object.values(cur).reduce((n, o) => n + Object.keys(o).length, 0)} 条）`);
  process.exit(0);
}

downs.forEach((d) => console.log(`[DOWN] ${d}（可运行 --update 下调基线）`));
badAllows.forEach((b) => console.log(`[WARN] ${b}（不算豁免）`));
errors.forEach((e) => console.error(`[FAIL] ${e}`));
console.log(`结构棘轮：查 ${targets.length} 个文件，${errors.length} 处上升，${downs.length} 处下降`);
process.exit(errors.length ? 1 : 0);
