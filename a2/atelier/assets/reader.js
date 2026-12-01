// 長文教材：目次の現在地・読了位置の保存と再開・レッスン完了・集中モード・解答の一括展開・モバイル目次
(() => {
  'use strict';
  const P = window.Platform; const data = JSON.parse(document.getElementById('page-data').textContent);
  const $ = (q) => document.querySelector(q); const $$ = (q) => [...document.querySelectorAll(q)];
  const article = $('#content');
  const heads = $$('#content h2[id], #content h3[id]');
  const h2s = $$('#content h2[id]');

  // ---- レッスン完了
  const paintLessons = () => {
    const s = P.load(); const ids = data.lessons.map((l) => l.lesson_id); const n = ids.filter((id) => s.lessons[id]).length;
    $$('[data-toggle-lesson]').forEach((b) => { const on = !!s.lessons[b.dataset.toggleLesson]; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '完了済み（取り消す）' : 'レッスン完了にする'; b.classList.toggle('ghost', on); b.closest('[data-lesson-done]').dataset.done = String(on); b.closest('[data-lesson-done]').querySelector('[data-done-label]').textContent = on ? `${b.dataset.toggleLesson} は完了しました` : `${b.dataset.toggleLesson} を読み終えたら`; });
    $$('[data-track]').forEach((a) => a.classList.toggle('on', !!s.lessons[a.dataset.track]));
    $$('[data-ck]').forEach((e) => { e.textContent = s.lessons[e.dataset.ck] ? '✓' : ''; });
    $('[data-lesson-summary]').textContent = `${ids.length}レッスン中 ${n} 完了` + (P.demo() ? '（デモ）' : '');
    const lastL = s.last && s.last.route === data.route ? s.last.lesson : null;
    $$('[data-st]').forEach((e) => { const id = e.dataset.st; e.textContent = s.lessons[id] ? '完了' : id === lastL ? '読書中' : '未読'; });
  };
  $$('[data-toggle-lesson]').forEach((b) => b.addEventListener('click', () => {
    let on;
    const r = P.update((s) => { on = !s.lessons[b.dataset.toggleLesson]; if (on) s.lessons[b.dataset.toggleLesson] = true; else delete s.lessons[b.dataset.toggleLesson]; });
    paintLessons();
    P.toast(r === 'failed' ? '保存できませんでした（ブラウザーの設定を確認してください）' : on ? `${b.dataset.toggleLesson} を完了にしました` : `${b.dataset.toggleLesson} の完了を取り消しました`);
  }));
  paintLessons();

  // ---- 目次の現在地・読了バー・読了位置の保存
  let current = heads[0] && heads[0].id;
  const tocLinks = $$('[data-toc]');
  const setActive = (id) => {
    if (!id) return; current = id;
    tocLinks.forEach((a) => a.classList.toggle('active', a.dataset.toc === id));
    const h = document.getElementById(id); const h2 = h.tagName === 'H2' ? h : h2s.filter((x) => x.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING || x === h).pop();
    $$('.toc li[data-sec]').forEach((li) => li.classList.toggle('open', h2 && li.dataset.sec === h2.id));
    $$('[data-track]').forEach((a) => a.classList.toggle('cur', !!(h2 && a.getAttribute('href') === '#' + h2.id)));
    if (h2) { $('[data-rb-lesson]').textContent = h2.dataset.lesson || ''; $('[data-rb-title]').textContent = h.textContent.replace(/^WR-00-\d\d-\d\d｜/, ''); }
  };
  const bar = $('[data-readbar]');
  const pctNow = () => { const r = article.getBoundingClientRect(); const total = r.height - innerHeight; return Math.min(1, Math.max(0, total > 0 ? -r.top / total : 0)); };
  const onScroll = () => {
    const y = 120; let id = heads[0] && heads[0].id;
    for (const h of heads) { if (h.getBoundingClientRect().top - y <= 0) id = h.id; else break; }
    if (id !== current) setActive(id);
    bar.style.width = (pctNow() * 100) + '%';
  };
  let saveT; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(savePos, 800); };
  const savePos = () => {
    const pct = pctNow(); if (pct < 0.01) return;
    const h = document.getElementById(current); if (!h) return;
    const h2 = h.tagName === 'H2' ? h : h2s.filter((x) => x.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    const lesson = h2 && h2.dataset.lesson || null;
    const sec = (h2 ? h2.textContent.replace(/^WR-00-\d\d-\d\d｜/, '') : '');
    P.update((s) => { s.last = { route: data.route, title: data.title, lesson, section: sec, anchor: current, pct, at: Date.now() }; });
  };
  addEventListener('scroll', () => { requestAnimationFrame(onScroll); saveSoon(); }, { passive: true });
  addEventListener('pagehide', savePos);
  onScroll(); setActive(current);

  // ---- 再開
  const s0 = P.load();
  if (s0.last && s0.last.route === data.route && s0.last.anchor && document.getElementById(s0.last.anchor)) {
    const go = () => { document.getElementById(s0.last.anchor).scrollIntoView({ block: 'start' }); $('[data-resume-hint]').hidden = true; };
    const cta = $('[data-door-cta]'); if (cta) { cta.textContent = '続きから読む'; cta.setAttribute('href', '#' + s0.last.anchor); }
    if (location.hash === '#resume') { history.replaceState(null, '', location.pathname); requestAnimationFrame(go); P.toast('前回の位置から再開しました'); }
    else if (!location.hash) {
      $('[data-resume-hint]').hidden = false;
      $('[data-resume-text]').textContent = `前回は ${s0.last.lesson ? s0.last.lesson + ' ' : ''}「${(document.getElementById(s0.last.anchor).textContent || '').replace(/^WR-00-\d\d-\d\d｜/, '')}」付近まで読みました。`;
      $('[data-resume-go]').addEventListener('click', go);
      $('[data-resume-dismiss]').addEventListener('click', () => { $('[data-resume-hint]').hidden = true; });
    }
  }

  // ---- 集中モード・一括展開
  const fb = $('[data-focus-toggle]');
  fb.addEventListener('click', () => { const on = document.body.classList.toggle('focus'); fb.setAttribute('aria-pressed', String(on)); fb.textContent = on ? '集中モードを終了' : '集中モード'; });
  const eb = $('[data-expand-all]'); let expanded = false;
  eb.addEventListener('click', () => { expanded = !expanded; $$('#content details').forEach((d) => { d.open = expanded; }); eb.textContent = expanded ? '解答・補足をすべて閉じる' : '解答・補足をすべて開く'; P.toast(expanded ? `${$$('#content details').length}件の折りたたみをすべて開きました` : '折りたたみを閉じました'); });

  // ---- モバイル目次（シート）
  const sheet = $('#toc-sheet');
  $$('[data-toc-open]').forEach((b) => b.addEventListener('click', () => { sheet.showModal(); const a = sheet.querySelector(`[data-toc="${current}"]`); if (a) { a.classList.add('active'); a.scrollIntoView({ block: 'center' }); } }));
  $$('[data-toc-close]').forEach((b) => b.addEventListener('click', () => sheet.close()));
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('a')) sheet.close(); });
})();
