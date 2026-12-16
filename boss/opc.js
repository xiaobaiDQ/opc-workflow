/* 老板看板 · 数据收集器（母版文件，项目不改）
 * log.js 里一行一条记录，本文件只负责把记录收拢、编号、算出“等你定”。
 *   OPC.project({...})            项目名、里程碑、业务线
 *   OPC.task({...})               登记一个任务（属于哪条业务线）
 *   OPC.step('T-004', {...})      这个任务又做完了一件事（自动编号 T-004.S01、S02……）
 *   OPC.state('T-004', 'done')    任务状态变化：doing / done / paused / dropped
 */
(function () {
  const db = { project: { name: '未命名项目', milestone: '', bizlines: [] }, tasks: [], byId: {}, errors: [] };
  const err = m => { db.errors.push(m); console.error('[看板] ' + m); };
  const get = id => db.byId[id] || (err('找不到任务 ' + id + '，先写 OPC.task'), null);
  window.OPC = {
    project(p) { Object.assign(db.project, p); },
    task(t) {
      if (db.byId[t.id]) { Object.assign(db.byId[t.id], t); return; }
      t.state = t.state || 'doing'; t.steps = []; db.tasks.push(t); db.byId[t.id] = t;
    },
    step(id, s) {
      const t = get(id); if (!t) return;
      s.n = t.steps.length + 1;
      s.ref = id + '.S' + String(s.n).padStart(2, '0');
      t.steps.push(s);
    },
    state(id, st) { const t = get(id); if (t) t.state = st; },
    get db() { return db; }
  };
  window.OPCU = {
    // 还没被“拍板”接上的“待拍板”，就是等老板定的事。拍板站写 answers: 'T-005.S03'（可为数组）按编号逐个消；
    // 没写 answers 的拍板只消掉最近一条待拍板（兼容旧写法）
    pending(t) {
      const out = [];
      t.steps.forEach(s => {
        if (s.kind === '待拍板') out.push(s);
        else if (s.kind === '拍板') {
          const ans = [].concat(s.answers || []);
          if (ans.length) ans.forEach(r => { const i = out.findIndex(x => x.ref === r); if (i >= 0) out.splice(i, 1); });
          else out.pop();
        }
      });
      return out;
    },
    waiting(db) { const o = []; db.tasks.forEach(t => OPCU.pending(t).forEach(s => o.push({ t, s }))); return o; },
    view(t) { return OPCU.pending(t).length ? 'wait' : t.state; },
    rejects(t) { return t.steps.filter(s => s.kind === '打回' || s.kind === '老板打回').length; },
    breaks(t) { return t.steps.filter(s => s.kind === '熔断').length; },
    updated(db) {
      let last = '';
      db.tasks.forEach(t => t.steps.forEach(s => { if ((s.at || '') > last) last = s.at; }));
      return db.project.updated || last;
    },
    rejectText(s) { return '打回 ' + s.ref + '（' + s.who + '）：'; },
    decideText(s) { return '拍板 ' + s.ref + '：'; },
    copy(text, btn) {
      const done = () => { const o = btn.textContent; btn.textContent = '已复制'; setTimeout(() => (btn.textContent = o), 1200); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
    },
    esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  };
})();
