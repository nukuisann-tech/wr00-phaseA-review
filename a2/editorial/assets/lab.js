// 演習ラボ：原本の判定ロジックはそのまま動かし、結果を観察して「進み具合」と「1ケースずつ」表示を足す
(() => {
  'use strict';
  const P = window.Platform; const $ = (q) => document.querySelector(q); const $$ = (q) => [...document.querySelectorAll(q)];
  const cases = $$('[data-copy-case]');
  const dots = $$('[data-goto-case]');
  const getLab = () => (P.load().lab || {}).copy || {};
  const labels = { match: '一致', other: '別案', none: '未判定' };
  const paint = () => {
    const st = getLab();
    let j = 0, m = 0, o = 0;
    cases.forEach((c, i) => {
      const v = st[i] || 'none'; if (v !== 'none') j++; if (v === 'match') m++; if (v === 'other') o++;
      const d = dots[i]; d.dataset.state = v; d.querySelector('small').textContent = labels[v];
      d.setAttribute('aria-label', `ケース${i + 1}：${v === 'match' ? '推奨案と一致' : v === 'other' ? '別案が適合' : '未判定'}`);
      let b = c.querySelector('.case-state');
      if (!b) { b = document.createElement('span'); b.className = 'case-state'; b.dataset.platform = ''; c.prepend(b); }
      b.innerHTML = v === 'match' ? '<span class="badge done">推奨案と一致</span>' : v === 'other' ? '<span class="badge review">別案が適合・再挑戦できます</span>' : `<span class="badge todo">ケース ${i + 1}/${cases.length}</span>`;
    });
    $('[data-lab-judged]').textContent = j; $('[data-lab-match]').textContent = m; $('[data-lab-other]').textContent = o;
  };
  cases.forEach((c, i) => {
    // 原本のクリック処理の後に結果文を読む（ロジックは原本のまま）
    c.querySelector('[data-judge]').addEventListener('click', () => setTimeout(() => {
      const r = c.querySelector('[data-case-result]').textContent;
      if (!c.querySelector('input:checked')) return;
      const v = r.startsWith('推奨案と一致') ? 'match' : 'other';
      P.update((s) => { s.lab = s.lab || {}; s.lab.copy = s.lab.copy || {}; s.lab.copy[i] = v; });
      paint(); addNext(c, i);
    }, 0));
    c.querySelector('[data-reset-case]').addEventListener('click', () => { const n = c.querySelector('[data-next-case]'); if (n) n.remove(); });
  });
  const addNext = (c, i) => {
    if (c.querySelector('[data-next-case]') || i >= cases.length - 1) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.dataset.nextCase = ''; b.dataset.platform = ''; b.textContent = `次のケースへ（${i + 2}/${cases.length}）`;
    b.addEventListener('click', () => go(i + 1));
    c.querySelector('.actions').append(b);
  };

  // 1ケースずつ表示
  let idx = 0; const stepBtn = $('[data-step-toggle]');
  const go = (i) => {
    idx = Math.max(0, Math.min(cases.length - 1, i));
    cases.forEach((c, k) => c.classList.toggle('is-current', k === idx));
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === idx)));
    cases[idx].scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const first = cases[idx].querySelector('input'); if (first && document.body.classList.contains('step-mode')) first.focus({ preventScroll: true });
  };
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  stepBtn.addEventListener('click', () => {
    const on = document.body.classList.toggle('step-mode'); stepBtn.setAttribute('aria-pressed', String(on));
    stepBtn.textContent = on ? 'すべてのケースを表示' : '1ケースずつ表示';
    go(idx);
  });
  // 消去（画面内で確認）
  const conf = $('[data-lab-confirm]');
  $('[data-lab-clear]').addEventListener('click', () => { conf.hidden = false; conf.querySelector('[data-lab-confirm-no]').focus(); });
  $('[data-lab-confirm-no]').addEventListener('click', () => { conf.hidden = true; });
  $('[data-lab-confirm-yes]').addEventListener('click', () => { P.update((s) => { if (s.lab) s.lab.copy = {}; }); conf.hidden = true; paint(); P.toast('ケースの判定記録を消去しました'); });

  // セクションタブの現在地
  const tabs = $$('[data-tab]'); const secs = tabs.map((t) => document.getElementById(t.dataset.tab)).filter(Boolean);
  const onScroll = () => { let cur = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top < 140) cur = s; tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === cur.id)); };
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
  cases.forEach((c, i) => { if (getLab()[i]) addNext(c, i); });
  if (new URLSearchParams(location.search).get('mode') === 'step') { const firstOpen = cases.findIndex((c, i) => !getLab()[i]); idx = firstOpen < 0 ? 0 : firstOpen; stepBtn.click(); }
  paint(); onScroll();
})();
