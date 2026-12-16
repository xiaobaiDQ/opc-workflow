---
name: codegraph
description: 用 CodeGraph（本地代码知识图谱 CLI）查询跨模块调用链、符号定义与改动影响面，减少无目的全仓扫描；以真实源码、类型检查与测试为准的辅助工具。适用于 architect、backend、frontend、qa 在改动核心接口/公共组件前做影响面分析，或追踪跨层（前端 ⇄ 深度改造的 vendored 源码 ⇄ 后端）调用链时使用。
license: MIT
metadata:
  upstream: colbymchenry/codegraph
  version: "1.6.6"
  verified: "2026-11-30 (Windows, Node v24.21.0；来源项目 thesis-doc-web 的 worktree feat-codegraph-pilot)"
---

# CodeGraph 代码知识图谱

本地优先的代码索引 CLI（Rust 内核 + 自带 Node 运行时 + 本地 SQLite/FTS5，**不依赖任何图数据库、向量数据库或常驻服务**）。
它只解决一件事：**在改代码之前，用几十毫秒查到「这个符号在哪定义、谁在调用、改动会波及谁」**。

> 铁律：索引只是理解辅助，**绝不替代真实源码、类型检查、契约校验和测试**。
> 索引没建、过期、或查询无结果时，**回到 `rg` 源码搜索**，不得把空结果当成「无调用方」。

---

## 1. 适用与不适用

| 适合用 | 不必用 |
|---|---|
| 改动公共组件/核心接口前查调用方与影响面 | 绿灯局部小改、单文件改动（直接 `rg` 更快） |
| 跨层调用链（如 `<前端>/features` → `<前端>/vendor/<改造库>` → `backend`） | 只查一段文案、样式、配置值 |
| 同一符号在多个文件重名，需要按文件收窄 | 需要语义/自然语言全文搜索（那不是它的强项） |
| QA 判断某个改动波及哪些测试文件 | 需要跨分支比对（直接在目标分支的 Worktree 里建图，别混用） |

## 2. 安装与版本（实测核准）

```bash
# 全局安装（推荐；node 只当启动器，真正的运行时是包内自带的 Node 24）
npm i -g @colbymchenry/codegraph@1.6.6

codegraph --version   # -> 1.6.6
```

实测记录（2026-11-30）：

- 包名 `@colbymchenry/codegraph`，版本 **1.6.6**，许可证 **MIT**（SPDX: `MIT`），仓库 `github.com/colbymchenry/codegraph`，npm 带 provenance 签名与 SLSA 认证构建。
- 主包只装平台二进制包（`@colbymchenry/codegraph-win32-x64`），运行时**自带 Node 24 + Rust 内核 `.node`**，不编译、不需要匹配本机 Node 版本。
- 实测环境：Windows 10/11 + Node v24.21.0 + npm 11.19.0，`npm install` 约 19s。
- **镜像坑**：npmmirror 等镜像可能漏掉平台二进制包，npm 会静默跳过 → 此时启动器会从 GitHub Releases 自动补下到 `~/.codegraph/`。若无外网，先设 `CODEGRAPH_NO_DOWNLOAD=1` 看清报错，再换 `registry.npmjs.org` 重装。
- 不需要 `codegraph install`（那是往 Claude Code / Codex / opencode 里写 MCP 配置）。母版**默认只走 CLI**；确需 MCP 时再单独评审，不默认开常驻服务。

## 3. 索引落在哪（C 盘 / Worktree 边界）

