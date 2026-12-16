# 项目同步清单（母版 → 业务项目）

`opc-workflow` 是通用母版；业务项目从它创建，再按自己的技术栈适配。每个项目根目录保留 `OPC-VERSION`，写明**当前对齐的母版版本**（如 `v1.1`），落后多少一眼可见。

## 1. 文件分三类
| 类别 | 文件 | 同步方式 |
|---|---|---|
| **照搬** | `AGENTS.md`（第 5 节 yaml 除外）、`roles/*.md`、`tasks/000-template.md`、`.githooks/*`、`scripts/*.mjs`、`docs/ORCA-BOTS.md`、`docs/OPC-REVIEW.md`、`docs/OPC-DELIVERY.md`、`docs/OPC-BOSS.md`、`docs/OPC-GM.md`、`docs/rules/`、`CLAUDE.md`、`boss/index.html`、`boss/opc.js` | 用母版版本覆盖；项目自己加的条款统一放在文件末尾「项目补充」小节，覆盖后把这一节原样补回 |
| **适配** | `AGENTS.md` 第 5 节 yaml（`high-risk`/`do-not-edit`）、`Makefile` 与 `scripts/run.ps1`（命令名照搬，实现按技术栈）、`governance/structure.json`（目录、阈值、越界规则）、`governance/main-allow.txt`（GM 主分支白名单文件名）、`.gitattributes`（保留母版的 `*.cmd`/`*.bat` CRLF 规则，项目自有规则不动）、`docs/STACK.md`（保留节结构，内容按项目）、`docs/MODELS.md`（保留表结构，填项目实际模型与备用执行器）、`contracts/`、`.env.example` | 对照母版 diff 逐条合入，不整份覆盖 |
| **不同步** | `tasks/board.md`、`tasks/T-*.md`、`boss/log.js`（首次接入从母版拷贝模板）、`docs/PRD.md`、`docs/DESIGN.md`、`docs/HANDOVER.md`、`docs/audit/`、`governance/baseline.json`（项目自己用 `structure-check --init` 生成，提交须老板同意） | 项目自有 |

## 2. 同步步骤（GM 派一张绿灯或黄灯卡执行）
**定级**：本次同步只涉及文字（`AGENTS.md`、`roles/`、`docs/`、模板）时按绿灯，GM 核对 diff 与「项目补充」无丢失后直接合并；改到 `.githooks/*`、`scripts/*.mjs`、`governance/` 时按黄灯，门禁脚本走「场景矩阵全过 + QA 单审」（`AGENTS.md` 第 3 节）。
1. 读 `CHANGELOG.md` 中项目当前版本到目标版本之间的条目，列出受影响文件；涉及人设的条目交老板（或经老板授权代改）。
2. 新开分支，照搬类直接覆盖并补回「项目补充」，适配类逐条合入。
3. 跑 `hooks-install`、`rules-check`、`tasks-check`、`structure-check`（首次接入先 `--init` 建基线）、`quick`；有存量错误先列清单，不为过检查而改数据。
4. 把 `OPC-VERSION` 改成目标版本，提交信息写 `规则: 同步母版 vX.Y`，按正常流程合入。

## 3. 母版发版（老板维护母版时）
**发版节奏**：除安全、数据红线或门禁被绕过这类缺陷可随时修复发版外，母版最多每两周发一版。平时各项目的使用反馈记进母版 `docs/FEEDBACK.md`（日期、项目、问题、证据），到期集中评估后一起改，避免每次小改都让所有项目重新同步。

改动合入母版主分支后：更新 `CHANGELOG.md` 与 `OPC-VERSION`，打 `git tag vX.Y`，并按 `docs/ORCA-BOTS.md` 附「母版发布清单」（含受影响的人设条目与需同步的项目）。
