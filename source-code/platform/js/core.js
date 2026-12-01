// 母艦 共通JS：端末内保存（講座ごとの名前空間）・デモ表示・トースト・検索パレット・アクティビティ記録
(() => {
  'use strict';
  const body = document.body;
  const COURSE = body.dataset.course || 'COURSE';
  const ROOT = body.dataset.root || './';
  const KEY = COURSE + ':platform:v1';
  const DEMO_FLAG = COURSE + ':platform:demo';
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const blank = () => ({ lessons: {}, last: null, visits: [], lab: {}, plan: { start: '', checks: {}, memo: '' } });

  let demoOn = false;
  try { demoOn = sessionStorage.getItem(DEMO_FLAG) === '1'; } catch (e) {}
  let memory = null; // デモ中・保存不可時の一時領域
  let storageOK = true;

  const load = () => {
    if (demoOn) { if (!memory) memory = window.__DEMO__ ? JSON.parse(JSON.stringify(window.__DEMO__)) : blank(); return memory; }
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? Object.assign(blank(), v) : blank(); }
    catch (e) { storageOK = false; if (!memory) memory = blank(); return memory; }
  };
  const save = (state) => {
    if (demoOn) { memory = state; return 'demo'; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); return 'saved'; }
    catch (e) { storageOK = false; memory = state; return 'failed'; }
  };
  const update = (fn) => { const s = load(); fn(s); return save(s); };

  // ---- トースト
  let toastTimer;
  const toast = (msg) => {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); body.append(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  };

  // ---- デモ表示（実際の記録とは別領域。画面に常に明示）
  const setDemo = (on) => { try { on ? sessionStorage.setItem(DEMO_FLAG, '1') : sessionStorage.removeItem(DEMO_FLAG); } catch (e) {} location.reload(); };
  if (demoOn) {
    const page = document.querySelector('.page');
    if (page) {
      const b = document.createElement('div');
      b.className = 'demo-banner'; b.setAttribute('role', 'note');
      b.innerHTML = '<span>デモ表示中：画面確認用の架空の学習記録です。あなたの記録ではなく、操作しても保存されません。</span>';
      const off = document.createElement('button'); off.type = 'button'; off.className = 'btn sm ghost'; off.textContent = 'デモを終了'; off.addEventListener('click', () => setDemo(false));
      b.append(off); page.prepend(b);
    }
  }
  document.querySelectorAll('[data-demo-on]').forEach((b) => { b.hidden = demoOn; b.addEventListener('click', () => setDemo(true)); });

  // ---- 横スクロール領域をキーボードでも操作可能に（WCAG: scrollable-region-focusable）
  document.querySelectorAll('.prose .tablewrap, .tablewrap').forEach((el) => { if (!el.hasAttribute('tabindex')) { el.tabIndex = 0; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '表（横にスクロールできます）'); } });

  // ---- 学習日の記録（このページを開いた日）
  if (!demoOn && body.dataset.track !== 'off') update((s) => { const d = today(); if (!s.visits.includes(d)) s.visits = [...s.visits, d].slice(-120); });

  // ---- 検索パレット（/ または Ctrl/⌘+K）
  const idx = window.__SEARCH__ || [];
  const norm = (x) => (x || '').normalize('NFKC').toLowerCase();
  let pal, input, list, items = [], sel = 0;
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const buildPalette = () => {
    pal = document.createElement('dialog'); pal.className = 'palette'; pal.setAttribute('aria-label', '講座内検索');
    pal.innerHTML = '<div class="search-field"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="pal-q" placeholder="困りごと・見出し・道具を検索" aria-label="検索語" autocomplete="off" aria-controls="pal-list"></div><ul class="pal-results" id="pal-list" role="listbox"></ul><div class="pal-foot"><span>↑↓ 選択</span><span>Enter 開く</span><span>Esc 閉じる</span><span style="margin-left:auto">検索対象：移行済みの画面のみ</span></div>';
    body.append(pal);
    input = pal.querySelector('input'); list = pal.querySelector('ul');
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); paint(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); paint(); e.preventDefault(); }
      if (e.key === 'Enter' && items[sel]) { location.href = ROOT + items[sel].u; pal.close(); }
    });
    pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
  };
  const render = () => {
    const q = norm(input.value).trim();
    const terms = q.split(/\s+/).filter(Boolean);
    items = (terms.length ? idx.filter((it) => { const h = norm(it.t + ' ' + it.s + ' ' + (it.x || '')); return terms.every((t) => h.includes(t)); }) : idx.filter((it) => it.k === '画面')).slice(0, 40);
    sel = 0;
    list.innerHTML = items.length ? items.map((it, i) => '<li><a role="option" id="pal-' + i + '" href="' + esc(ROOT + it.u) + '"><span>' + esc(it.t) + '</span><small>' + esc(it.k + '｜' + it.s) + '</small></a></li>').join('') : '<li class="pal-empty">見つかりませんでした。別の言葉（例：「書けない」「CTA」「AI」）で試すか、実践支援ステーションのカテゴリから探してください。</li>';
    paint();
  };
  const paint = () => { list.querySelectorAll('a').forEach((a, i) => { a.setAttribute('aria-selected', String(i === sel)); if (i === sel) { a.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', a.id); } }); };
  const openPalette = () => { if (!pal) buildPalette(); input.value = ''; render(); pal.showModal(); input.focus(); };
  document.querySelectorAll('[data-open-search]').forEach((b) => b.addEventListener('click', openPalette));
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable);
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openPalette(); }
  });

  // ---- テキスト書き出し（共通）
  const download = (name, text) => {
    try {
      const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = name; body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); return true;
    } catch (e) { return false; }
  };

  window.Platform = { COURSE, ROOT, load, save, update, toast, today, demo: () => demoOn, storageOK: () => storageOK, download, esc };
})();
