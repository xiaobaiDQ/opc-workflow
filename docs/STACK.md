# 技术栈与架构决策（STACK & ADR）

> **选择原则**：主流、文档丰富、对中档高性价比编码模型最友好、类型约束强（用编译器和契约兜住便宜模型的幻觉）。

## 1. 默认推荐技术栈（全栈 TypeScript）
| 层 | 默认选型 | 理由（针对多模型协作优化） |
|---|---|---|
| 语言 | TypeScript（前后端统一，开启 `strict: true`） | 强类型能让 L2 编码模型的字段拼写/类型错误在 `lint` 阶段直接暴露 |
| 前端 | React + Vite（需 SSR/SEO 时换 Next.js） | AI 训练语料最充足，组件生成准确率高 |
| 后端 | Node.js + Fastify 或 Hono / NestJS | 结构清晰、易与 OpenAPI / Schema 校验结合 |
| 数据库 | PostgreSQL（早期极简原型可用 SQLite） | 通用可靠 |
| 数据库迁移与访问 | `db/migrations/*.sql`（可配合 Drizzle / Prisma / dbmate） | 迁移文件统一落盘到 `db/migrations/`，兼顾可追溯性与类型安全 |
| 接口契约 | `contracts/openapi.yaml` + 自动生成前端类型/客户端 | L1 模型定好契约后，前后端 L2 模型各自照契约写代码，零沟通损耗 |
| 本地运行 | Docker Compose（共享基础 DB + Worktree 环境变量隔离端口） | 避免 Orca 多 Worktree 同时启动时端口与容器冲突 |
| 质量门禁 | `make check` / `./scripts/run.ps1 check`（模板内置 `contract-check` 与 `prd-check` 需 Node >= 16） | 确定性关卡（Lint + Typecheck + Test + Contract Check） |

## 2. 可替换方案
- **Python 后端**：FastAPI + Pydantic + Alembic/SQL（导出或校验 `contracts/openapi.yaml`）
- **Go 后端**：Gin / Echo + sqlc + `db/migrations/*.sql`

---

## 3. 架构决策记录（轻量 ADR）
> 无需单独建目录水文档；凡是重要技术选型或破坏性变更，由架构师/GM 在下表追加一条（保持 1~3 句话说清原因与影响）。

| 编号 | 日期 | 状态 | 关联任务 | 决策内容与原因 | 放弃的备选方案 |
|---|---|---|---|---|---|
| ADR-001 | 2026-11-23 | 已采纳 | INIT | 采用“L1 强模型定契约/审核心 + L2 高性价比模型写业务代码 + 2 次失败即停止并交 GM 判断”的分级调度策略，兼顾成本与质量 | 全程使用昂贵旗舰模型（成本高）或全程使用小模型（架构易跑偏） |
| ADR-002 | 2026-11-23 | 已采纳 | INIT | 数据库迁移并入 `backend` 角色统一维护，取消独立 `db` 角色；任务状态改为 `tasks/T-XXX.md` 单任务单文件 | 独立 DB Worktree + 所有人共改 `tasks/board.md`（并行冲突极高） |

---

## 4. 模块边界、单一来源与可观测底座（T-001 由架构师填写，规则见 `AGENTS.md` 第 10 节）
**模块边界与单一来源表**（每个核心概念只在一处声明，其余派生；下层不依赖上层）

| 概念 / 数据 | 唯一归属模块 | 允许依赖 | 派生方式（如由契约生成类型） |
|---|---|---|---|
| _待填_ | | | |

**错误码表**（前后端共用；接口错误统一返回 `contracts/openapi.yaml` 的 `Error{code, message}`，前端按 `code` 映射文案，**不按报错文本匹配**）

| code | 含义 | HTTP 状态 | 前端处理 |
|---|---|---|---|
| `VALIDATION_ERROR` | 参数校验失败 | 400 | 表单就地提示 |
| _待填_ | | | |

**日志约定**：后端结构化日志（JSON 行：时间、级别、模块、`trace_id`、耗时毫秒、错误码）；每个请求生成或透传 `trace_id`（请求头 `X-Trace-Id`，前端出错时显示或记录它），前后端日志可按它串起来；保存、导入导出、渲染等关键步骤打耗时。日志位置：_待填_。

**诊断包**：`diagnose` 命令把最近日志、版本/提交号、环境信息（系统、运行时与依赖版本、关键配置，**密钥与个人数据脱敏**）打成一个压缩包，输出路径：_待填_。

