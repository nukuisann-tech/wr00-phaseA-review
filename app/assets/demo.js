// デモ表示用の架空の学習記録（画面確認専用）。「デモを表示」を押した時だけ使われ、実際の記録とは別領域で扱う。
(() => {
  'use strict';
  const d = new Date();
  const iso = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const ago = (n) => { const x = new Date(d); x.setDate(x.getDate() - n); return iso(x); };
  const lessons = {};
  for (let ch = 1; ch <= 6; ch++) for (let l = 1; l <= 5; l++) lessons['WR-00-' + String(ch).padStart(2, '0') + '-0' + l] = true;
  lessons['WR-00-07-01'] = true; lessons['WR-00-07-02'] = true;
  const checks = {};
  for (let w = 1; w <= 3; w++) { checks['w' + w + '-d'] = true; checks['w' + w + '-e'] = true; }
  for (let i = 1; i <= 7; i++) checks['d' + i] = true;
  checks['w4-d'] = false;
  window.__DEMO__ = {
    lessons,
    last: { route: 'learn/WR-00-07.html', title: '第7章｜コピーライティング', lesson: 'WR-00-07-03', section: 'キャッチコピーと見出し', anchor: 'sec-4', pct: 0.41, at: Date.now() - 1000 * 60 * 60 * 20 },
    visits: [ago(0), ago(1), ago(2), ago(4), ago(5), ago(8), ago(9)],
    lab: { copy: { 0: 'match', 1: 'match', 2: 'other' } },
    plan: { start: ago(23), checks, memo: '第7章 07-03 の「実践03｜一つの訴求からコピーを八案作る」から再開。訴求Aで8案。' },
  };
})();
