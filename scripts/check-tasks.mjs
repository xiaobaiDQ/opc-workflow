#!/usr/bin/env node
/**
 * 任务卡与看板一致性检查（零依赖，Node >= 16）。v1.2 起合入业务项目实战改进：增量检查、合并行、转卡、paused 状态、done 不降级。
 * 用法：node scripts/check-tasks.mjs [仓库根目录] [--staged] [--cards-only] [--fix] [--changed=<路径> ...]
 *  - --staged：读取 Git 暂存区（即将提交的版本）而非工作区，供提交钩子使用。
 *  - --cards-only：只查卡片（任务分支上用，看板由 GM 在主分支同步）。
 *  - --changed=<路径>：增量模式（提交钩子用）。只报「本次改动到的卡片」的错误，以及
 *    「看板上被本次改动到的行」和「本次改动到的卡片在看板上的对应行」的状态冲突；
 *    未被改到的历史卡不参与判定，避免一张旧卡锁死所有人的提交。
 *    可重复传多个路径（如 --changed=tasks/T-118.md --changed=tasks/board.md）。全量扫描请手动跑不带 --changed 的命令。
 *  - --fix：仅工作区可用。全部卡片校验通过后，才以卡片为准改写看板状态列（仅 GM 在主分支使用）。
 *    「看板比卡片更准」：只要某行会出现「看板 done → 卡片非 done」（降级 done），
 *    一律拒绝写入并报错，请先回填卡片；降级只能由 GM 明确决定后手工改。
 * 错误（退出码 1）：
 *  ① 卡片缺少或写错「当前状态」字段（须为 todo/doing/blocked/paused/review/done）；
 *  ② done 卡的验收行（标题含「验收」的节内的勾选行；其他节只有带「证据」字段的勾选行）仍含 未验证 / 实测失败
 *     （有无反引号均算），或证据为空；
 *     例外：行内写 `已豁免（…）`；或写明「→ 转 T-xxx 后续核验」且目标卡确实存在（改为提示，不阻断）。
 *     done 卡没有标题含「验收」的节时只提示，不阻断（避免 §4「审查」等节被误当验收节）。
 *  ③ 看板状态列与卡片状态不一致（状态列可带说明，如 `review（待合入确认）`）；增量模式下也查
 *     「本次改动到的卡片」在看板上的对应行，所以改卡不改看板（如卡改 done、看板仍 doing）同样会拦。
 *  ④ --fix 会降级看板 done 时拒绝改写（不覆盖看板）。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const fix = has("--fix"), cardsOnly = has("--cards-only"), staged = has("--staged");
const root = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
const norm = (p) => p.replace(/\\/g, "/").replace(/^\.\//, "");
const changed = args.filter((a) => a.startsWith("--changed=")).map((a) => norm(a.slice("--changed=".length)));
const incremental = changed.length > 0;
if (fix && staged) { console.error("--fix 只能用于工作区"); process.exit(2); }
if (fix && incremental) { console.error("--fix 不能与 --changed 同时使用"); process.exit(2); }

const git = (a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 });
const list = () => staged
  ? git(["ls-files", "-z", "--", "tasks/"]).split("\0").filter(Boolean).filter((p) => p.split("/").length === 2).map((p) => p.slice(6))
  : fs.readdirSync(path.join(root, "tasks"));
const read = (f) => staged ? git(["show", `:tasks/${f}`]) : fs.readFileSync(path.join(root, "tasks", f), "utf8");
const exists = (f) => staged ? list().includes(f) : fs.existsSync(path.join(root, "tasks", f));

const STATES = ["todo", "doing", "blocked", "paused", "review", "done"];
const errors = [], warns = [], boardErrors = [], downgrades = [];
const cards = {};

// 第一遍：只收状态（去向标注要能查到目标卡是否存在，所以先建全量索引）
const entries = [];
for (const f of list()) {
  const m = f.match(/^([TM]-\d+)[^/]*\.md$/);
  if (!m) continue;
  const text = read(f);
  entries.push({ file: f, id: m[1], text });
  // 显式字段：**当前状态**：`review` 或 **状态**：done（取第一处）
  const st = text.match(/\*\*(?:当前)?状态\*\*\s*[：:]\s*`?([A-Za-z]+)/);
  const status = st && st[1].toLowerCase();
  if (!STATES.includes(status)) { errors.push({ file: f, msg: `${f}: 缺少有效的「**当前状态**：\`todo|doing|blocked|paused|review|done\`」字段` }); continue; }
  cards[m[1]] = { file: f, status };
}

// 沿用的提交号须真实存在（不在 git 仓库里运行时跳过这一项）
const commitExists = (sha) => {
  try { execFileSync("git", ["-C", root, "cat-file", "-e", sha + "^{commit}"], { stdio: "ignore" }); return true; }
  catch { try { execFileSync("git", ["-C", root, "rev-parse", "--git-dir"], { stdio: "ignore" }); return false; } catch { return true; } }
};

// 第二遍：done 卡的验收逐条核对
for (const { file: f, id, text } of entries) {
  if (!cards[id] || cards[id].status !== "done") continue;
  // 验收行：标题含「验收」的节内的勾选行；其他节（如 §4「审查」）只有自带「证据」字段的勾选行才算，
  // 避免把 §4 审查里出现「未验证」字样的讨论/待办当成验收项误拦。
  const secs = text.split(/^## /m).slice(1);
  const accSecs = secs.filter((s) => /验收/.test(s.split("\n")[0]));
  const rows = [];
  for (const s of secs) {
    const inAcc = /验收/.test(s.split("\n")[0]);
    for (const line of s.split("\n")) {
      if (!/^\s*- \[[ xX]\]/.test(line)) continue;
      if (inAcc || /证据/.test(line)) rows.push(line);
    }
  }
  if (!accSecs.length) warns.push({ file: f, msg: `${f}: 状态 done，但没有标题含「验收」的节（只核对带「证据」的勾选行，不阻断）` });
  let pending = 0, empty = 0, deferred = 0, badReuse = 0;
  const targets = new Set();
  for (const line of rows) {
    if (/已豁免/.test(line)) continue;
    if (/未验证|实测失败/.test(line)) {
      // 已登记的后续核验去向（如「→ 转 T-119 后续核验」「→ 并入 T-117」，且目标卡存在）：不阻断，只提示
      const to = line.match(/(?:转|并入)\s*([TM]-\d+)/);
      if (to && cards[to[1]]) { deferred++; targets.add(to[1]); continue; }
      pending++;
    } else {
      // 沿用（R9.5）：须写来源任务号与提交号，来源卡须存在
      if (/沿用/.test(line)) {
        // 全角半角括号都认；须写 T-XXX @ 提交号；来源卡存在且不是本卡；提交号在仓库里真实存在
        const src = line.match(/沿用\s*[（(]\s*([TM]-\d+)\s*@\s*([0-9a-f]{7,40})\b/i);
        if (!src || !cards[src[1]] || src[1] === id || !commitExists(src[2])) { badReuse++; continue; }
      }
      const ev = line.match(/证据[^｜|：:]*[：:](.*)$/);
      if (ev && ev[1].replace(/[`*\s。.、-]/g, "") === "") empty++;
    }
  }
  if (deferred) warns.push({ file: f, msg: `${f}: ${deferred} 条验收为 未验证，已登记转向 ${[...targets].join("/")}（不阻断，核验后须更新证据）` });
  if (pending) errors.push({ file: f, msg: `${f}: done 但有 ${pending} 条验收仍为 未验证/实测失败（转 T-xxx 须目标卡存在，或写 已豁免（老板 日期 …））` });
  if (empty) errors.push({ file: f, msg: `${f}: done 但有 ${empty} 条验收证据为空` });
  if (badReuse) errors.push({ file: f, msg: `${f}: done 但有 ${badReuse} 条「沿用」没写清来源，须写 沿用（T-XXX @ <提交号>，<原因>）：来源卡存在且不是本卡，提交号在仓库里真实存在（R9.5）` });
}

// 看板合并行（如 `T-016..T-023`）展开成 id 列表，用于登记核对
const expandIds = (text) => {
  const m = text.match(/^([TM])-(\d+)\s*\.\.\s*[TM]-(\d+)$/);
  if (!m) return [text];
  const [, prefix, from, to] = m;
  const out = [];
  for (let i = Number(from); i <= Number(to); i++) out.push(`${prefix}-${String(i).padStart(from.length, "0")}`);
  return out;
};

let board = !cardsOnly && exists("board.md") ? read("board.md") : "";
const seen = new Set();
const fixed = board.replace(/^(\|\s*((?:[TM]-\d+\s*\.\.\s*)?[TM]-\d+)\s*\|.*\|\s*)([^|]*?)(\s*\|\s*)$/gm, (line, head, idText, cell, tail) => {
  const ids = expandIds(idText);
  ids.forEach((id) => seen.add(id));
  const present = ids.filter((id) => cards[id]).map((id) => [id, cards[id]]);
  if (!present.length) return line; // 编排示例、暂缓卡等无卡行不计
  const bm = cell.replace(/`/g, "").match(/^([a-z]+)(.*)$/);
  const bstatus = bm && STATES.includes(bm[1]) ? bm[1] : null;
  const bad = present.filter(([, card]) => card.status !== bstatus);
  if (!bad.length) return line;
  // 合并行（如 T-016..T-023）一格代表多张卡，状态可能本来就不同：只提示，不算错、也不自动改写
  if (ids.length > 1) {
    bad.forEach(([id, card]) => warns.push({ file: card.file, msg: `看板合并行 ${idText} =「${cell}」，其中 ${card.file} = ${card.status}（请 GM 人工确认，不参与自动改写）` }));
    return line;
  }
  for (const [id, card] of bad) {
    boardErrors.push({ id, msg: `看板 ${id} =「${cell}」，卡片 ${card.file} = ${card.status}` });
    // 看板 done → 卡片非 done 属于信息降级，--fix 一律不写回
    if (bstatus === "done" && card.status !== "done") downgrades.push(`${id}（看板 done → 卡片 ${card.status}）`);
  }
  return `${head}${present[0][1].status}${tail}`;
});
if (board) for (const id of Object.keys(cards)) if (!seen.has(id)) warns.push({ file: cards[id].file, msg: `${cards[id].file}: 未登记到看板` });

// 增量模式：本次改动到的卡片 + 本次改动到的看板行 + 被改动卡片对应的看板行，才参与判定
// （最后一项让「只改卡不改看板」也能被发现：卡改 done 而看板仍 doing 必须拦，仍只查这几行，不锁历史卡）
const changedCards = new Set(changed.filter((p) => /^tasks\/[TM]-\d+[^/]*\.md$/.test(p)).map((p) => p.slice(6)));
const changedCardIds = new Set([...changedCards].map((f) => (f.match(/^([TM]-\d+)/) || [])[1]).filter(Boolean));
const changedBoardIds = new Set();
if (incremental && changed.includes("tasks/board.md")) {
  const diff = staged
    ? git(["diff", "--cached", "-U0", "--", "tasks/board.md"])
    : git(["diff", "-U0", "HEAD", "--", "tasks/board.md"]);
  for (const line of diff.split("\n")) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const m = line.match(/^\+\|\s*([TM]-\d+)/);
    if (m) expandIds(line.replace(/^\+\|\s*/, "").split("|")[0].trim()).forEach((id) => changedBoardIds.add(id));
  }
}
let note = "";
if (fix) {
  if (downgrades.length) {
    downgrades.forEach((d) => errors.push({ file: "tasks/board.md", msg: `[拒绝降级] ${d}：--fix 不会把看板 done 降级，请先把卡片回填为 done（降级须 GM 明确决定后手改）` }));
    note = "（拒绝改写看板：存在 done 降级）";
  } else if (boardErrors.length) {
    if (errors.length) note = "（卡片有错，未改写看板）";
    else { fs.writeFileSync(path.join(root, "tasks", "board.md"), fixed, "utf8"); note = `（已按卡片改写看板 ${boardErrors.length} 处）`; boardErrors.length = 0; }
  }
}
const reportedErrors = incremental ? errors.filter((e) => changedCards.has(e.file)) : errors;
const reportedBoard = incremental ? boardErrors.filter((e) => changedBoardIds.has(e.id) || changedCardIds.has(e.id)) : boardErrors;
const reportedWarns = incremental ? warns.filter((w) => changedCards.has(w.file)) : warns;
const all = reportedErrors.concat(reportedBoard);
reportedWarns.forEach((w) => console.log(`[WARN] ${w.msg}`));
all.forEach((e) => console.error(`[FAIL] ${e.msg}`));
const scope = incremental ? `（增量：${changedCards.size} 张改动卡，${changedBoardIds.size} 行改动看板）` : "";
console.log(`${Object.keys(cards).length} 张卡，${all.length} 个错误，${reportedWarns.length} 个提示${scope}${note}`);
process.exit(all.length ? 1 : 0);