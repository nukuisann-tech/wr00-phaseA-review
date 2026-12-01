// 原本（読み取り専用）から講座データを抽出する。文章は一切書き換えず、原文の文字列と抽出元（ファイル・行・SHA-256）を保持する。
// 使い方: node build/extract.mjs courses/WR-00
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const courseDir = path.resolve(ROOT, process.argv[2] || 'courses/WR-00');
const cfg = JSON.parse(fs.readFileSync(path.join(courseDir, 'course.config.json'), 'utf8'));
const SRC = path.join(ROOT, cfg.source_root);
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.join(SRC, p))).digest('hex');
const ref = (p, lines) => ({ path: p, sha256: sha(p), ...(lines ? { lines } : {}) });
const out = {};

// ---- 講座メタ（manifest）
const manifest = JSON.parse(read('manifest.json'));
out.course = { course_id: manifest.course_id, title: manifest.title, version: manifest.version, status: manifest.status, source: ref('manifest.json') };

// ---- 章（skill-map.md の表）とレッスン索引
const sm = read(cfg.pages.home.skill_map).split('\n');
const chapters = [];
sm.forEach((line, i) => {
  const m = line.match(/^\|\[第(\d+)章 ([^\]]+)\]\(([^)]+)\)\|([^|]*)\|([^|]*)\|\[([^\]]+)\]\(([^)]+)\)\|$/);
  if (m) chapters.push({ no: Number(m[1]), title: m[2], href: path.posix.join('01-course', m[3]), deliverable: m[4], pass: m[5], tool_label: m[6], tool: path.posix.normalize(path.posix.join('01-course', m[7])), source_line: i + 1, lessons: [] });
});
let cur = null;
sm.forEach((line, i) => {
  const h = line.match(/^### 第(\d+)章｜(.+)$/);
  if (h) { cur = chapters.find((c) => c.no === Number(h[1])); return; }
  const l = line.match(/^- (WR-00-\d\d-\d\d)：(.+)$/);
  if (l && cur) cur.lessons.push({ lesson_id: l[1], title: l[2], source_line: i + 1 });
});
const routeLine = sm.findIndex((l) => l.startsWith('**必修**'));
// 各章HTMLの見出し（h1）と副題（header p）
const headerOf = (p) => {
  const s = read(p);
  const h1 = (s.match(/<header>[\s\S]*?<h1>([^<]*)<\/h1>/) || [])[1] || '';
  const sub = (s.match(/<header>[\s\S]*?<\/h1><p>([^<]*)<\/p>/) || [])[1] || '';
  return { h1, sub };
};
for (const c of chapters) Object.assign(c, { header: headerOf(c.href) });
const prologue = { no: 0, href: '01-course/WR-00-00.html', header: headerOf('01-course/WR-00-00.html') };
const capstone = { href: '01-course/capstone/index.html', header: headerOf('01-course/capstone/index.html') };
out.chapters = { route_note: sm[routeLine], route_note_line: routeLine + 1, prologue, chapters, capstone, source: ref(cfg.pages.home.skill_map) };

// ---- 逆引き31ケース（quick-help.md）
const qh = read(cfg.pages.station.cases).split('\n');
const cases = [];
qh.forEach((line, i) => {
  const m = line.match(/^## (\d\d)｜(.+)（(.+)・(\d+)分）$/);
  if (m) { cases.push({ id: m[1], title: m[2], category: m[3], minutes: Number(m[4]), heading: line.slice(3), line: i + 1 }); return; }
  const c = cases[cases.length - 1];
  if (!c) return;
  const f = line.match(/^(最初の行動|終了条件|対応ツール)：(.*)$/);
  if (f) {
    const key = { 最初の行動: 'first_action', 終了条件: 'done_when', 対応ツール: 'tool_raw' }[f[1]];
    c[key] = f[2];
    if (key === 'tool_raw') {
      const [tool, chap] = f[2].split('／');
      c.tool = path.posix.join('03-bonuses', tool);
      c.chapter_label = chap;
      const n = (chap || '').match(/第(\d+)章/);
      c.chapter_no = n ? Number(n[1]) : null;
    }
  }
});
const qhIntro = qh[2];
out.help = { title: qh[0].replace(/^# /, ''), intro: qhIntro, cases, source: ref(cfg.pages.station.cases), source_html: ref(cfg.pages.station.cases_html) };

// ---- 実践支援ステーション目次・7日・90日・特典一覧（03-bonuses/index.md）
const bi = read(cfg.pages.station.bonus_index).split('\n');
const section = (title) => {
  const s = bi.findIndex((l) => l === '## ' + title);
  const items = [];
  const paras = [];
  for (let i = s + 1; i < bi.length && !bi[i].startsWith('## '); i++) {
    if (bi[i].startsWith('- ')) items.push({ text: bi[i].slice(2), line: i + 1 });
    else if (bi[i].trim()) paras.push({ text: bi[i], line: i + 1 });
  }
  return { title, items, paras, line: s + 1 };
};
const entrances = section('入口の選び方');
entrances.items.forEach((it) => {
  const m = it.text.match(/^(.+?)：(.+)（([^（）]+)）$/);
  if (m) Object.assign(it, { label: m[1], body: m[2], target: path.posix.join('03-bonuses', m[3]) });
});
const first7 = section('最初の7日間');
first7.items.forEach((it) => { const m = it.text.match(/^(\d+)日目：(.+)$/); if (m) Object.assign(it, { day: Number(m[1]), body: m[2] }); });
const roadmap = section('90日間の自走ロードマップ');
roadmap.items.forEach((it) => {
  const m = it.text.match(/^第(\d+)週（(\d+)〜(\d+)日）：(.+?)。成果物：(.+?)。終了条件：(.+?)。復習：(.+)$/);
  if (m) Object.assign(it, { week: Number(m[1]), from: Number(m[2]), to: Number(m[3]), theme: m[4], deliverable: m[5], done_when: m[6], review: m[7] });
});
const excel = section('Excelの使用条件');
const bonusList = section('既存の特典一覧');
bonusList.items.forEach((it) => {
  const m = it.text.match(/^(.+?)｜(.+?)：(.+?)／(.+)$/);
  if (m) Object.assign(it, { group: m[1], label: m[2], tool: path.posix.join('03-bonuses', m[3]), worksheet: path.posix.join('03-bonuses', m[4]) });
});
out.station = { title: bi[0].replace(/^# /, ''), intro: bi[2], intro_line: 3, entrances, first7, roadmap, excel, bonus_list: bonusList, source: ref(cfg.pages.station.bonus_index) };

// ---- 原本HTMLページ（本文 article を無加工で切り出す）
const pageOf = (p) => {
  const s = read(p);
  const head = headerOf(p);
  const a0 = s.indexOf('<article id="content">') + '<article id="content">'.length;
  const pagerAt = s.indexOf('<nav class="pager"', a0);
  const a1 = s.indexOf('</article>', a0);
  const body = s.slice(a0, pagerAt > -1 && pagerAt < a1 ? pagerAt : a1);
  const pager = pagerAt > -1 && pagerAt < a1 ? s.slice(pagerAt, a1) : '';
  const pagerLinks = [...pager.matchAll(/<a( download)? href="([^"]+)">([^<]*)<\/a>/g)].map((m) => ({ href: path.posix.normalize(path.posix.join(path.posix.dirname(p), m[2])), text: m[3], download: !!m[1] }));
  const toc = [...s.matchAll(/<nav aria-label="章内目次">([\s\S]*?)<\/nav>/g)].flatMap((m) => [...m[1].matchAll(/<a href="#([^"]+)">([^<]*)<\/a>/g)].map((x) => ({ id: x[1], text: x[2] })));
  const scripts = [...s.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map((m) => m[0]);
  const footer = (s.match(/<footer>([\s\S]*?)<\/footer>/) || [])[1] || '';
  return { path: p, header: head, article_html: body, pager_links: pagerLinks, toc, scripts, footer, source: ref(p) };
};
out.chapterPage = pageOf(cfg.pages.chapter.source);
out.labPage = pageOf(cfg.pages.lab.source);

const dataDir = path.join(courseDir, 'data');
fs.mkdirSync(dataDir, { recursive: true });
for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(dataDir, k + '.json'), JSON.stringify(v, null, 1));
console.log(JSON.stringify({ chapters: chapters.length, lessons: chapters.reduce((n, c) => n + c.lessons.length, 0), cases: cases.length, first7: first7.items.length, weeks: roadmap.items.filter((w) => w.week).length, bonus: bonusList.items.length, entrances: entrances.items.length, chapter_article_chars: out.chapterPage.article_html.length, lab_article_chars: out.labPage.article_html.length, chapter_scripts: out.chapterPage.scripts.length, lab_scripts: out.labPage.scripts.length }));
