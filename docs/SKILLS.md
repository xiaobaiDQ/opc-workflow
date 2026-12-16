# 项目级 Skill 管理总表（SKILLS.md）

> 维护者：GM。本文件记录本项目实际安装和验证过的 Skill，解耦**角色（谁负责）**、**Skill（需要什么能力）**与**执行器（Claude Code / Codex / Antigravity / OpenCode 等）**。
> 存放原则：所有 Skill 统一扁平存放在项目根目录 `skills/<技能名>/SKILL.md`（一项 Skill 全项目只存一份，不按角色建子目录；适用角色在本表标记）。规则冲突时一律以 `AGENTS.md` 为准。

## 1. 当前项目已登记的 Skill

| Skill 名 | 路径 | 适用角色 | 用途、触发场景与方向性必填项/确认点 | 来源与固定版本 / 重装方式 | 运行依赖 | 各执行器实测状态 | 状态 |
|---|---|---|---|---|---|---|---|
| grill-me | `skills/grill-me/SKILL.md` | PM / GM | 新项目、新功能、关键选型或存在会改变目标/交付物/架构/验收标准的未定项时，**主动**按原版逐层追问直到达成共识（明确绿灯小修/单点查询/已有确认答案不触发） | `mattpocock/skills` 固定 `bbadaa6`（MIT，原版无删改） | 配套 `skills/grilling/SKILL.md` | 待实测（原版替换） | 试用中 |
| grilling | `skills/grilling/SKILL.md` | PM / GM | `grill-me` 调用的核心提问协议（先查事实、按依赖动态追问、仅暂缓依赖待查事实的问题、共识前不派实现） | `mattpocock/skills` 固定 `bbadaa6`（MIT，原版无删改） | 无外部依赖 | 待实测（原版替换） | 试用中 |
| exploded-view-web | `skills/exploded-view-web/SKILL.md` | 3D建模工程师 / 前端工程师 | 将已分件静态 GLB 转为交互式 Web 3D 爆炸视图（0–100% 爆炸、中文模块点选高亮、视角复位、静态 PNG 降级）；默认使用通用 12 零件 starter，需确认模块映射、材质保留、爆炸位移坐标空间与实物公差边界 | `https://github.com/xianlinyi/exploded-view-web` @ `5a180f76c99f15b80cc8ccb443b90f9346cd4c36`（MIT / CC BY 分层归属见 `references/NOTICE.md`） | Python 3 + Node.js / npm（前端构建） | `cat_seet` v2 独立复核 17/17 + Chromium 桌面/手机 + PNG 降级全绿（`validate_bundle.py` 与 `test_tools.py` 5/5 通过） | 启用 |
| impeccable | `skills/impeccable/SKILL.md` | frontend / qa / designer | 界面设计、精修与视觉审查（audit / polish / critique / normalize 等专项指令）；前端新界面与精修前读 `reference/craft-floor.md` | `pbakaus/impeccable` v4.12.0 固定 `89dd7ea`（Apache-2.0，`LICENSE` 已随附） | 可选 launcher `scripts/impeccable(.cmd)`：首次运行从 GitHub Releases 下载引擎二进制并按 `scripts/engine-checksums.txt` 做 SHA256 校验；无 launcher 时按纯文档降级运行 | thesis-doc-web：Codex + 本机 Chrome 双视口实测（降级纯文档路径，Item #89） | 启用 |
| make-interfaces-feel-better | `skills/make-interfaces-feel-better/SKILL.md` | frontend / qa | 同心圆角、层级阴影、图标描边、排版细节（tabular-nums）、按钮与微交互精修（含 animations / icons / performance / surfaces / typography 五份专项规范） | `jakubkrehel/make-interfaces-feel-better` 固定 `6d9f2f1`（MIT，`LICENSE` 已随附） | 无外部依赖（纯规则文档） | thesis-doc-web：Codex + 本机 Chrome 双视口实测（Item #89） | 启用 |
| web-design-guidelines | `skills/web-design-guidelines/SKILL.md` | frontend / qa | 按 Vercel Web Interface Guidelines 审查无障碍、排版、间距与交互规范，输出 `file:line` 级缺陷清单 | `vercel-labs/agent-skills` v1.0.0 固定 `5a37a63`（MIT，上游无 LICENSE 文件，说明见 `NOTICE.md`） | 审查时建议拉取最新线上规范（离线用本地规则） | thesis-doc-web：Codex + 本机 Chrome 双视口实测（Item #89） | 启用 |
| oil-ui | `skills/oil-ui/SKILL.md` | frontend / designer / GM | 界面方向探索（多方向同屏对比页）、设计精修与真实截图评审（`scripts/shoot.mjs` 截图并做可读性检查）；老板要“先出几版看看”时用。**生图（`oiloil-image.mjs`）消耗 oiloil 付费积分，须老板逐次授权**；启动时的更新检查会连 `ui.oiloil.org`，不需要时设 `OIL_NO_UPDATE_CHECK=1` | `oil-oil/oil-ui` v0.36.1 固定 `e6df388`（MIT，`LICENSE` 已随附）；重装 `npx skills add oil-oil/oil-ui --skill oil-ui` | Python 3、Node.js、本机 Chrome/Edge（截图） | 母版 M-004：Claude Code 用它做老板看板样稿，对比页、截图与可读性检查实测可用；生图未用 | 试用中 |
| vercel-react-best-practices | `skills/vercel-react-best-practices/SKILL.md` | frontend / qa | React / Next.js 性能编写与审查（70 条分级规则：消除异步瀑布、防无效重渲染、包体积优化）；仅 React 技术栈适用 | `vercel-labs/agent-skills` v1.0.0 固定 `5a37a63`（MIT，上游无 LICENSE 文件，说明见 `NOTICE.md`） | 无外部依赖（纯规则文档） | thesis-doc-web 已装用，任务卡未见调用与实测记录 | 试用中 |
| codegraph | `skills/codegraph/SKILL.md` | architect / backend / frontend / qa | 本地代码知识图谱：查符号定义、跨模块调用方与改动影响面（`query` / `callers` / `node` / `impact` / `affected`）；按第 3 节按需启用，结论仍须回源码与测试核验 | npm `@colbymchenry/codegraph` v1.6.6 固定版本（MIT）；`SKILL.md` 为自写使用说明，已去掉来源项目专有路径，实测数据保留为参考 | Node.js 仅作启动器（包内自带运行时）；索引在当前 Worktree 的 `.codegraph/`（须 `.gitignore`）；默认开匿名遥测，可 `codegraph telemetry off` | thesis-doc-web：Windows + Worktree CLI 实测，QA L1 盲审跨前后端 3 条调用链源码交叉验证全部命中（Item #119） | 启用 |
| exploratory-testing | `skills/exploratory-testing/SKILL.md` | qa | 对抗性探索审查：借用边界、状态转换、异常与 What-if 启发式（`references/`）派生真实用户场景；不照搬 45~90 分钟人工会话流程，不代写测试代码 | `petrkindlmann/qa-skills` v3.6.1 固定 `5087a34`（MIT，`LICENSE` 已随附） | 无外部依赖 | thesis-doc-web 已装用，任务卡未见调用与实测记录 | 试用中 |
| agentic-browser-testing | `skills/agentic-browser-testing/SKILL.md` | qa | 真实用户视角端到端浏览器走查（基于无障碍树快照逐步点击、填表、跳转，核对前后端闭环并输出证据报告） | `petrkindlmann/qa-skills` v3.6.1 固定 `5087a34`（MIT，`LICENSE` 已随附） | 能被 Agent 操作的浏览器（Orca 内置浏览器 / Playwright MCP 等） | thesis-doc-web 已装用，任务卡未见调用与实测记录 | 试用中 |
| improve-codebase-architecture | `skills/improve-codebase-architecture/SKILL.md` | architect | 阶段性架构体检：扫描模块耦合与摩擦点，出 HTML 报告并逐项追问深化方案（按需触发，日常不唤醒；可配合里程碑 `structure-check --report`） | `mattpocock/skills` 固定 `bbadaa6`（MIT，`LICENSE` 已随附） | 配套 `skills/codebase-design/SKILL.md`、`skills/grilling/SKILL.md` | thesis-doc-web 已装用，任务卡未见调用与实测记录 | 试用中 |
| codebase-design | `skills/codebase-design/SKILL.md` | architect | `improve-codebase-architecture` 依赖的架构词汇表与深模块设计原则（module / interface / seam / adapter） | `mattpocock/skills` 固定 `bbadaa6`（MIT，`LICENSE` 已随附） | 无外部依赖 | thesis-doc-web 已装用，任务卡未见调用与实测记录 | 试用中 |

