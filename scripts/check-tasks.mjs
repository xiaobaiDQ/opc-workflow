#!/usr/bin/env node
/**
 * 任务卡与看板一致性检查（零依赖，Node >= 16）。
 * 用法：node scripts/check-tasks.mjs [仓库根目录] [--staged] [--fix | --cards-only]
 *  - --staged：读取 Git 暂存区（即将提交的版本）而非工作区，供提交钩子使用。
 *  - --cards-only：只查卡片（任务分支上用，看板由 GM 在主分支同步）。
 *  - --fix：全部卡片校验通过后，才以卡片为准改写看板状态列（仅 GM 在主分支、工作区使用）；看板上的 done 永不降级。
 * 错误（退出码 1）：
 *  ① 卡片缺少或写错「当前状态」字段（须为 todo/doing/blocked/review/done）；
 *  ② done 卡验收节（第 4 节或标题含「验收」）的勾选行仍含 未验证 / 实测失败（有无反引号均算），或证据为空（`已豁免（…）` 除外）；
 *  ③ 看板状态列与卡片状态不一致（状态列可带说明，如 `review（待合入确认）`）；
 *  ④ 看板已 done 而卡片未回填 done：--fix 也不改看板，须先回填卡片（确属误标由 GM 手动改看板）。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const fix = has("--fix"), cardsOnly = has("--cards-only"), staged = has("--staged");
const root = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
if (fix && staged) { console.error("--fix 只能用于工作区"); process.exit(2); }

const git = (a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
const list = () => staged
  ? git(["ls-files", "-z", "--", "tasks/"]).split("\0").filter(Boolean).filter((p) => p.split("/").length === 2).map((p) => p.slice(6))
  : fs.readdirSync(path.join(root, "tasks"));
const read = (f) => staged ? git(["show", `:tasks/${f}`]) : fs.readFileSync(path.join(root, "tasks", f), "utf8");
const exists = (f) => staged ? list().includes(f) : fs.existsSync(path.join(root, "tasks", f));

const STATES = ["todo", "doing", "blocked", "review", "done"];
const errors = [], warns = [], boardErrors = [], downgrades = [];
const cards = {};

for (const f of list()) {
  const m = f.match(/^([TM]-\d+)[^/]*\.md$/);
  if (!m) continue;
  const text = read(f);
  // 显式字段：**当前状态**：`review` 或 **状态**：done（取第一处）
  const st = text.match(/\*\*(?:当前)?状态\*\*\s*[：:]\s*`?([A-Za-z]+)/);
  const status = st && st[1].toLowerCase();
  if (!STATES.includes(status)) { errors.push(`${f}: 缺少有效的「**当前状态**：\`todo|doing|blocked|review|done\`」字段`); continue; }
  cards[m[1]] = { file: f, status };
  if (status !== "done") continue;
  // 验收节：第 4 节，或标题含「验收」的节（兼容旧卡编号）
  const secs = text.split(/^## /m).slice(1).filter((s) => /^4[.．、\s]/.test(s) || /验收/.test(s.split("\n")[0]));
  if (!secs.length) { errors.push(`${f}: 状态 done，但找不到验收节（第 4 节或标题含「验收」）`); continue; }
  let pending = 0, empty = 0;
  for (const line of secs.join("\n").split("\n").filter((l) => /^\s*- \[[ xX]\]/.test(l))) {
    if (/已豁免/.test(line)) continue;
    if (/未验证|实测失败/.test(line)) pending++;
    else {
      const ev = line.match(/证据[^｜|：:]*[：:](.*)$/);
      if (ev && ev[1].replace(/[`*\s。.、-]/g, "") === "") empty++;
    }
  }
  if (pending) errors.push(`${f}: done 但有 ${pending} 条验收仍为 未验证/实测失败`);
  if (empty) errors.push(`${f}: done 但有 ${empty} 条验收证据为空`);
}

let board = !cardsOnly && exists("board.md") ? read("board.md") : "";
const seen = new Set();
const fixed = board.replace(/^(\|\s*([TM]-\d+)\s*\|.*\|\s*)([^|]*?)(\s*\|\s*)$/gm, (line, head, id, cell, tail) => {
  seen.add(id);
  const card = cards[id];
  if (!card) return line; // 编排示例等无卡行不计
  const bm = cell.replace(/`/g, "").match(/^([a-z]+)(.*)$/);
  const bstatus = bm && STATES.includes(bm[1]) ? bm[1] : null;
  if (bstatus === card.status) return line;
  if (bstatus === "done") { // 不降级完成：多为 GM 合并时只改了看板、没回填卡片
    downgrades.push(`看板 ${id} = done，卡片 ${card.file} = ${card.status}：不降级看板，请先在卡片回填 done（确属误标由 GM 手动改看板）`);
    return line;
  }
  boardErrors.push(`看板 ${id} =「${cell}」，卡片 ${card.file} = ${card.status}`);
  return `${head}${card.status}${tail}`;
});
if (board) for (const id of Object.keys(cards)) if (!seen.has(id)) warns.push(`${cards[id].file}: 未登记到看板`);

let note = "";
if (fix && board && boardErrors.length) {
  if (errors.length) note = "（卡片有错，未改写看板）";
  else { fs.writeFileSync(path.join(root, "tasks", "board.md"), fixed, "utf8"); note = `（已按卡片改写看板 ${boardErrors.length} 处）`; boardErrors.length = 0; }
}
const all = errors.concat(boardErrors, downgrades);
warns.forEach((w) => console.log(`[WARN] ${w}`));
all.forEach((e) => console.error(`[FAIL] ${e}`));
console.log(`${Object.keys(cards).length} 张卡，${all.length} 个错误，${warns.length} 个提示${note}`);
process.exit(all.length ? 1 : 0);