- 索引目录：**当前 Worktree 根目录下的 `.codegraph/`**，主文件 `.codegraph/codegraph.db`（SQLite + WAL）。
- **绝不存在 `C:\Users\<user>\.codegraph\` 的大索引**——实测该目录只有匿名遥测（`telemetry.json` + `telemetry-queue.jsonl`，合计 < 1 KB）。索引数据库 100% 落在项目所在盘。
- 需要改目录名/位置时用环境变量 `CODEGRAPH_DIR`（如 `CODEGRAPH_DIR=.codegraph-d`）；平台二进制缓存位置用 `CODEGRAPH_INSTALL_DIR`。
- **多 Worktree 天然隔离**：`.codegraph/` 是普通目录，每个 Worktree 各建各的。实测主仓与另外两个 Worktree 的 `status` 均为 `initialized:false`，互不串用。
- CLI 命令结束后**不留后台常驻进程**（实测无残留进程）；不要给同一个项目起两个并发的 MCP 写进程。

## 4. 建图 / 增量同步 / 查询（实测核准的命令清单）

在工作树根目录执行：

```bash
# 首次建图（等价 init；-v 打印 worker 与内存，-y 免交互）
codegraph init -y -v .
codegraph index -v .           # 全量重建（配置变了才用）

# 增量同步（改完代码、切分支、合并后）
codegraph sync                 # 只解析变更文件，实测 1 个文件约 3s
codegraph status               # 索引状态：文件/节点/边数、待同步变更、是否过期
codegraph status --json        # 给脚本/汇报用

