// 未移行ページ：開こうとした原本パスを表示する（表示はテキストとして扱う）
(() => {
  'use strict';
  const p = new URLSearchParams(location.search).get('p');
  const el = document.querySelector('[data-un-path]');
  if (p && el) el.textContent = p;
})();
