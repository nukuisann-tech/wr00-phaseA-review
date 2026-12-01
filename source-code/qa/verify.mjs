// フェーズA 自動検証：本文完全性・構造・原本照合・機能・リンク・アクセシビリティ・除外・原本ハッシュ
// 使い方: node verify.mjs http://127.0.0.1:8791/  （phaseA をルートに配信していること）
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PA = path.resolve(HERE, '..');
const BASE = process.argv[2] || 'http://127.0.0.1:8791/';
const DIST = BASE + 'dist/';
const SRC = BASE + 'source/WR-00/';
const results = [];
const rec = (id, name, ok, detail = '') => { results.push({ id, name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}${detail ? ' — ' + String(detail).slice(0, 300) : ''}`); };
const N = (s) => (s || '').normalize('NFKC').replace(/\s+/g, '');
const axeSrc = fs.readFileSync(path.join(HERE, 'node_modules/axe-core/axe.min.js'), 'utf8');

const browser = await chromium.launch();
const newPage = async (vp = { width: 1280, height: 900 }) => {
  const ctx = await browser.newContext({ viewport: vp, locale: 'ja-JP', acceptDownloads: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  return page;
};

// ---------- A. 本文の完全性（原本HTML vs 新UI）
const articleText = async (page, url, isDist) => page.goto(url, { waitUntil: 'load' }).then(() => page.evaluate((isDist) => {
  const a = document.querySelector('article#content').cloneNode(true);
  a.querySelectorAll(isDist ? '[data-platform]' : 'nav.pager').forEach((e) => e.remove());
  const sel = ['h2', 'h3', 'h4', 'p', 'li', 'table', 'tr', 'th', 'td', 'details', 'summary', 'fieldset', 'legend', 'input', 'textarea', 'select', 'button', 'form', 'label', 'blockquote', 'strong', 'a', 'pre', 'section', 'ol', 'ul'];
  const counts = Object.fromEntries(sel.map((s) => [s, a.querySelectorAll(s).length]));
  const tables = [...a.querySelectorAll('table')].map((t) => [...t.rows].map((r) => [...r.cells].map((c) => c.textContent.trim())));
  const ids = [...a.querySelectorAll('[id]')].map((e) => e.id).filter((id) => !/^sec-\d+-\d+$/.test(id));
  const attrs = [...a.querySelectorAll('[data-answer],[data-explanation],[data-field],[data-label],[data-work]')].map((e) => [e.tagName, e.getAttribute('data-answer'), e.getAttribute('data-explanation'), e.getAttribute('data-field'), e.getAttribute('data-label'), e.getAttribute('data-work')].join('|'));
  const hrefs = [...a.querySelectorAll('a[href]')].map((x) => x.textContent.trim());
  return { text: a.textContent, counts, tables, ids, attrs, hrefs };
}, isDist));

const compareArticle = async (id, label, srcUrl, distUrl) => {
  const p = await newPage();
  const s = await articleText(p, srcUrl, false);
  const d = await articleText(p, distUrl, true);
  const ns = N(s.text), nd = N(d.text);
  let diffAt = -1; if (ns !== nd) { for (let i = 0; i < Math.max(ns.length, nd.length); i++) if (ns[i] !== nd[i]) { diffAt = i; break; } }
  rec(id + '-1', `${label}：本文テキスト全文一致（DOM抽出・空白正規化のみ）`, ns === nd, ns === nd ? `${ns.length}文字一致` : `差分位置${diffAt} 原本「${ns.slice(diffAt - 20, diffAt + 30)}」新「${nd.slice(diffAt - 20, diffAt + 30)}」`);
  const cd = Object.keys(s.counts).filter((k) => s.counts[k] !== d.counts[k]);
  rec(id + '-2', `${label}：要素数一致（見出し・段落・表・セル・解答・設問・入力・ボタン等${Object.keys(s.counts).length}種）`, cd.length === 0, cd.length ? cd.map((k) => `${k}:${s.counts[k]}→${d.counts[k]}`).join(', ') : JSON.stringify(s.counts));
  rec(id + '-3', `${label}：表のセル単位一致（${s.tables.length}表）`, JSON.stringify(s.tables) === JSON.stringify(d.tables), `${s.tables.reduce((n, t) => n + t.flat().length, 0)}セル`);
  rec(id + '-4', `${label}：原本ID・演習の正答/解説/保存キー属性の一致`, JSON.stringify(s.ids) === JSON.stringify(d.ids) && JSON.stringify(s.attrs) === JSON.stringify(d.attrs), `id ${s.ids.length}件・属性 ${s.attrs.length}件`);
  await p.context().close();
  return { s, d };
};
const ch = await compareArticle('A1', '第7章', SRC + '01-course/WR-00-07.html', DIST + 'learn/WR-00-07.html');
const lab = await compareArticle('A2', 'コピー比較ラボ', SRC + '03-bonuses/tools/WR-00-copy-lab.html', DIST + 'lab/WR-00-copy-lab.html');

// ---------- A3. MD原稿との照合（MDの各ブロックが新UIの本文に含まれるか）
const md = fs.readFileSync(path.join(PA, 'source/WR-00/01-course/WR-00-07.md'), 'utf8');
const frags = [];
md.split('\n').forEach((line, i) => {
  let t = line.trim(); if (!t || /^\|?\s*-{3,}/.test(t) || /^\|[-\s|:]+\|$/.test(t)) return;
  if (t.startsWith('|')) { t.split('|').map((c) => c.trim()).filter(Boolean).forEach((c) => frags.push({ line: i + 1, t: c })); return; }
  t = t.replace(/^#{1,6}\s+/, '').replace(/^>\s?/, '').replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '');
  frags.push({ line: i + 1, t });
});
const clean = (t) => N(t.replace(/<[^>]+>/g, '').replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
const h1 = await (async () => { const p = await newPage(); await p.goto(DIST + 'learn/WR-00-07.html'); const t = await p.textContent('.chapter-head h1'); await p.context().close(); return N(t); })();
const distCh = N(ch.d.text) + '\u0000' + h1;
const missing = frags.filter((f) => clean(f.t) && !distCh.includes(clean(f.t)));
rec('A3', `第7章：MD原稿${frags.length}ブロックが新UI本文に含まれる`, missing.length === 0, missing.length ? missing.slice(0, 8).map((m) => `L${m.line}:${m.t.slice(0, 40)}`).join(' / ') : 'すべて含有');
fs.mkdirSync(path.join(HERE, 'reports'), { recursive: true });
fs.writeFileSync(path.join(HERE, 'reports/md-missing.json'), JSON.stringify(missing, null, 1));
// HTMLのみに存在する節（差異D1の記録）
const mdHeads = md.split('\n').filter((l) => /^##\s/.test(l)).map((l) => N(l.replace(/^##\s+/, '')));
const htmlOnly = (await (async () => { const p = await newPage(); await p.goto(DIST + 'learn/WR-00-07.html'); const h = await p.$$eval('#content h2', (els) => els.map((e) => e.textContent.trim())); await p.context().close(); return h; })()).filter((h) => !mdHeads.includes(N(h)));
rec('A4', '第7章：HTMLのみに存在する節を特定（差異D1の記録）', true, htmlOnly.join(' / '));

// ---------- B. ステーション・行動管理・ホームのデータ照合
{
  const qh = fs.readFileSync(path.join(PA, 'source/WR-00/03-bonuses/quick-help.md'), 'utf8');
  const qhHtml = fs.readFileSync(path.join(PA, 'source/WR-00/03-bonuses/quick-help.html'), 'utf8').replace(/<[^>]+>/g, '');
  const help = JSON.parse(fs.readFileSync(path.join(PA, 'courses/WR-00/data/help.json'), 'utf8'));
  const p = await newPage(); await p.goto(DIST + 'station/index.html');
  const txt = N(await p.$eval('main', (m) => m.textContent));
  const cards = await p.$$eval('[data-case]', (e) => e.length);
  const bad = help.cases.filter((c) => !qh.includes(c.first_action) || !qh.includes(c.done_when) || !qh.includes('## ' + c.heading) || !txt.includes(N(c.first_action)) || !txt.includes(N(c.done_when)) || !txt.includes(N(c.title)));
  const badHtml = help.cases.filter((c) => !N(qhHtml).includes(N(c.first_action)) || !N(qhHtml).includes(N(c.done_when)));
  rec('B1', `実践支援：逆引き${help.cases.length}ケースを原文（MD）どおり表示（カード${cards}枚）`, bad.length === 0 && cards === 31, bad.map((c) => c.id).join(','));
  rec('B2', '実践支援：31ケースの本文がHTML版 quick-help.html とも一致', badHtml.length === 0, badHtml.length ? 'MDとHTMLで差異: ' + badHtml.map((c) => c.id).join(',') : 'MD・HTMLとも一致');
  const st = JSON.parse(fs.readFileSync(path.join(PA, 'courses/WR-00/data/station.json'), 'utf8'));
  const bi = fs.readFileSync(path.join(PA, 'source/WR-00/03-bonuses/index.md'), 'utf8');
  await p.goto(DIST + 'plan/index.html');
  const ptxt = N(await p.$eval('main', (m) => m.textContent));
  const wBad = st.roadmap.items.filter((w) => !bi.includes('- ' + w.text) || !ptxt.includes(N(w.text)) || !ptxt.includes(N(w.deliverable)));
  const dBad = st.first7.items.filter((d) => !bi.includes('- ' + d.text) || !ptxt.includes(N(d.body)));
  rec('B3', `行動管理：90日ロードマップ${st.roadmap.items.length}週・最初の7日間${st.first7.items.length}日を原文どおり表示`, wBad.length === 0 && dBad.length === 0 && st.roadmap.items.length === 13 && st.first7.items.length === 7, [...wBad.map((w) => 'w' + w.week), ...dBad.map((d) => 'd' + d.day)].join(','));
  const chs = JSON.parse(fs.readFileSync(path.join(PA, 'courses/WR-00/data/chapters.json'), 'utf8'));
  await p.goto(DIST + 'index.html');
  const htxt = N(await p.$eval('main', (m) => m.textContent));
  const lessons = chs.chapters.reduce((n, c) => n + c.lessons.length, 0);
  const cBad = chs.chapters.filter((c) => !htxt.includes(N(c.header.h1)) || !htxt.includes(N(c.deliverable)));
  rec('B4', `学習ホーム：必修${chs.chapters.length}章の実タイトル・完成物・序章・総合実践を表示（レッスン索引${lessons}件）`, cBad.length === 0 && chs.chapters.length === 12 && lessons === 60 && htxt.includes(N(chs.prologue.header.h1)) && htxt.includes(N(chs.capstone.header.h1)), cBad.map((c) => c.no).join(','));
  await p.context().close();
}

// ---------- C. 機能：原本ラボと新UIで同一入力→同一結果
const runCases = async (url) => {
  const p = await newPage(); await p.goto(url);
  const out = [];
  const n = await p.$$eval('[data-copy-case]', (e) => e.length);
  for (let i = 0; i < n; i++) {
    const box = (await p.$$('[data-copy-case]'))[i];
    await box.evaluate((b) => b.querySelector('[data-judge]').click()); // 未選択
    out.push(await box.$eval('[data-case-result]', (r) => r.textContent));
    const opts = await box.$$('input[type=radio]');
    for (let k = 0; k < opts.length; k++) {
      await opts[k].evaluate((x) => x.click());
      await box.evaluate((b) => b.querySelector('[data-judge]').click());
      out.push(await box.evaluate((b) => b.querySelector('[data-case-result]').textContent + '|open=' + b.querySelector('[data-case-detail]').open));
    }
    await box.evaluate((b) => b.querySelector('[data-reset-case]').click());
    out.push(await box.evaluate((b) => [b.querySelectorAll('input:checked').length, b.querySelector('[data-case-result]').hidden, b.querySelector('[data-case-detail]').open].join(',')));
  }
  const errs = p.errors; await p.context().close(); return { out, errs };
};
for (const [id, s, d] of [['C1', '03-bonuses/tools/WR-00-copy-lab.html', 'lab/WR-00-copy-lab.html'], ['C2', '01-course/WR-00-07.html', 'learn/WR-00-07.html']]) {
  const a = await runCases(SRC + s), b = await runCases(DIST + d);
  rec(id, `${d}：コピー比較ケースの判定・診断展開・再挑戦（全選択肢＋未選択）が原本と同一`, JSON.stringify(a.out) === JSON.stringify(b.out) && b.errs.length === 0, `${b.out.length}操作 / errors ${b.errs.join(';')}`);
}
const metricCases = [
  { name: '初期値', v: null },
  { name: '分母0', v: { 'a-views': '0', 'a-clicks': '0', 'a-orders': '0', 'b-views': '100', 'b-clicks': '0', 'b-orders': '0', 'metric-price': '4980' } },
  { name: 'クリック>表示（不正）', v: { 'a-views': '10', 'a-clicks': '20', 'a-orders': '1', 'b-views': '100', 'b-clicks': '10', 'b-orders': '1', 'metric-price': '100' } },
  { name: '空欄', v: { 'a-views': '', 'a-clicks': '5', 'a-orders': '1', 'b-views': '100', 'b-clicks': '10', 'b-orders': '1', 'metric-price': '100' } },
  { name: '上限境界', v: { 'a-views': '1000000000', 'a-clicks': '1000000000', 'a-orders': '1000000000', 'b-views': '1', 'b-clicks': '1', 'b-orders': '1', 'metric-price': '100000000' } },
  { name: '小数（不正）', v: { 'a-views': '10.5', 'a-clicks': '1', 'a-orders': '0', 'b-views': '10', 'b-clicks': '1', 'b-orders': '0', 'metric-price': '100' } },
  { name: '逆転', v: { 'a-views': '2000', 'a-clicks': '120', 'a-orders': '12', 'b-views': '2000', 'b-clicks': '200', 'b-orders': '8', 'metric-price': '4980' } },
];
const runMetric = async (url) => {
  const p = await newPage(); await p.goto(url); const out = [];
  for (const m of metricCases) {
    if (m.v) for (const [k, v] of Object.entries(m.v)) await p.fill('#' + k, v);
    await p.evaluate(() => document.querySelector('#metric-form button[type=submit]').click());
    out.push(m.name + ':' + await p.evaluate(() => ['metric-status', 'metric-insight', ...['a', 'b'].flatMap((v) => ['ctr', 'cvr', 'overall', 'revenue'].map((k) => `result-${v}-${k}`))].map((id) => document.getElementById(id).textContent).join('|')));
  }
  await p.evaluate(() => document.querySelector('#metric-form button[type=reset]').click()); await p.waitForTimeout(50);
  out.push('reset:' + await p.evaluate(() => document.getElementById('a-views').value + '|' + document.getElementById('result-a-ctr').textContent));
  const errs = p.errors; await p.context().close(); return { out, errs };
};
for (const [id, s, d] of [['C3', '03-bonuses/tools/WR-00-copy-lab.html', 'lab/WR-00-copy-lab.html'], ['C4', '01-course/WR-00-07.html', 'learn/WR-00-07.html']]) {
  const a = await runMetric(SRC + s), b = await runMetric(DIST + d);
  const nanBad = b.out.some((x) => /NaN|Infinity/.test(x));
  rec(id, `${d}：A/B比較（初期値・分母0・不正・空欄・上限・小数・逆転・リセット）が原本と同一、NaN/Infinityなし`, JSON.stringify(a.out) === JSON.stringify(b.out) && !nanBad && b.errs.length === 0, b.out.slice(0, 2).join(' / '));
}
// 設計ワーク：保存→再読込→書き出し→消去
{
  const p = await newPage(); const url = DIST + 'lab/WR-00-copy-lab.html'; await p.goto(url);
  const fields = await p.$$eval('[data-work] [data-field]', (e) => e.map((f) => f.id));
  for (const [i, f] of fields.entries()) await p.fill('#' + f, `テスト入力${i + 1}\n二行目`);
  await p.click('[data-work] [data-save]');
  const st1 = await p.textContent('[data-work] [data-status]');
  await p.reload();
  const restored = await p.$$eval('[data-work] [data-field]', (e) => e.map((f) => f.value));
  const okRestore = restored.every((v, i) => v === `テスト入力${i + 1}\n二行目`);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-work] [data-export]')]);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  const labels = await p.$$eval('[data-work] [data-field]', (e) => e.map((f) => f.dataset.label));
  const expect = '﻿' + labels.map((l, i) => l + '\n' + `テスト入力${i + 1}\n二行目`).join('\n\n');
  // 第7章本文側のワークも同じ保存キー（WR-00:WR-00-copy-work）を共有していることを確認
  await p.goto(DIST + 'learn/WR-00-07.html');
  const shared = await p.$$eval('[data-work] [data-field]', (e) => e.map((f) => f.value));
  p.once('dialog', (d) => d.accept());
  await p.click('[data-work] [data-clear]');
  const cleared = await p.$$eval('[data-work] [data-field]', (e) => e.every((f) => f.value === ''));
  const keyGone = await p.evaluate(() => localStorage.getItem('WR-00:WR-00-copy-work') === null);
  rec('C5', '設計ワーク：保存→再読込で復元→TXT書き出し内容一致→確認付き消去（本文側と保存キー共有）', st1.includes('保存しました') && okRestore && txt === expect && shared.every((v, i) => v === restored[i]) && cleared && keyGone, `${fields.length}欄 / ${dl.suggestedFilename()} / ${txt.length}文字`);
  await p.context().close();
}
// 理解度チェック（第7章）
{
  const run = async (url) => {
    const p = await newPage(); await p.goto(url); const out = [];
    const ans = await p.$$eval('#quiz-form fieldset', (fs) => fs.map((f) => f.dataset.answer));
    const pat = { all: ans, part: ans.map((a, i) => (i < 2 ? a : a === 'a' ? 'b' : 'a')), none: [] };
    for (const [k, sel] of Object.entries(pat)) {
      await p.evaluate(() => document.querySelector('#quiz-form button[type=reset]').click());
      for (const [i, v] of sel.entries()) await p.evaluate(([i, v]) => document.querySelector(`#quiz-form input[name=q${i + 1}][value=${v}]`).click(), [i, v]);
      await p.evaluate(() => document.querySelector('#quiz-form button[type=submit]').click());
      out.push(k + ':' + await p.evaluate(() => document.getElementById('quiz-result').textContent + [...document.querySelectorAll('[data-feedback]')].map((f) => f.textContent).join('|')));
    }
    await p.evaluate(() => document.querySelector('#quiz-form button[type=reset]').click());
    out.push('reset:' + await p.evaluate(() => document.getElementById('quiz-result').textContent + [...document.querySelectorAll('[data-feedback]')].map((f) => f.hidden).join()));
    const e = p.errors; await p.context().close(); return { out, e };
  };
  const a = await run(SRC + '01-course/WR-00-07.html'), b = await run(DIST + 'learn/WR-00-07.html');
  rec('C6', '第7章 理解度チェック：全問正解・一部正解・未回答・やり直しが原本と同一', JSON.stringify(a.out) === JSON.stringify(b.out) && b.e.length === 0, b.out[0].slice(0, 60));
}
// 母艦の新機能：レッスン完了・読了位置・ホーム反映
{
  const p = await newPage(); await p.goto(DIST + 'learn/WR-00-07.html');
  await p.click('[data-toggle-lesson="WR-00-07-01"]');
  await p.evaluate(() => document.getElementById('sec-4').scrollIntoView()); await p.mouse.wheel(0, 300); await p.waitForTimeout(1200);
  await p.reload();
  const pressed = await p.getAttribute('[data-toggle-lesson="WR-00-07-01"]', 'aria-pressed');
  const hint = await p.isVisible('[data-resume-hint]');
  const hintText = await p.textContent('[data-resume-text]');
  await p.goto(DIST + 'index.html');
  const done = await p.textContent('[data-lessons-done]');
  const where = await p.textContent('[data-resume-where]');
  await p.click('[data-resume-link]'); await p.waitForTimeout(400);
  const y = await p.evaluate(() => document.getElementById('sec-4').getBoundingClientRect().top);
  rec('C7', 'レッスン完了の保存・再読込で維持／読了位置の保存→ホーム「前回の続き」→続きの位置へ移動', pressed === 'true' && hint && /WR-00-07-03/.test(hintText) && done === '1' && /WR-00-07-03/.test(where) && y < 400, `完了=${pressed} / ホーム完了数=${done} / 前回=${where} / 再開後のsec-4位置=${Math.round(y)}px`);
  // 集中モード・一括展開
  await p.goto(DIST + 'learn/WR-00-07.html');
  await p.click('[data-expand-all]');
  const allOpen = await p.$$eval('#content details', (d) => d.every((x) => x.open));
  await p.click('[data-focus-toggle]');
  const focus = await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none');
  rec('C8', '長文教材：解答・補足を全件展開（折りたたみ内も全文閲覧可）／集中モード', allOpen && focus, `details全件open=${allOpen}`);
  await p.context().close();
}
// ステーション検索
{
  const p = await newPage(); await p.goto(DIST + 'station/index.html');
  const vis = () => p.$$eval('[data-case]', (e) => e.filter((x) => !x.hidden).length);
  await p.fill('#case-q', 'AI'); const ai = await vis();
  await p.fill('#case-q', 'ｚｚｚ存在しない語'); const none = await vis(); const emptyShown = await p.isVisible('[data-empty]');
  await p.click('[data-empty] [data-clear-filters]'); const all = await vis();
  await p.click('[data-cat-filter="執筆"]'); const cat = await vis();
  await p.click('[data-min-filter="10"]'); const catMin = await vis();
  await p.click('[data-cat-filter=""]'); const min10 = await vis();
  const marks = await (async () => { await p.click('[data-min-filter="0"]'); await p.fill('#case-q', 'ブリーフ'); return p.$$eval('mark', (m) => m.length); })();
  const H = JSON.parse(fs.readFileSync(path.join(PA, 'courses/WR-00/data/help.json'), 'utf8')).cases;
  const exp = { ai: H.filter((c) => N([c.title, c.category, c.first_action, c.done_when, c.tool_raw].join(' ')).toLowerCase().includes('ai')).length, cat: H.filter((c) => c.category === '執筆').length, min10: H.filter((c) => c.minutes <= 10).length, catMin: H.filter((c) => c.category === '執筆' && c.minutes <= 10).length };
  rec('C9', '実践支援：検索・カテゴリ・時間の絞り込み・該当なし表示・クリア・強調表示（件数は原文データから算出した期待値と照合）', ai === exp.ai && none === 0 && emptyShown && all === 31 && cat === exp.cat && min10 === exp.min10 && catMin === exp.catMin && marks > 0, `期待 ${JSON.stringify(exp)} / AI=${ai} / 執筆かつ10分以内=${catMin} / 該当なし=${none}(空状態${emptyShown}) / 全件=${all} / 執筆=${cat} / 10分以内=${min10} / 強調=${marks}`);
  await p.context().close();
}
// 行動管理
{
  const p = await newPage(); await p.goto(DIST + 'plan/index.html');
  await p.click('[data-start-today]');
  const dayTxt = await p.textContent('[data-day-num]');
  const tasks = await p.textContent('[data-today-tasks]');
  await p.check('[data-today-tasks] input[data-check="d1"]');
  await p.fill('#resume-memo', '次は第7章07-02から'); await p.waitForTimeout(800);
  await p.reload();
  const kept = await p.isChecked('.wchecks input[data-check="d1"]');
  const memo = await p.inputValue('#resume-memo');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export]')]);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  await p.goto(DIST + 'index.html');
  const homeNext = await p.textContent('[data-next-eyebrow]');
  await p.goto(DIST + 'plan/index.html');
  await p.click('[data-reset]'); const confirmShown = await p.isVisible('[data-confirm]');
  await p.click('[data-confirm-no]'); const stillMemo = await p.inputValue('#resume-memo');
  await p.click('[data-reset]'); await p.click('[data-confirm-yes]');
  const after = await p.evaluate(() => ({ memo: document.getElementById('resume-memo').value, start: !document.querySelector('[data-no-start]').hidden, checked: document.querySelectorAll('[data-check]:checked').length }));
  // 不正：日付未選択で「この日付で始める」
  await p.click('[data-start-set]'); const stillNoStart = await p.isVisible('[data-no-start]');
  rec('C10', '行動管理：今日から開始→1日目のタスク→チェック・メモの保存と再読込→TXT書き出し→ホームの次の一歩→確認付きリセット→未入力の開始日を拒否', dayTxt === '1日目' && tasks.includes('序章と受講前ワーク') && kept && memo === '次は第7章07-02から' && txt.includes('[x] 1日目') && txt.includes('次は第7章07-02から') && /1日目/.test(homeNext) && confirmShown && stillMemo && after.memo === '' && after.start && after.checked === 0 && stillNoStart, `day=${dayTxt} / 次の一歩=${homeNext} / TXT ${txt.length}文字`);
  await p.context().close();
}
// 検索パレット
{
  const p = await newPage(); await p.goto(DIST + 'index.html');
  await p.keyboard.press('/'); const open = await p.isVisible('dialog.palette');
  await p.keyboard.type('CTA'); const n = await p.$$eval('.pal-results a', (a) => a.length);
  await Promise.all([p.waitForURL((u) => !u.href.endsWith('/index.html'), { timeout: 5000 }).catch(() => {}), p.keyboard.press('Enter')]); await p.waitForLoadState('load');
  const url = p.url();
  await p.keyboard.press('Control+k'); await p.keyboard.type('存在しないqqq'); const empty = await p.isVisible('.pal-empty');
  rec('C11', '検索パレット：/ で開く→「CTA」で結果→Enterで移動→Ctrl+K→該当なし表示', open && n > 0 && /WR-00-07|station/.test(url) && empty, `結果${n}件 → ${url.replace(DIST, '')}`);
  await p.context().close();
}
// デモ表示は実記録に書き込まない
{
  const p = await newPage(); await p.goto(DIST + 'index.html');
  await p.click('[data-demo-on]'); await p.waitForLoadState('load');
  const banner = await p.isVisible('.demo-banner'); const done = await p.textContent('[data-lessons-done]');
  await p.goto(DIST + 'learn/WR-00-07.html'); await p.click('[data-toggle-lesson="WR-00-07-05"]');
  const stored = await p.evaluate(() => localStorage.getItem('WR-00:platform:v1'));
  await p.click('.demo-banner button'); await p.waitForLoadState('load');
  const doneAfter = await p.evaluate(() => document.querySelector('[data-lesson-summary]').textContent);
  rec('C12', 'デモ表示：常にデモと明示、架空記録は実記録へ保存しない、終了で実記録に戻る', banner && done === '32' && !(stored || '').includes('WR-00-07-05') && /0 完了/.test(doneAfter), `デモ完了数=${done} / 終了後=${doneAfter}`);
  await p.context().close();
}

