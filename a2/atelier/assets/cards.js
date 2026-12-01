// 教材カード共通：学習記録から状態（未読・読書中・完了）と進捗バーを付ける／ショーウィンドウの横送り／ギャラリーの絞り込み
(() => {
  'use strict';
  const P = window.Platform; if (!P) return;
  const s = P.load();
  const lastId = s.last && s.last.lesson;
  document.querySelectorAll('[data-card-lesson]').forEach((card) => {
    const id = card.dataset.cardLesson;
    const st = card.querySelector('[data-card-state]'); const bar = card.querySelector('[data-card-bar]');
    let state = card.dataset.migrated === '1' ? '未読' : '未移行', pct = 0;
    if (s.lessons[id]) { state = '完了'; pct = 100; }
    else if (card.dataset.migrated === '1' && id === lastId) { state = '読書中'; pct = 50; }
    card.dataset.state = state; st.textContent = state; if (bar) bar.style.width = pct + '%';
    card.querySelector('.lcard-link').setAttribute('aria-label', `${id} ${card.querySelector('.lcard-title').textContent}（${state}）`);
  });
  // ショーウィンドウの横送り
  const rail = document.querySelector('[data-rail]');
  if (rail) {
    const step = () => Math.max(260, rail.clientWidth * 0.8);
    const go = (d) => rail.scrollBy({ left: d * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const prev = document.querySelector('[data-rail-prev]'), next = document.querySelector('[data-rail-next]');
    const sync = () => { prev.disabled = rail.scrollLeft < 8; next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8; };
    prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
    rail.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true }); addEventListener('resize', sync); sync();
  }
  // ギャラリーの絞り込み
  const grid = document.querySelector('[data-gallery]');
  if (grid) {
    let cat = '', state = '';
    const cards = [...grid.querySelectorAll('[data-card-lesson]')];
    const apply = () => {
      let n = 0;
      cards.forEach((c) => { const ok = (!cat || c.dataset.cat === cat) && (!state || c.dataset.state === state); c.hidden = !ok; if (ok) n++; });
      document.querySelector('[data-g-count]').textContent = n === cards.length ? `${n}件` : `${cards.length}件中 ${n}件`;
      document.querySelector('[data-g-empty]').hidden = n > 0;
    };
    document.querySelectorAll('[data-g-cat]').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.gCat; document.querySelectorAll('[data-g-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
    document.querySelectorAll('[data-g-state]').forEach((b) => b.addEventListener('click', () => { state = b.dataset.gState; document.querySelectorAll('[data-g-state]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
    apply();
  }
})();
