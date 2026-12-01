// 実践支援ステーション：困りごとの検索・カテゴリ／時間の絞り込み・該当なし表示（本文は描画済みのHTMLをそのまま使う）
(() => {
  'use strict';
  const $ = (q) => document.querySelector(q); const $$ = (q) => [...document.querySelectorAll(q)];
  const cards = $$('[data-case]'); const q = $('#case-q');
  const norm = (x) => (x || '').normalize('NFKC').toLowerCase();
  let cat = '', max = 0;
  const original = new Map(cards.map((c) => [c, [...c.querySelectorAll('[data-hl]')].map((e) => e.textContent)]));
  const highlight = (c, terms) => {
    const orig = original.get(c);
    c.querySelectorAll('[data-hl]').forEach((el, i) => {
      const text = orig[i];
      if (!terms.length) { el.textContent = text; return; }
      const nt = norm(text); const marks = [];
      terms.forEach((t) => { let at = nt.indexOf(t); while (at > -1) { marks.push([at, at + t.length]); at = nt.indexOf(t, at + t.length); } });
      if (!marks.length || nt.length !== text.length) { el.textContent = text; return; }
      marks.sort((a, b) => a[0] - b[0]); el.textContent = '';
      let p = 0; marks.forEach(([a, b]) => { if (a < p) return; el.append(text.slice(p, a)); const m = document.createElement('mark'); m.textContent = text.slice(a, b); el.append(m); p = b; }); el.append(text.slice(p));
    });
  };
  const apply = () => {
    const terms = norm(q.value).trim().split(/\s+/).filter(Boolean);
    let n = 0;
    cards.forEach((c) => {
      const hay = norm(c.dataset.text);
      const ok = (!cat || c.dataset.cat === cat) && (!max || Number(c.dataset.min) <= max) && terms.every((t) => hay.includes(t));
      c.hidden = !ok; if (ok) { n++; highlight(c, terms); }
    });
    $('[data-result-count]').textContent = n === cards.length ? `${n}件を表示` : `${cards.length}件中 ${n}件が該当`;
    $('[data-empty]').hidden = n > 0;
    const filtered = !!(terms.length || cat || max);
    $$('[data-clear-filters]').forEach((b) => { if (!b.closest('[data-empty]')) b.hidden = !filtered; });
  };
  q.addEventListener('input', apply);
  $$('[data-cat-filter]').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.catFilter; $$('[data-cat-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
  $$('[data-min-filter]').forEach((b) => b.addEventListener('click', () => { max = Number(b.dataset.minFilter); $$('[data-min-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
  const clear = () => { q.value = ''; cat = ''; max = 0; $$('[data-cat-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.catFilter === ''))); $$('[data-min-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.minFilter === '0'))); apply(); q.focus(); };
  $$('[data-clear-filters]').forEach((b) => b.addEventListener('click', clear));
  const goto01 = $('[data-goto-01]'); if (goto01) goto01.addEventListener('click', () => { clear(); });
  // #case-XX で来た場合、そのケースが絞り込みで隠れないようにする
  if (/^#case-\d\d$/.test(location.hash)) { const t = document.querySelector(location.hash); if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start' })); }
  const q0 = new URLSearchParams(location.search).get('q'); if (q0) q.value = q0;
  apply();
})();