// ---------- D. 表示（はみ出し）・キーボード・アクセシビリティ
const ROUTES = ['index.html', 'learn/WR-00-07.html', 'lab/WR-00-copy-lab.html', 'station/index.html', 'plan/index.html', 'system.html', 'unmigrated.html'];
{
  const bad = [];
  for (const w of [390, 768, 1440]) {
    const p = await newPage({ width: w, height: 900 });
    for (const r of ROUTES) { await p.goto(DIST + r); const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) bad.push(`${r}@${w}:${o}px`); }
    await p.context().close();
  }
  // 200%ズーム相当（1280px幅の端末で拡大＝640px CSS幅）
  const p = await newPage({ width: 640, height: 450 });
  for (const r of ROUTES) { await p.goto(DIST + r); const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) bad.push(`${r}@640(200%):${o}px`); }
  await p.context().close();
  rec('D1', `横はみ出しなし（${ROUTES.length}画面 × 390/768/1440px ＋ 200%ズーム相当）`, bad.length === 0, bad.join(', ') || '全件OK');
}
{
  const bad = []; let total = 0;
  const p = await newPage();
  for (const r of ROUTES.slice(0, 5)) {
    await p.goto(DIST + r);
    for (let i = 0; i < 25; i++) {
      await p.keyboard.press('Tab');
      const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { tag: e.tagName, txt: (e.textContent || e.value || '').trim().slice(0, 20), outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2, visible: r.width > 0 && r.height > 0 }; });
      if (!f) continue; total++;
      if (!f.outline || !f.visible) bad.push(`${r}:${f.tag}「${f.txt}」`);
    }
  }
  await p.context().close();
  rec('D2', `キーボード：Tab移動でフォーカス表示（5画面×25回、${total}要素）`, bad.length === 0, bad.slice(0, 6).join(', '));
}
{
  const out = [];
  for (const r of ROUTES) {
    const p = await newPage(); await p.goto(DIST + r);
    await p.addScriptTag({ content: axeSrc });
    const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes[0] && x.nodes[0].target.join(' ') })));
    out.push({ r, v }); await p.context().close();
  }
  fs.writeFileSync(path.join(HERE, 'reports/axe.json'), JSON.stringify(out, null, 1));
  const serious = out.flatMap((o) => o.v.filter((x) => ['serious', 'critical'].includes(x.impact)).map((x) => `${o.r}:${x.id}(${x.n})`));
  const minor = out.flatMap((o) => o.v.filter((x) => !['serious', 'critical'].includes(x.impact)).map((x) => `${o.r}:${x.id}(${x.n})`));
  rec('D3', 'axe-core（WCAG 2.2 AA 自動検査）重大・深刻な違反なし', serious.length === 0, (serious.join(', ') || '重大なし') + (minor.length ? ' / 軽微: ' + minor.join(', ') : ''));
}

