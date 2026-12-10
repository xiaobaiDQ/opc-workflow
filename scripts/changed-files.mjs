#!/usr/bin/env node
/**
 * 列出本分支相对主分支的改动文件（零依赖），供 quick 按改动定向跑测试（AGENTS.md 第 5 节）。
 * 用法：node scripts/changed-files.mjs [--base <ref>] [--filter <正则>]
 *  - 范围：merge-base(<base>, HEAD)..HEAD 的提交 + 暂存区 + 工作区未暂存 + 未跟踪文件（已删除的不列）。
 *  - <base> 默认 git config opc.mainBranch，否则 main。
 *  - 每行一个路径；没有改动时输出为空、退出码 0。定向只用于编码途中，合并前仍须跑全量 check。
 */
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const git = (a) => { try { return execFileSync("git", ["-c", "core.quotepath=off", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const base = opt("--base") || git(["config", "opc.mainBranch"]) || "main";
const filter = opt("--filter") ? new RegExp(opt("--filter")) : null;
const mb = git(["merge-base", base, "HEAD"]);
const lists = [
  mb ? git(["diff", "--name-only", "--diff-filter=ACMR", `${mb}..HEAD`]) : "",
  git(["diff", "--name-only", "--diff-filter=ACMR", "--cached"]),
  git(["diff", "--name-only", "--diff-filter=ACMR"]),
  git(["ls-files", "--others", "--exclude-standard"]),
];
const files = [...new Set(lists.join("\n").split("\n").filter(Boolean))]
  .filter((f) => fs.existsSync(f) && (!filter || filter.test(f))).sort();
if (files.length) console.log(files.join("\n"));
