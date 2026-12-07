#!/usr/bin/env node
/**
 * OPC Orca Bot 跨项目记忆串味体检脚本（零外部依赖，需 Node >= 16）。
 * 只读检查本机 ~/.orca/bots/<bot>/MEMORY.md，揪出混入公共记忆的单项目流水账与项目细节，
 * 并输出可直接执行的 `orca bot memory forget` 清理命令（默认绝不自动删除任何记忆）。
 *
 * 用法：
 *   node scripts/check-bot-memory.mjs [--bots-dir <path>] [--json]
 *
 * 退出码：
 *   0 = 体检通过（无疑似串味项，或本机尚未初始化 ~/.orca/bots）
 *   1 = 发现疑似单项目串味项
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
let botsDir = process.env.ORCA_BOTS_DIR || path.join(os.homedir(), ".orca", "bots");
let asJson = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--bots-dir" && args[i + 1]) {
    botsDir = path.resolve(args[++i]);
  } else if (args[i] === "--json") {
    asJson = true;
  } else if (args[i] === "--help" || args[i] === "-h") {
    console.log("Usage: node scripts/check-bot-memory.mjs [--bots-dir <path>] [--json]");
    process.exit(0);
  }
}

if (!fs.existsSync(botsDir)) {
  if (asJson) {
    console.log(JSON.stringify({ ok: true, skipped: true, reason: `Directory not found: ${botsDir}`, findings: [] }, null, 2));
  } else {
    console.log(`[PASS] 未找到 Orca Bot 目录（${botsDir}），跳过记忆串味检查。`);
  }
  process.exit(0);
}

const botDirs = fs
  .readdirSync(botsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

// 1. 动态收集各 Bot memory/*.md 抽屉名作为已知项目标识（零硬编码）
const dynamicProjectSlugs = new Set();
for (const dirName of botDirs) {
  const memDir = path.join(botsDir, dirName, "memory");
  if (!fs.existsSync(memDir)) continue;
  for (const entry of fs.readdirSync(memDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".md")) {
      const slug = entry.name.slice(0, -3).trim();
      if (slug.length >= 3 && !/^(readme|index|notes|general|global)$/i.test(slug)) {
        dynamicProjectSlugs.add(slug);
      }
    }
  }
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const slugRegexes = [...dynamicProjectSlugs].map((slug) => ({
  slug,
  re: new RegExp(`(?<![a-zA-Z0-9_-])${escapeRegex(slug)}(?![a-zA-Z0-9_-])`, "i"),
}));

// 2. 通用单项目串味特征规则
const GENERIC_RULES = [
  { name: "任务卡/单号", re: /\bT-\d{3,}\b|Item\s*#\d+|#\d{3,}\b/i },
  { name: "会话/消息ID", re: /\bmsg_[0-9a-f]{8,}\b/i },
  { name: "提交号/分支/Worktree", re: /@\s*[0-9a-f]{7,}\b|merge\([^)]+\)|本地提交\s*`?[0-9a-f]{7}|合入\s+\S+\s+`?[0-9a-f]{6,}|(?<!orca\s)worktree\s+(?!ps\b|list\b|create\b|rm\b|show\b|current\b|set\b|activate\b)[a-z0-9._/-]+/i },
  { name: "源码/产物文件", re: /\b[\w-]+\.(tsx?|jsx?|py|rs|go|java|cpp|hpp|c|h|vue|svelte|blend|bin|docx|png|jpg)\b/i },
  { name: "本地端口", re: /localhost:\d{2,5}|127\.0\.0\.1:\d{2,5}|\b(?:8080|8081|8082|5173|3000|3001)\s*(?:实机|预览|端口)/i },
  { name: "结单/审查流水账", re: /(?:已结单|已验收|双\s*PASS|盲审.*PASS|实机.*PASS|E2E.*PASS|已发出\s*msg_)/i },
];

// 合法的跨项目通用规范行（如抽屉索引、通用目录偏好）不误报
function isAllowedGlobalLine(line) {
  if (/memory\/[a-zA-Z0-9._-]+\.md/i.test(line)) return true;
  if (/^\s*#/.test(line) || /^\s*$/.test(line)) return true;
  // 跨项目通用路径约定（如“任何项目的独立 Git Worktree 统一建在 .worktrees/”）
  if (/任何项目|跨项目|今后.*一切.*临时/.test(line) && !/\bT-\d{3,}\b|Item\s*#\d+|msg_[0-9a-f]{8,}/i.test(line)) {
    return true;
  }
  return false;
}

function getBotDisplayName(botPath, fallback) {
  const soulPath = path.join(botPath, "SOUL.md");
  if (fs.existsSync(soulPath)) {
    const firstHeading = fs
      .readFileSync(soulPath, "utf8")
      .split(/\r?\n/)
      .find((l) => /^#\s+/.test(l));
    if (firstHeading) return firstHeading.replace(/^#\s+/, "").trim();
  }
  return fallback;
}

function extractFactText(line) {
  return line
    .replace(/^\s*-\s+/, "")
    .replace(/\s*·\s*from:\s*.*$/i, "")
    .trim();
}

const findings = [];
let scannedBots = 0;

for (const dirName of botDirs) {
  const botPath = path.join(botsDir, dirName);
  const memPath = path.join(botPath, "MEMORY.md");
  if (!fs.existsSync(memPath)) continue;
  scannedBots++;

  const displayName = getBotDisplayName(botPath, dirName);
  const lines = fs.readFileSync(memPath, "utf8").split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line.startsWith("- ")) return;
    if (isAllowedGlobalLine(line)) return;

    const reasons = [];
    for (const { slug, re } of slugRegexes) {
      if (re.test(line)) reasons.push(`项目标识(${slug})`);
    }
    for (const rule of GENERIC_RULES) {
      if (rule.re.test(line)) reasons.push(rule.name);
    }

    if (reasons.length > 0) {
      findings.push({
        botDir: dirName,
        botName: displayName,
        file: memPath,
        lineNumber: idx + 1,
        reasons: [...new Set(reasons)],
        fact: extractFactText(line),
        preview: line.length > 110 ? line.slice(0, 110) + "…" : line,
      });
    }
  });
}

if (asJson) {
  console.log(
    JSON.stringify(
      {
        ok: findings.length === 0,
        botsDir,
        scannedBots,
        knownProjectDrawers: [...dynamicProjectSlugs].sort(),
        findingCount: findings.length,
        findings,
      },
      null,
      2
    )
  );
  process.exit(findings.length === 0 ? 0 : 1);
}

if (findings.length === 0) {
  console.log(
    `[PASS] Orca Bot 记忆防串味体检通过：已扫描 ${scannedBots} 个 Bot（${botsDir}），0 条疑似单项目串味记录。`
  );
  process.exit(0);
}

console.error(
  `[FAIL] 发现 ${findings.length} 条疑似单项目串味记录写入了公共 MEMORY.md（已扫描 ${scannedBots} 个 Bot）：\n`
);

const byBot = new Map();
for (const f of findings) {
  const key = `${f.botName} (${f.botDir})`;
  if (!byBot.has(key)) byBot.set(key, []);
  byBot.get(key).push(f);
}

for (const [label, items] of byBot.entries()) {
  console.error(`● ${label} — ${items.length} 条`);
  for (const item of items) {
    console.error(`  L${item.lineNumber} [${item.reasons.join(" / ")}] ${item.preview}`);
  }
  console.error("");
}

console.error("建议处理方式（先将有价值的经验归档到对应 Bot 的 memory/<项目标识>.md，再遗忘公共行）：");
console.error('  orca bot memory forget --bot "<Bot名称>" --fact "<原文>" --json');
process.exit(1);