// ---------- E. リンク・除外・原本ハッシュ
{
  const broken = [];
  const files = fs.readdirSync(path.join(PA, 'dist'), { recursive: true }).filter((f) => f.endsWith('.html'));
  for (const f of files) {
    const html = fs.readFileSync(path.join(PA, 'dist', f), 'utf8');
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      const h = m[1]; if (/^(https?:|mailto:)/.test(h)) continue;
      if (h.startsWith('#')) { if (h.length > 1 && !ids.has(h.slice(1)) && !/^#(case|week|day)-/.test(h)) broken.push(`${f}:${h}`); continue; }
      const [p0, hash] = h.split('#'); const target = path.normalize(path.join(path.dirname(path.join(PA, 'dist', f)), p0.split('?')[0]));
      if (!fs.existsSync(target)) { broken.push(`${f}:${h}`); continue; }
      if (hash && target.endsWith('.html')) { const t = fs.readFileSync(target, 'utf8'); if (!t.includes(`id="${hash}"`) && !/^(case|week|day)-/.test(hash)) broken.push(`${f}:${h}`); }
    }
  }
  // case-XX / week-N / day-N のアンカー実在確認
  const st = fs.readFileSync(path.join(PA, 'dist/station/index.html'), 'utf8'); const pl = fs.readFileSync(path.join(PA, 'dist/plan/index.html'), 'utf8');
  for (let i = 1; i <= 31; i++) if (!st.includes(`id="case-${String(i).padStart(2, '0')}"`)) broken.push('case-' + i);
  for (let i = 1; i <= 13; i++) if (!pl.includes(`id="week-${i}"`)) broken.push('week-' + i);
  for (let i = 1; i <= 7; i++) if (!pl.includes(`id="day-${i}"`)) broken.push('day-' + i);
  rec('E1', `リンク切れなし（dist内HTML ${files.length}件の全href・ページ内アンカー）`, broken.length === 0, broken.slice(0, 10).join(', ') || '全件OK');
  const all = fs.readdirSync(path.join(PA, 'dist'), { recursive: true });
  const leaked = all.filter((f) => /02-sales|05-quality|manifest\.json|\.zip$/.test(f));
  const text = all.filter((f) => /\.(html|js|json|css|md)$/.test(f)).map((f) => fs.readFileSync(path.join(PA, 'dist', f), 'utf8')).join('\n');
  const words = ['79,800', '79800', '02-sales', '05-quality', 'claim-ledger', 'release-config', 'headquarters-report'].filter((w) => text.includes(w));
  rec('E2', '内部資料（02-sales・05-quality・manifest・ZIP・価格案）を公開物に含まない', leaked.length === 0 && words.length === 0, [...leaked, ...words].join(', ') || 'なし');
  const ledger = fs.readFileSync(path.join(PA, 'source-sha256.txt'), 'utf8').trim().split('\n');
  const changed = ledger.filter((l) => { const [h, f] = l.split(/\s+/); return crypto.createHash('sha256').update(fs.readFileSync(path.join(PA, 'source', f))).digest('hex') !== h; });
  rec('E3', `原本${ledger.length}ファイルのSHA-256が固定時と一致（原本無改変）`, changed.length === 0, changed.join(', ') || '全件一致');
}

await browser.close();
const pass = results.filter((r) => r.ok).length;
fs.writeFileSync(path.join(HERE, 'reports/test-results.json'), JSON.stringify({ run_at: new Date().toISOString(), base: BASE, pass, total: results.length, results }, null, 1));
console.log(`\n${pass}/${results.length} PASS`);
process.exit(pass === results.length ? 0 : 1);
