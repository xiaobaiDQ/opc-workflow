#!/usr/bin/env node
/**
 * 任务卡与看板一致性检查（零依赖，Node >= 16）。
 * 用法：node scripts/check-tasks.mjs [仓库根目录] [--fix | --cards-only]
 *  - 错误（退出码 1）：① 卡片状态为 done 但第 4 节仍有 `未验证` / `实测失败`；
 *                      ② 看板状态列与卡片「当前状态」不一致（--fix 时以卡片为准改写看板，仅 GM 在主分支使用）。
 *  - --cards-only：只查卡片（任务分支上用，看板由 GM 在主分支同步）。
 *  - 提示（不失败）：卡片未登记看板。
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const fix = args.includes("--fix");
const cardsOnly = args.includes("--cards-only");
const root = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
const dir = path.join(root, "tasks");
const boardPath = path.join(dir, "board.md");
const errors = [];
const warns = [];

const cards = {};
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^([TM]-\d+)[^/]*\.md$/);
  if (!m) continue;
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  const st = text.match(/(?:当前)?状态\*{0,2}\s*[：:]\s*`([a-z]+)`/);
  if (!st) { errors.push(`${f}: 找不到「当前状态」字段，看板无法核对`); continue; }
  const status = st[1];
  cards[m[1]] = { file: f, status };
  if (status === "done") {
    const sec = text.split(/^## /m).find((s) => s.startsWith("4."));
    if (sec && /`(未验证|实测失败)`/.test(sec)) {
      errors.push(`${f}: 状态 done，但第 4 节验收仍有 \`未验证\`/\`实测失败\`（应补实测，或改 blocked/review）`);
    }
  }
}

let board = !cardsOnly && fs.existsSync(boardPath) ? fs.readFileSync(boardPath, "utf8") : "";
const seen = new Set();
board = board.replace(/^\|\s*([TM]-\d+)\s*\|(.*)\|\s*`?([a-z]+)`?\s*\|\s*$/gm, (line, id, mid, bstatus) => {
  seen.add(id);
  const card = cards[id];
  if (!card) return line; // 编排示例等无卡行不计
  if (card.status === bstatus) return line;
  if (fix) return `| ${id} |${mid}| ${card.status} |`;
  errors.push(`看板 ${id} = ${bstatus}，卡片 ${card.file} = ${card.status}`);
  return line;
});
if (board) for (const id of Object.keys(cards)) if (!seen.has(id)) warns.push(`${cards[id].file}: 未登记到看板`);
if (fix && board) fs.writeFileSync(boardPath, board, "utf8");

warns.forEach((w) => console.log(`[WARN] ${w}`));
errors.forEach((e) => console.error(`[FAIL] ${e}`));
console.log(`${Object.keys(cards).length} 张卡，${errors.length} 个错误，${warns.length} 个提示${fix ? "（已按卡片改写看板状态列）" : ""}`);
process.exit(errors.length ? 1 : 0);