# 查询（最常用四条）
codegraph query <symbol> -j            # 符号定义（多个同名定义会一起列出）
codegraph callers <symbol> --limit 20  # 谁调用它（跨模块，已验证跨 front ⇄ vendor）
codegraph node <symbol>                # 定义源码 + 上下游调用trail（省一次 Read）
codegraph impact <symbol> -d 2         # 改动波及面（默认 2 层）
codegraph affected <file...>          # 改了这些文件要跑哪些测试
codegraph explore "<描述>"             # 一次给相关符号源码 + 调用路径
```

重名符号必须核对具体归属文件，否则结论误导（`callers` 本身不支持 `--file` 过滤，应先看其列出的多处定义路径，再用 `node -f` 或 `query -j` 核对目标文件）：

```bash
codegraph query locateParagraphIndex -j
codegraph node <符号> -f <目标文件路径>
```

**查询耗时实测**：`query -j` 168–187 ms；`callers` 约 207 ms（含进程启动）。

## 5. 索引范围约定

工具默认跳过 `node_modules`、`dist`、`build`、`.venv`、`target`、`vendor`、`.next` 等依赖/构建目录，并尊重 `.gitignore`；> 4 MB 单文件跳过。
因此通常**只需维护两条规则**（第 2 条仅在仓库有深度改造的 vendored 源码时需要）：

1. `.gitignore` 里忽略索引本体（绝不入 Git）：

```gitignore
.codegraph/
.codegraph-wsl/
.codegraph-*/
```

2. **把深度改造的 vendored 源码拉回索引**（`.gitignore` 反向规则，实测唯一有效手段；来源项目示例为 `front/src/vendor/genoffice/`）：

```gitignore
!<前端目录>/vendor/
```

> 实测结论（务必照抄，别自创）：
> - 写到子目录（如 `!front/src/vendor/genoffice/`）**无效**（内置跳过匹配的是被跳过的目录本身，不是其子目录）；
> - `codegraph.json` 的 `"include": [...]` **无效**（该字段只用于「被 `.gitignore` 忽略的一手源码」，官方明确内置跳过目录不会被 `include` 复活）；
> - `"exclude"` 字段则有效，用于**踢掉**已提交进 Git 的 vendor/静态资源目录。
> - 想验证是否生效：`codegraph status --json` 的 `fileCount` 应包含被拉回目录的源码文件数（来源项目为 genoffice 的 350 个 `.ts/.tsx`）。

## 6. 使用纪律（十条）

1. **本地优先、轻量**：以 CLI 为基础，按需再上轻量 MCP；**不引入独立图数据库/向量库**，不为工具完整性加基础设施。
2. **按 Worktree 共享索引**：同一任务 Worktree 内开发与 QA 复用同一份索引并增量校验，不按人重复建库。
3. **严禁跨分支混用**：不得拿主分支或其他分支的索引结果替代当前任务分支；换分支后先 `codegraph sync` 或重建。
4. **开工先核现场**：确认 `git branch --show-current`、当前目录、`codegraph status`（是否 `initialized`、`pendingChanges` 是否为 0）三者一致再查。
5. **绿灯小修直接搜源码**：单文件、局部改动不强制建图，`rg` 更快。
6. **查图减盲扫，动关键处必回源码**：改重要接口、DB 字段、公共组件前，索引给方向，结论必须用真实源码 + 类型检查 + 测试确认。
7. **空结果不是「无调用方」**：索引未初始化/过期/语言不支持时，一律回源码核对；同名多定义用 `--file` 收窄后再下结论。
8. **改完即同步**：代码修改、分支切换、merge 后跑 `codegraph sync`，否则后续查的是旧图。
9. **严控索引范围**：依赖/构建/缓存/敏感配置（`.env*`）、`.worktrees/` 必须排除；项目自研或深度改造的 vendored 核心源码**必须保留**（按项目在 `docs/SKILLS.md` 写明）。
10. **索引不入库、不上 C 盘**：`.codegraph/` 只在本机本 Worktree；临时日志写项目约定的非系统盘临时目录。

## 7. 参考实测数据（来源项目 thesis-doc-web，2026-11-30，Worktree `feat-codegraph-pilot`）

> 以下数字只代表来源项目的体量，新项目启用后须按 `docs/SKILLS.md` 第 3 节重测并记录自己的数据。

环境：Windows，Node v24.21.0，`codegraph` 1.6.6，工具自身报告 `builtWithVersion: 1.6.6`。

| 指标 | 排除 `front/src/vendor/genoffice` | **包含 genoffice（采用）** |
|---|---|---|
| 索引文件数 | 668 | **1,018** |
| 符号节点数 | 19,148 | **31,742** |
| 关系边数 | 48,984 | **85,437** |
| 全量建图耗时（挂钟） | 7.32 s | **11.49 s** |
| 峰值内存（进程树提交） | 1,254 MB | **1,668 MB**（主进程峰值工作集 1,615 MB） |
| 索引库大小 | 69,124,096 B（65.9 MiB） | **108,023,808 B（103.0 MiB）** |

包含 genoffice 的代价：+350 文件 / +12,594 节点 / +36,453 边 / +4.2 s / +414 MB / +38.9 MiB；
换来的是 Word 引擎（`front/src/vendor/genoffice`）的调用链不断裂——实测 `applySectionSettings` 能直接跨出 vendor 命中 `front/src/features/outputs/genoffice-word/pack-review-docx.ts`、`review-editor.ts`。**结论：保留 genoffice。**

增量同步实测：改 1 个文件 → `codegraph sync` 报 `Modified: 1 · 58 nodes in 2.7s`（挂钟 3.14 s，峰值提交 330 MB），回滚后再同步 2.9 s，`pendingChanges` 归零。

## 8. 已知限制与回退

- **同名符号**：`callers`/`node` 会出现多定义（实测 `locateParagraphIndex` 有 2 处），必须 `--file` 收窄。
- **`.md` / `.css` / `.ttf` 等不建符号**：文档、样式、字体在索引里没有符号，属正常，别当成「图坏了」。
- **索引过期**：`codegraph status` 看 `pendingChanges`、`index.reindexRecommended`；升级工具版本后需 `codegraph index -v` 重建。
- **锁冲突**：报锁错误时先确认没有第二个写进程，必要时 `codegraph unlock`。
- **网络/代理**：装包失败优先核对 registry 与代理，别盲目重试。
- **遥测**：默认开启匿名遥测（写入 `~/.codegraph/telemetry.json`）；如需关闭：`codegraph telemetry off`。
- **卸载本项目索引**：`codegraph uninit .`（删除 `.codegraph/`，不动源码）。