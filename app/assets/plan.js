// 行動管理：開始日→今日が何日目か→今日のタスク。チェック・再開メモの自動保存、TXT書き出し、画面内確認つきリセット
(() => {
  'use strict';
  const P = window.Platform; const data = JSON.parse(document.getElementById('page-data').textContent);
  const $ = (q) => document.querySelector(q); const $$ = (q) => [...document.querySelectorAll(q)];
  const dayOf = (start) => { const a = new Date(start + 'T00:00:00'), b = new Date(P.today() + 'T00:00:00'); return Math.floor((b - a) / 864e5) + 1; };
  const fmt = (iso) => { const [y, m, d] = iso.split('-'); return `${Number(y)}年${Number(m)}月${Number(d)}日`; };
  const saveState = (r) => { $('[data-save-state]').textContent = r === 'saved' ? 'このブラウザーに保存しました' : r === 'demo' ? 'デモ表示中のため保存されません' : '保存できませんでした。TXT書き出しを利用してください'; };
  $('[data-today-date]').textContent = '今日：' + fmt(P.today());

  const render = () => {
    const s = P.load(); const start = s.plan && s.plan.start;
    $$('[data-check]').forEach((c) => { c.checked = !!(s.plan.checks || {})[c.dataset.check]; });
    $('#resume-memo').value = s.plan.memo || '';
    const wDone = data.weeks.filter((w) => s.plan.checks['w' + w.week + '-d'] && s.plan.checks['w' + w.week + '-e']).length;
    $('[data-road-count]').textContent = `完了 ${wDone}/${data.weeks.length}週`;
    $('[data-f7-count]').textContent = `完了 ${data.first7.filter((d) => s.plan.checks['d' + d.day]).length}/${data.first7.length}`;
    $('[data-no-start]').hidden = !!start; $('[data-has-start]').hidden = !start;
    const day = start ? dayOf(start) : null;
    $$('[data-week]').forEach((li) => {
      const w = data.weeks.find((x) => x.week === Number(li.dataset.week));
      const done = s.plan.checks['w' + w.week + '-d'] && s.plan.checks['w' + w.week + '-e'];
      const now = day && day >= w.from && day <= w.to;
      li.dataset.state = done ? 'done' : now ? 'now' : 'later';
      const b = li.querySelector('[data-week-badge]'); b.className = 'badge ' + (done ? 'done' : now ? 'review' : 'todo'); b.textContent = done ? '完了' : now ? '今週' : day && day > w.to ? '未完了' : 'これから';
      b.hidden = !(done || now || (day && day > w.to));
    });
    if (!start) return;
    $('[data-day-num]').textContent = day < 1 ? `あと${1 - day}日` : day > 90 ? '90日経過' : `${day}日目`;
    $('[data-day-label]').textContent = `開始日 ${fmt(start)}／90日中`;
    $('[data-day-bar]').style.width = Math.min(100, Math.max(0, day / 90 * 100)) + '%';
    const wk = data.weeks.find((w) => day >= w.from && day <= w.to);
    const box = $('[data-today-tasks]'); box.innerHTML = '';
    const task = (key, label, text) => { const l = document.createElement('label'); l.className = 'task'; l.innerHTML = '<input type="checkbox"><span class="tx"><b></b><span></span></span>'; const i = l.querySelector('input'); i.dataset.check = key; i.checked = !!s.plan.checks[key]; l.querySelector('b').textContent = label; l.querySelector('.tx>span').textContent = text; i.addEventListener('change', onCheck); box.append(l); };
    if (day >= 1 && day <= 7) { const f = data.first7.find((d) => d.day === day); if (f) task('d' + day, `最初の7日間｜${day}日目`, f.body); }
    if (wk) { const h = document.createElement('p'); h.className = 'small'; h.style.margin = '4px 0 0'; h.innerHTML = `<b>第${wk.week}週：</b>`; h.append(wk.theme + `（${wk.from}〜${wk.to}日目）`); box.append(h); task(`w${wk.week}-d`, '今週の成果物', wk.deliverable); task(`w${wk.week}-e`, '今週の終了条件', wk.done_when); }
    else if (day < 1) box.innerHTML = '<p class="muted" style="margin:0">開始日になると、その日のタスクが表示されます。</p>';
    else box.innerHTML = '<p class="muted" style="margin:0">90日間の期間を過ぎました。第13週の振り返りで決めた「次の30日計画」に進みましょう。</p>';
  };
  function onCheck(e) {
    const key = e.target.dataset.check, v = e.target.checked;
    const r = P.update((s) => { s.plan.checks = s.plan.checks || {}; if (v) s.plan.checks[key] = true; else delete s.plan.checks[key]; });
    saveState(r); render();
    if (v) P.toast('完了にしました');
  }
  $$('[data-check]').forEach((c) => c.addEventListener('change', onCheck));
  const setStart = (iso) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { P.toast('開始日を選んでください'); $('#start-date').focus(); return; } const r = P.update((s) => { s.plan.start = iso; }); saveState(r); render(); P.toast(`開始日を${fmt(iso)}にしました`); };
  $('[data-start-today]').addEventListener('click', () => setStart(P.today()));
  $('[data-start-set]').addEventListener('click', () => setStart($('#start-date').value));
  $('[data-change-start]').addEventListener('click', () => { const s = P.load(); $('#start-date').value = s.plan.start || ''; $('[data-no-start]').hidden = false; $('[data-has-start]').hidden = true; $('#start-date').focus(); });
  let memoT; $('#resume-memo').addEventListener('input', () => { $('[data-save-state]').textContent = '入力中…'; clearTimeout(memoT); memoT = setTimeout(() => saveState(P.update((s) => { s.plan.memo = $('#resume-memo').value; })), 500); });

  $('[data-export]').addEventListener('click', () => {
    const s = P.load(); const ck = s.plan.checks || {};
    const lines = [`行動管理の記録（${P.COURSE}）`, `書き出し日：${fmt(P.today())}`, `開始日：${s.plan.start ? fmt(s.plan.start) : '未設定'}`, '', '■ 次回の再開メモ', s.plan.memo || '（なし）', '', '■ 最初の7日間'];
    data.first7.forEach((d) => lines.push(`[${ck['d' + d.day] ? 'x' : ' '}] ${d.day}日目：${d.body}`));
    lines.push('', '■ 90日間の自走ロードマップ');
    data.weeks.forEach((w) => { lines.push(`第${w.week}週（${w.from}〜${w.to}日）：${w.theme}`, `  [${ck['w' + w.week + '-d'] ? 'x' : ' '}] 成果物：${w.deliverable}`, `  [${ck['w' + w.week + '-e'] ? 'x' : ' '}] 終了条件：${w.done_when}`); });
    const ok = P.download(`${P.COURSE}-action-plan.txt`, lines.join('\n'));
    $('[data-save-state]').textContent = ok ? '書き出しを開始しました。ダウンロード先を確認してください' : '書き出しできませんでした';
  });
  const conf = $('[data-confirm]');
  $('[data-reset]').addEventListener('click', () => { conf.hidden = false; conf.querySelector('[data-confirm-no]').focus(); });
  $('[data-confirm-no]').addEventListener('click', () => { conf.hidden = true; $('[data-reset]').focus(); });
  $('[data-confirm-yes]').addEventListener('click', () => { const r = P.update((s) => { s.plan = { start: '', checks: {}, memo: '' }; }); conf.hidden = true; render(); saveState(r); P.toast('行動管理の記録を消去しました'); });
  render();
  if (/^#(week|day)-\d+$/.test(location.hash)) { const t = document.querySelector(location.hash); if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'center' })); }
})();
