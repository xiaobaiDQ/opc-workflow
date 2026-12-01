# M-001 盘点并迁入父级旧 Worktree 到 `.worktrees/`

- **负责角色**：`gm`（或架构师协助；母版自身维护任务，新项目复制模板时可忽略；本卡仅迁移目录位置，不改业务代码）
- **风险等级**：`黄`（保存或丢弃未提交改动须老板单独确认，见 `AGENTS.md` 第 3 节）
- **模型档位**：`L1`　**执行器与模型**：GM（按 `docs/MODELS.md` 实际配置）
- **类型**：`feature`（一次性规范迁移）
- **前置依赖**（须已合入 `main`）：`无`
- **建议分支名**：`无`（在主仓库根目录执行 Worktree 迁移操作，不改分支代码）
- **当前状态**：`todo`

---

## 1. 执行指令（确认后执行，本卡创建阶段不执行迁移）
> 请按 `AGENTS.md` 第 3、4 节纪律，盘点并安全迁移位于仓库上一级目录的旧 Worktree 到 `<仓库>/.worktrees/<任务名>`。**发现任何未提交改动、缺失文件或未跟踪文件时，严禁擅自丢弃、覆盖或强行移动，必须先列清单请老板单独确认处置方式（commit / stash / 完整备份）后再执行。**

## 2. 迁移范围与步骤（2026-12-01 已核对 `git worktree list`）
- **待迁入的父级旧 Worktree（2 个）**：
  1. `opc-workflow-evolver-handbook`（分支 `docs/evolver-review-handbook`）
  2. `opc-workflow-exploded-view-trial`（分支 `feat/trial-exploded-view-web`，已有未提交改动与缺失文件，迁移前须单独盘点）
- **附带盘点项（已在 `.worktrees/`，不需移动但须一并确认处置）**：
  - `.worktrees/T-058-frontend-stoploss`（分支 `evolver/T-058-frontend-stoploss`，含未提交改动）
  - *(注：原 `opc-workflow-priority-route` 已不在 `git worktree list` 登记且磁盘目录已移除)*
- **执行步骤**：
  1. 逐个只读盘点上述 3 棵树的 `git status`（含未跟踪/缺失文件）和未合并提交（对照 `main` 差异）；
  2. 将改动清单与处置建议呈交老板，由老板单独决定 `commit`、`stash`、备份或清理；
  3. 对确认保留的父级 Worktree 使用 `git worktree move <旧路径> .worktrees/<名>` 逐个迁入 `.worktrees/`；
  4. 在主仓库根目录对迁入后的 Worktree 逐个运行 `./scripts/run.ps1 worktree-check <名>`（或 `make worktree-check NAME=<名>`）核验。

## 4. 验收标准与实测证据（按 `已通过` / `实测失败` / `未验证` 记录；严禁拿间接指标充数）
- [ ] 迁入 `.worktrees/` 的 Worktree 逐个跑 `worktree-check <名>` 全部 `[PASS]`｜**证据（版本/入口或环境/实际结果）**：`未验证`
- [ ] `git worktree list` 输出中不再存在位于仓库上一级目录的 Worktree｜**证据（版本/入口或环境/实际结果）**：`未验证`
- [ ] 迁移前后各树 `git status` 与老板确认的处置方案完全一致（无丢失改动或误删文件）｜**证据（版本/入口或环境/实际结果）**：`未验证`

---

## 5. 执行进展、批次检查点与接力交接（由执行 Agent 追加）
- `2026-11-26`: 任务卡已起草，尚未执行迁移，待老板确认后推进。
- `2026-12-01`: 编号从 `T-001` 改为 `M-001` 以避免与新项目脚手架示例 `T-001` 冲突；按实查 `git worktree list` 更新范围（`priority-route` 已移除，新增 `.worktrees/T-058-frontend-stoploss` 附带盘点说明）。

## 6. QA 审查结论（由独立 QA 审查；GM 代录入须注明实际审查人与被审提交）
- 结论：`待审查` ｜**审查人**：`...` ｜**被审提交**：`<commit>`
