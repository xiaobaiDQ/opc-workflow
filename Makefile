# 统一命令入口：换技术栈只改此文件与 scripts/run.ps1 的实现，命令名保持不变。
# 注意：Makefile 与 scripts/run.ps1 是同一套命令的两份实现（Unix / Windows），
#       修改任何命令时必须【同时】修改两个文件。分层定义见 AGENTS.md 第 5 节。
# Windows PowerShell 若无 make，请直接运行: ./scripts/run.ps1 <target>

.PHONY: diagnose structure-check hooks-install tasks-check boss-check boss-export rules-check worktree-init worktree-check memory-check setup dev quick test lint retest contract-check prd-check check db-migrate

# 新 Worktree 初始化：先准备 .env；脚手架完成前（无 .scaffold-ready 标记）只提示、不安装依赖。
# 启用 .githooks 提交门禁（GM 在主仓执行一次，core.hooksPath 写在仓库配置里，所有 Worktree 共用；主分支合并默认 --no-ff，防快进合并绕过合并门禁）（禁直提主分支/禁 .env/提交信息格式/看板仅 GM/任务卡一致性）。
hooks-install:
	git config core.hooksPath .githooks
	git config branch.$$(git config opc.mainBranch || echo main).mergeoptions --no-ff

# 任务卡与看板一致性：done 不得留未验证；看板状态须与卡片一致（GM 用 ARGS=--fix 以卡片为准同步看板，但不降级看板上的 done）。
tasks-check:
	node scripts/check-tasks.mjs . $(ARGS)

# 规则自检：核心 AGENTS.md 不超过 12 KB、R 编号引用不断链（改规则文件后跑）。
rules-check:
	node scripts/check-rules.mjs .

# 老板看板记录写法检查（R9.4）：GM 追加 boss/log.js 后跑。
boss-check:
	node scripts/check-boss.mjs .

# 老板看板导出单个离线 HTML（截图内嵌），可发手机；写到 boss/export/（不入库）。
boss-export:
	node scripts/check-boss.mjs . && node scripts/export-boss.mjs .

# 结构棘轮：坏指标只减不增（AGENTS.md 第 10 节）。ARGS=--report 出体检清单，--update 下调基线，--init 首次建基线。
structure-check:
	node scripts/check-structure.mjs . $(ARGS)

worktree-init:
	@if [ ! -f .env ] && [ -f .env.example ]; then cp .env.example .env && echo "Created .env from .env.example"; fi
	@if [ -f .scaffold-ready ]; then $(MAKE) setup; else echo "[skip] 脚手架尚未完成(无 .scaffold-ready)，跳过依赖安装。T-001 完成时由 architect 创建该标记。"; fi

worktree-check:
	node scripts/check-worktree.mjs $(NAME)

memory-check:
	node scripts/check-bot-memory.mjs

setup:
	@echo "TODO(architect in T-001): 配置依赖安装命令，例如 pnpm install"
	@exit 1

dev:
	@echo "TODO(architect in T-001): 配置本地开发启动命令，例如 docker compose up"
	@exit 1

# 快测（秒级）：类型检查 + lint + 与改动相关的单测。编码途中每次改完跑这个。
quick:
	@echo "TODO(architect in T-001): 配置快测命令（未配置前禁止假通过）"
	@exit 1

test:
	@echo "TODO(architect in T-001): 配置全量测试命令（未配置前禁止假通过）"
	@exit 1

lint:
	@echo "TODO(architect in T-001): 配置格式化、lint 与类型检查（未配置前禁止假通过）"
	@exit 1

# 重测：E2E / 集成 / 冒烟。红灯任务与阶段收尾时跑。
retest:
	@echo "TODO(architect in T-001): 配置 E2E/集成/冒烟命令（未配置前禁止假通过）"
	@exit 1

contract-check:
	npx --yes @redocly/cli@1.34.5 lint contracts/openapi.yaml

prd-check:
	node scripts/validate-prd.mjs docs/PRD.md

# 诊断包：最近日志 + 版本/提交号 + 环境信息（脱敏）打成压缩包，真机验收失败时附上（docs/STACK.md 第 4 节）。
diagnose:
	@echo "TODO(architect in T-001): 配置诊断包命令（未配置前禁止假通过）"
	@exit 1

db-migrate:
	@echo "TODO(architect/backend): 配置数据库迁移命令"
	@exit 1

# 合并门禁：标 review 前、合并前必须通过。
check: lint test contract-check structure-check
	@echo "check passed"