> 状态说明：`试用中`（刚装入，待真实任务验证实效）→ `启用`（已验证产出符合预期） / `弃用`（效果不佳或干扰流程，清理移除）。

## 2. 调研、安装与验收纪律
1. **找 Skill（GM 调研汇报）**：老板要求寻找某类 Skill 时，先查本表；缺项再调研 2~3 个候选，逐个说明：**能产出什么、怎么调用、来源仓库、最近维护状态、开源许可证、运行依赖**（如报 GitHub stars，须标明统计日期，并说明是整仓还是单 Skill）。
2. **装 Skill（黄/红灯审批 + 分支实测）**：
   - 安装外部 Skill 视同引入新依赖（黄灯）；若附带可执行脚本、外部权限或凭证，按实际操作定级并由 L1 审查脚本安全。
   - 经老板确认后，固定版本装入当前项目的任务分支 `skills/<技能名>/`（连同随附脚本、模板与资源）并登记本表。
   - **验收标准不是“安装成功”，而是在新 Worktree 里实际调用一次并产出约定结果**（如生成一个可打开的模板页），通过后按 `AGENTS.md` 合并规则合入主分支。
3. **跨执行器验证与接力**：
   - 严禁假设“所有执行器读到 `SKILL.md` 就一定生效”。哪个执行器实测跑通过，就在上表“各执行器实测状态”记一笔（如 `Claude Code 已验证`、`Antigravity 浏览器截图已验证`）。
   - 若执行器缺外部工具（例如能生成页面但无法截浏览器图），由 GM 把验证步骤接力给具备浏览器能力的执行器完成；**交接时必须在任务卡第 5 节（绿灯免卡任务则在派单会话中）写明当前工作树路径、预览地址、要验证的页面，以及对应提交号（若尚未提交，须明确注明使用当前工作树正在运行的预览）**，防止验收方误看主分支旧页面。
