# Orca 岗位技能库

与 `opc-workflow-main` 并列存放。按任务只读对应的一项；GM 派单时将所需文件的绝对路径写进任务卡。各岗位沿用自己的授权、工作树和交付规则。上游提及的发 GitHub Issue、并发代理、安装工具或发布流程不属于这次接入。

| 岗位与触发条件 | 读取 | 在 Orca 中怎样交付 |
|---|---|---|
| GM 收到跨层需求 | [to-tickets](upstream/to-tickets/SKILL.md) | 按用户可验证的行为拆卡，每卡写前置依赖、负责人、演示入口。卡存在本项目任务板；由 GM 发给具名同事。 |
| GM 需要在多个产品机会间取舍 | [prioritization-frameworks](upstream/prioritization-frameworks/SKILL.md)；[Sprint Prioritizer](upstream/agency-agents/product-sprint-prioritizer.md) | 先明确收益对象、可验证的问题和约束，再选排序方法。缺用户量、工作量或置信度时保留未知，输出首选、暂缓项和会改变排序的证据。本团队由产品经理接单，通过 GM 交给 UI/UX。 |
| 架构师面对有长期影响或回滚成本高的选择 | [Software Architect](upstream/agency-agents/engineering-software-architect.md) | 在现有架构记录中交代约束、候选方案、取舍及重新评估的条件。普通局部修改无需写 ADR。 |
| 后端收到可复现缺陷 | [tdd](upstream/tdd/SKILL.md) | 从调用者能观察的行为入手，保留修前失败、修后通过的同一测试。逐个扩展行为，避免把测试锁死在私有实现上。 |
| 前端做新页面或主要视觉改版 | [frontend-design](upstream/frontend-design/SKILL.md) | 从具体用户任务和已有设计语言出发，先给出核心状态和可点击流程，再用同视口截图复核。是否好看由业务情境和用户反馈判断。 |
| 独立审查官收到验收申请 | [verification-before-completion](upstream/verification-before-completion/SKILL.md)；[Reality Checker](upstream/agency-agents/testing-reality-checker.md) | 对交付版本选能直接证明验收项的命令或用户操作，记录退出码、结果与缺口。上游 QA 卡里的示例脚本路径、固定截图数和评分不作为项目门禁。 |
| 小伙计被派去核验证据 | [verification-before-completion](upstream/verification-before-completion/SKILL.md) | 回传实际查到的路径、命令和结果，只对所查事实下结论。验收判定交独立审查官。 |

### 上游快照

| 固定版本 | 本地收录范围 | 许可证 |
|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills/tree/b2fb44151ea2afdfc7a15b5928eff495285e2dc4/skills/engineering) | to-tickets、tdd 及随附文件 | MIT |
| [anthropics/skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design) | frontend-design | Apache-2.0，许可证在技能目录内 |
| [obra/superpowers](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/verification-before-completion) | verification-before-completion | MIT |
| [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef/pm-execution/skills/prioritization-frameworks) | prioritization-frameworks | MIT |
| [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents/tree/dca2ec4dfad654e7e0b355786aa79566ecdeb7d1) | 三份 Markdown 岗位卡，用作工作方法参考 | MIT |

所有选入的工作方法都可直接阅读。执行测试、渲染截图时使用业务项目已有的工具。原文位于 `upstream/`，与本页的本地适配分开维护。

### 第二轮选型（2026-12-08）

- **后端、QA 排查返工**：先读 [diagnosing-bugs](upstream/diagnosing-bugs/SKILL.md)，用最小复现区别候选根因，记录能排除某个解释的实验。复杂模块重构由架构师取用 [codebase-design](upstream/codebase-design/SKILL.md) 和 [improve-codebase-architecture](upstream/improve-codebase-architecture/SKILL.md) 的接口设计和可测试性方法。原架构技能明确要求启动子代理；本团队由架构师本人探查，需要独立意见时由 GM 指派具名同事。来源与许可证沿用上表 Matt 快照。
- **交互设计与可用性**：新流程先画出用户路径及空、错、成功等关键状态，再用 [UI UX Pro Max](upstream/ui-ux-pro-max/src/ui-ux-pro-max/SKILL.md) 查询具体问题。前端实现，QA 用键盘实际走通。已在本机用 Python 查得键盘顺序及可见焦点条目。本团队由 UI/UX 负责交互样稿和设计验收条件。[来源，MIT](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/b423bd51c526f17ba85c9f1f68a9d67e3be98c70)
- **架构师接手陌生项目**：用 [Floorplan](upstream/floorplan/skills/floorplan/SKILL.md) 辅助定位入口、模块及调用关系。由架构师复核关键路径，QA 仍按实际交付入口验收。已在临时单文件样例上验证 Node 扫描与入口识别。完整交互图和现有 Orca 执行器的插件兼容性尚未验证。[来源，MIT](https://github.com/haydenschmitty/floorplan/tree/94f81b463b7617e06d873ac71323ce71644c8399)
- **GM 接管重复流程**：收到新的长期职责时，先写清希望达到的结果、目前人工怎么做、哪里需要人判断，用一个真实样例验收再推广。仅在目标或关键步骤含糊时向老板确认。方法参考 Lauren Tan 的 [Automate Anything with Grok Bot（作者文章镜像）](https://threadnavigator.com/thread/2123159537016533493/)。
