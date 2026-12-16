/* 老板看板 · 记录（仅 GM 在主分支追加；规则 AGENTS.md 第 9 节，写法 docs/OPC-BOSS.md R9.4）
 * 打开看板：双击 boss/index.html。index.html、opc.js 是母版文件，项目不改。
 * 只追加、不改旧行：写错了就追加一站 kind: '更正'。追加后跑 make boss-check。
 *
 * 一个任务的完整写法示例（复制后改内容）：
 *   OPC.task({ id: 'T-004', biz: 'account', title: '注册和登录的后台功能', why: '没有它用户进不来', owner: '后端', risk: '红' });
 *   OPC.step('T-004', { at: '2026-12-07 19:40', who: 'QA · GPT-5', kind: '打回', verdict: 'fail',
 *     plain: '同一个手机号同时点两次注册，会生成两个账号。', raw: 'tasks/reviews/T-004-qa-r1.md 阻断项 1', commit: 'e7f31b0' });
 *   OPC.step('T-003', { at: '2026-12-04 16:45', who: '架构师 · Claude Opus', kind: '决策', plain: '用手机号 + 验证码登录。', raw: 'tasks/T-003.md §3',
 *     decision: { chose: '手机号 + 验证码', dropped: [{ opt: '邮箱 + 密码', why: '用户是家长，很少用邮箱' }] } });
 *   OPC.state('T-XXX', 'done');   // 合并收尾时写，T-XXX 换成任务编号
 */
OPC.project({
  name: '（项目名）',
  milestone: '（当前里程碑：一句话说清做完后用户能干什么）',
  bizlines: [
    // GM 按 docs/PRD.md 功能清单划分业务线，每条一行：{ id: 'account', name: '账号', note: '注册、登录' },
  ]
});

// ↓ 从这里往下追加，一件事做完一行