4. **尊重 Skill 自身的交互流程（严禁 GM 粗暴跳过，不写死具体产物形态）**：
   - 登记带交互或确认节点的 Skill 时，在上表简记其**关键输入或确认节点**，不把某一类 Skill 的具体产物写死为通用硬模板。
   - **已有明确结论直接沿用，老板授权自定的部分由执行者发挥**；其余按该 `SKILL.md` 自身定义的流程推进——需要向老板收集会改变交付物的关键信息、或该 Skill 要求先产出中间物给老板选择时，执行者按 Skill 流程将提问或中间产物**统一回传给 GM 转呈老板**（老板回复后再由 GM 同步任务卡并传回执行者继续，保持“老板 ⇄ GM ⇄ 执行者”直线层级，老板无需切去点各子 Bot 窗口），**GM 不得用“直接做到底”强行剪断 Skill 自身要求老板参与的节点**（除非老板明确授权“你定 / 直接做”）。
5. **恢复与跨项目复用**：
   - 已提交的 Skill 丢失时，直接用 `git checkout` 或按上表“来源与固定版本”重装。
   - **不自动同步进母版**：某个 Skill 在第二个项目也证实可复用、且核对过**开源许可证允许再分发**后，再经老板确认升入 `opc-workflow` 母版；项目特有 Skill 仅留在各自仓库。

## 3. 代码知识图谱（CodeGraph）使用规范（按需启用）

> 适用条件：中小项目默认用源码搜索，不提前引入；仅当出现跨模块调用深、重复追链路、容易漏调用方或仓库体量较大（含接手历史大库）时，由 GM 提议按需启用。

### 路线与选型底线
- **轻量化、本地优先**：以成熟开源 CLI 为基础，按需启用轻量 MCP，**不引入独立图数据库或向量数据库服务**，不自行开发代码图谱系统，不因追求工具完整性而增加不必要的基础设施和维护成本。
- **先核实再推广**：引入前必须先核实具体开源仓库、版本、许可证、CLI 命令及当前系统下的 Worktree 支持能力；落地后记录**实际索引耗时、内存占用、查询准确性和 Token 消耗**，依据真实数据决定常驻、调整还是停用。

### 执行要求（架构师、前后端开发与 QA 共用）
1. **索引按 Worktree 本地生成与共享，严禁跨分支混用**：索引属于派生缓存，留在对应 Worktree 本地生成（项目可提交索引配置与排除规则，不把生成的索引入库）；同一任务 Worktree 内开发与 QA 复用并增量校验，不按人重复建、不跨分支混用。
2. **按需派单说明 + 核对现场与版本**：新 Worktree 缺图属正常状态；项目已启用且本次任务需要查调用链/影响面时，GM 在派单时直接说明使用即可（执行者在当前 Worktree 有索引就增量同步、无则本地初始化），局部小改直接用源码搜索。首次派单或跨执行器同步前，先核对实际命中的 CLI 路径、版本、Git 分支及目标 Worktree 状态。
3. **查图减盲扫，动关键处必回源码核验**：优先用 CodeGraph 查代码结构、函数调用链、模块依赖与修改影响范围，减少无目的全仓扫描；但修改重要接口、数据库字段及公共组件前，必须结合真实源码验证影响范围与测试实际断言。
4. **变更后及时同步索引**：代码修改、分支切换或合并后及时增量更新对应 Worktree 的索引。
5. **只作辅助，绝不替代工程验证**：索引仅作理解辅助，**严禁替代真实源码、类型检查、契约校验、功能测试和运行验证**；索引未初始化、过期或查无结果时，回到源码、契约与测试核对，不得把空结果当成“无调用方”。
6. **严控索引范围（防膨胀与泄密）**：默认排除构建产物、缓存、第三方依赖、敏感配置与嵌套工作树目录（如 `node_modules/`、`.venv/`、`dist/`、`.env*`、`.worktrees/`）；若仓库内存在**项目自研或深度改造的 vendored 核心源码**，须按项目配置显式保留或分域索引，避免核心调用链断裂。
