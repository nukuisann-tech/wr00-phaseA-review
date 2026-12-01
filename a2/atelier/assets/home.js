// 学習ホーム：端末内の学習記録から「次の一歩」「前回の続き」「進捗」を組み立てる
(() => {
  'use strict';
  const P = window.Platform; const data = JSON.parse(document.getElementById('page-data').textContent);
  const s = P.load(); const $ = (q) => document.querySelector(q); const R = P.ROOT;
  const dayOf = (start) => { if (!start) return null; const a = new Date(start + 'T00:00:00'), b = new Date(P.today() + 'T00:00:00'); return Math.floor((b - a) / 864e5) + 1; };

  // 進捗
  const done = data.lessons.filter((id) => s.lessons[id]).length;
  $('[data-lessons-done]').textContent = done;
  $('[data-lessons-bar]').style.width = (done / data.lessons.length * 100) + '%';
  document.querySelectorAll('[data-mini]').forEach((el) => {
    const ids = el.dataset.mini.split(','); const n = ids.filter((id) => s.lessons[id]).length;
    [...el.children].forEach((i, k) => i.classList.toggle('on', !!s.lessons[ids[k]]));
    el.setAttribute('aria-label', `レッスン完了 ${n}/${ids.length}`);
  });

  // 今週の学習日（月曜はじまり）
  const now = new Date(P.today() + 'T00:00:00'); const dow = (now.getDay() + 6) % 7; const names = ['月', '火', '水', '木', '金', '土', '日'];
  let cnt = 0;
  $('[data-week-dots]').innerHTML = names.map((nm, i) => { const x = new Date(now); x.setDate(now.getDate() - dow + i); const key = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); const on = s.visits.includes(key); if (on) cnt++; return `<span><i role="img" class="${on ? 'on' : ''}${i === dow ? ' is-today' : ''}" aria-label="${nm}曜日${on ? '：学習あり' : ''}">${on ? '✓' : ''}</i>${nm}</span>`; }).join('');
  $('[data-week-note]').textContent = `今週 ${cnt}日（教材を開いた日を記録）`;

  // 90日
  const day = dayOf(s.plan && s.plan.start);
  const week = day ? data.weeks.find((w) => day >= w.from && day <= w.to) : null;
  if (day) {
    $('[data-plan-stat]').innerHTML = day > 90 ? '完了期間を経過' : `${Math.max(day, 0)}<small>/ 90日目</small>`;
    $('[data-plan-note]').textContent = day < 1 ? `開始日まであと${1 - day}日` : week ? `第${week.week}週：${week.theme}` : '90日を過ぎました。振り返りと次の計画へ';
  }

  // 前回の続き
  if (s.last) {
    $('[data-resume-empty]').hidden = true; $('[data-resume-has]').hidden = false;
    $('[data-resume-where]').textContent = s.last.title + (s.last.lesson ? `｜${s.last.lesson}` : '') + (s.last.section ? ` ${s.last.section}` : '');
    const ago = Math.round((Date.now() - s.last.at) / 36e5);
    $('[data-resume-meta]').textContent = `章内の位置 約${Math.round((s.last.pct || 0) * 100)}%｜${ago < 1 ? '1時間以内' : ago < 24 ? ago + '時間前' : Math.round(ago / 24) + '日前'}`;
    $('[data-resume-bar]').style.width = Math.round((s.last.pct || 0) * 100) + '%';
    $('[data-resume-link]').href = R + s.last.route + '#resume';
  }
  if (s.plan && s.plan.memo) { $('[data-memo-wrap]').hidden = false; $('[data-memo-text]').textContent = s.plan.memo; }

  // 今日の次の一歩（主ボタンは1つ）
  const set = (eyebrow, title, body, cta, href, sub, subHref, meta = []) => {
    $('[data-next-eyebrow]').textContent = eyebrow; $('[data-next-title]').textContent = title; $('[data-next-body]').textContent = body;
    const a = $('[data-next-cta]'); a.textContent = cta; a.href = href;
    const b = $('[data-next-sub]'); if (sub) { b.textContent = sub; b.href = subHref; b.hidden = false; } else b.hidden = true;
    $('[data-next-meta]').innerHTML = meta.map((m) => `<span>${P.esc(m)}</span>`).join('');
  };
  if (day && day >= 1 && day <= 90 && week) {
    const f7 = day <= 7 ? data.first7.find((d) => d.day === day) : null;
    const dDone = s.plan.checks['w' + week.week + '-d'];
    if (f7 && !s.plan.checks['d' + day]) set(`今日の次の一歩｜${day}日目（最初の7日間）`, f7.body, `第${week.week}週の成果物：${week.deliverable}`, '行動管理で完了にする', R + 'plan/index.html#day-' + day, s.last ? '前回の続きを読む' : '第7章を読む', R + (s.last ? s.last.route + '#resume' : data.chapterRoute), [`第${week.week}週：${week.theme}`]);
    else if (!dDone) set(`今日の次の一歩｜${day}日目・第${week.week}週`, `成果物：${week.deliverable}`, `終了条件：${week.done_when}`, '今週のタスクを開く', R + 'plan/index.html#week-' + week.week, s.last ? '前回の続きを読む' : null, s.last ? R + s.last.route + '#resume' : '', [`テーマ：${week.theme}`, `${week.from}〜${week.to}日目`]);
    else set(`今日の次の一歩｜${day}日目・第${week.week}週`, `終了条件の確認：${week.done_when}`, `今週の成果物は完了済みです。終了条件を満たしたか確認し、行動管理でチェックしてください。`, '終了条件を確認する', R + 'plan/index.html#week-' + week.week, s.last ? '前回の続きを読む' : null, s.last ? R + s.last.route + '#resume' : '', [`テーマ：${week.theme}`]);
  } else if (s.last) {
    set('今日の次の一歩', `${s.last.title} の続きを読む`, `前回は ${s.last.lesson || ''} ${s.last.section || ''} まで読みました。続きから再開できます。`, '続きから読む', R + s.last.route + '#resume', '開始日を決める', R + 'plan/index.html');
  }

  // 学びの道筋：章ノードの状態（完了・読書中・途中）
  document.querySelectorAll('.node[data-lessons], .path-cap [data-lessons]').forEach((n) => {
    const ids = n.dataset.lessons.split(','); const k = ids.filter((id) => s.lessons[id]).length;
    const st = n.querySelector('[data-node-st]'); const lastHere = s.last && n.querySelector('a') && n.querySelector('a').getAttribute('href').endsWith(s.last.route);
    if (k === ids.length) { n.dataset.state = 'done'; st.textContent = '完了'; }
    else if (lastHere) { n.dataset.state = 'current'; st.textContent = `読書中｜${k}/${ids.length}レッスン完了`; }
    else if (k > 0) { n.dataset.state = 'progress'; st.textContent = `${k}/${ids.length}レッスン完了`; }
  });
  // 作品棚：レッスンをすべて完了した章の完成物（原本の skill-map「完成物」）
  const shelf = document.querySelector('[data-shelf]');
  if (shelf) {
    const earned = (data.deliverables || []).filter((c) => c.lessons.length && c.lessons.every((id) => s.lessons[id]));
    shelf.innerHTML = earned.length ? earned.map((c) => `<li><small>${P.esc(c.title)}</small>${P.esc(c.deliverable)}</li>`).join('') : '<li class="empty-shelf">まだ完成物はありません。最初の章のレッスンをすべて完了すると、ここに並びます。</li>';
  }

  // 演習ラボの要約
  const lab = (s.lab && s.lab.copy) || {}; const judged = Object.keys(lab).length;
  if (judged) $('[data-lab-summary]').textContent = `コピー比較ラボ：判定済み ${judged}/${data.labCases}（推奨案と一致 ${Object.values(lab).filter((v) => v === 'match').length}）`;
})();
