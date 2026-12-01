// 講座データ + 母艦テンプレート → dist/ 静的サイトを生成する（冪等。dist は毎回作り直す）
// 使い方: node build/render.mjs courses/WR-00
// 原則: 原本の本文（article）は文字を変えない。追加するUIは data-platform 属性を付け、検証時に除外できるようにする。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const courseDir = path.resolve(ROOT, process.argv[2] || 'courses/WR-00');
const cfg = JSON.parse(fs.readFileSync(path.join(courseDir, 'course.config.json'), 'utf8'));
const theme = JSON.parse(fs.readFileSync(path.join(courseDir, cfg.theme), 'utf8'));
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'platform/tokens/base.json'), 'utf8'));
const D = Object.fromEntries(fs.readdirSync(path.join(courseDir, 'data')).map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(courseDir, 'data', f), 'utf8'))]));
const SRC = path.join(ROOT, cfg.source_root);
const DIST = path.join(ROOT, 'dist');
const BUILD_TIME = new Date().toISOString().slice(0, 10);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const write = (rel, s) => { const f = path.join(DIST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rootOf = (route) => '../'.repeat(route.split('/').length - 1) || './';
const COURSE = D.course.course_id;

// ---------- tokens.css
const c = theme.color;
const tokens = `:root{
--ink:${c.ink};--paper:${c.paper};--white:${c.white};--accent:${c.accent};--gold:${c.gold};--muted:${c.muted};--line:${c.line};--focus:${c.focus};
--accent-soft:color-mix(in srgb,${c.accent} 10%,${c.white});--gold-soft:color-mix(in srgb,${c.gold} 9%,${c.white});--line-soft:color-mix(in srgb,${c.line} 70%,${c.white});
${Object.entries(base.semantic).map(([k, v]) => `--${k}:var(--${v});`).join('')}
${Object.entries(base.space).map(([k, v]) => `--s-${k}:${v};`).join('')}
${Object.entries(base.radius).map(([k, v]) => `--r-${k}:${v};`).join('')}
--font:${base.font.family};--reading:${base.font.reading};--reading-mobile:${base.font.reading_mobile};--reading-leading:${base.font.reading_leading};--ui:${base.font.ui};--note:${base.font.note};
--h1:${base.font.h1};--h2:${base.font.h2};--h3:${base.font.h3};--h4:${base.font.h4};
--sidebar:${base.layout.sidebar};--reading-w:${base.layout.reading};--toc:${base.layout.toc};--content-max:${base.layout.content_max};--topbar:${base.layout.topbar};--tabbar:${base.layout.tabbar};
}
`;
write('assets/tokens.css', tokens);
for (const f of ['css/platform.css', 'js/core.js', 'js/home.js', 'js/reader.js', 'js/lab.js', 'js/station.js', 'js/plan.js', 'js/demo.js', 'js/unmigrated.js']) {
  write('assets/' + path.basename(f), fs.readFileSync(path.join(ROOT, 'platform', f)));
}
// 原本の共通スクリプトは無加工で同梱（第7章が参照）
write('assets/course/scripts.js', fs.readFileSync(path.join(SRC, '04-assets/scripts.js')));
for (const [src, dst] of Object.entries(cfg.files)) write(dst, fs.readFileSync(path.join(SRC, src)));

// ---------- リンク解決（原本パス → 新ルート／ファイル／未移行ページ）
const resolveSrc = (srcPath, fromRoute) => {
  const [p, hash] = srcPath.split('#');
  const r = rootOf(fromRoute);
  if (cfg.migrated[p]) return { href: r + cfg.migrated[p] + (hash ? '#' + hash : ''), migrated: true };
  if (cfg.files[p]) return { href: r + cfg.files[p], migrated: true, file: true };
  return { href: r + 'unmigrated.html?p=' + encodeURIComponent(p), migrated: false };
};
const rewriteLinks = (html, srcFile, fromRoute) => html.replace(/href="([^"#][^"]*)"/g, (m, href) => {
  if (/^(https?:|mailto:|tel:)/.test(href)) return m;
  const abs = path.posix.normalize(path.posix.join(path.posix.dirname(srcFile), href));
  const res = resolveSrc(abs, fromRoute);
  return `href="${res.href}"` + (res.migrated ? '' : ' data-unmigrated=""');
});

// ---------- アイコン（自作の単純な線画）
const I = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/>',
  lab: '<path d="M9 3h6"/><path d="M10 3v6l-5 9.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/><path d="M12 17.2v.1"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="m9 15 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sys: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

const NAV = [
  { key: 'home', label: 'ホーム', route: 'index.html', icon: 'home' },
  { key: 'learn', label: '学ぶ', full: '長文教材（第7章）', route: cfg.pages.chapter.route, icon: 'book' },
  { key: 'lab', label: '演習', full: '演習ラボ', route: cfg.pages.lab.route, icon: 'lab' },
  { key: 'station', label: '支援', full: '実践支援ステーション', route: 'station/index.html', icon: 'help' },
  { key: 'plan', label: '行動', full: '行動管理', route: 'plan/index.html', icon: 'plan' },
];

// ---------- 共通シェル
const shell = ({ route, title, active, crumbs = [], main, data = null, scripts = [], track = true, bodyClass = '' }) => {
  const r = rootOf(route);
  const navLinks = NAV.map((n) => `<a class="nav-item" href="${r}${n.route}"${n.key === active ? ' aria-current="page"' : ''}>${icon(n.icon)}<span>${esc(n.full || n.label)}</span></a>`).join('');
  const tabs = NAV.map((n) => `<a href="${r}${n.route}"${n.key === active ? ' aria-current="page"' : ''}>${icon(n.icon)}<span>${esc(n.label)}</span></a>`).join('');
  const crumbHtml = crumbs.length ? `<nav class="crumbs" aria-label="パンくずリスト">${crumbs.map((cr, i) => (i ? '<span aria-hidden="true">›</span>' : '') + (cr.href ? `<a href="${r}${cr.href}">${esc(cr.label)}</a>` : `<span aria-current="page">${esc(cr.label)}</span>`)).join('')}</nav>` : '';
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)}｜${esc(theme.brand.name)}</title>
<link rel="stylesheet" href="${r}assets/tokens.css">
<link rel="stylesheet" href="${r}assets/platform.css">
</head>
<body data-course="${COURSE}" data-root="${r}" data-page="${active}"${track ? '' : ' data-track="off"'}${bodyClass ? ` class="${bodyClass}"` : ''}>
<a class="skip" href="#main">本文へ移動</a>
<div class="shell">
<aside class="side" aria-label="サイドナビゲーション">
<a class="brand" href="${r}index.html"><span class="brand-mark" aria-hidden="true">言</span><span><b>${esc(theme.brand.name)}</b><small>${esc(theme.brand.course_label)}｜${esc(COURSE)}</small></span></a>
<button class="search-btn" type="button" data-open-search>${icon('search').replace('<svg', '<svg width="16" height="16"')}<span>検索</span><kbd>/</kbd></button>
<nav class="nav-group" aria-label="メイン">${navLinks}</nav>
<nav class="nav-group" aria-label="母艦"><span class="nav-label">母艦</span><a class="nav-item" href="${r}system.html"${active === 'system' ? ' aria-current="page"' : ''}>${icon('sys')}<span>デザインシステム</span></a><a class="nav-item" href="${r}unmigrated.html"${active === 'unmigrated' ? ' aria-current="page"' : ''}>${icon('list')}<span>移行状況</span></a></nav>
<p class="side-foot">試作版（フェーズA）｜教材 v${esc(D.course.version)}<br>記録はこの端末のブラウザーにだけ保存されます。</p>
</aside>
<div class="main">
<header class="topbar"><a class="brand" href="${r}index.html"><span class="brand-mark" aria-hidden="true">言</span><span><b>${esc(theme.brand.name)}</b></span></a><button class="icon-btn" type="button" data-open-search aria-label="検索">${icon('search')}</button></header>
<main id="main" class="page" tabindex="-1">
${crumbHtml}
${main}
</main>
<footer class="foot">${esc(theme.brand.name)}｜${esc(D.course.title)}｜教材 v${esc(D.course.version)}（${esc(D.course.status)}）｜母艦 試作 フェーズA（${BUILD_TIME} ビルド）｜購入者向け限定の試作。正式公開・販売前。</footer>
</div>
</div>
<nav class="tabbar" aria-label="メイン（モバイル）">${tabs}</nav>
${data ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
<script src="${r}assets/search-index.js"></script>
<script src="${r}assets/demo.js"></script>
<script src="${r}assets/core.js"></script>
${scripts.map((s) => (s.startsWith('<script') ? s : `<script src="${r}assets/${s}"></script>`)).join('\n')}
</body>
</html>
`;
};

// ---------- 章・ルート情報
const chapters = D.chapters.chapters;
const ch7 = chapters.find((x) => x.href === cfg.pages.chapter.source);
const chapterRows = [
  { key: 'prologue', no: '序', title: D.chapters.prologue.header.h1, href: D.chapters.prologue.href, deliverable: D.chapters.prologue.header.sub, lessons: [] },
  ...chapters.map((x) => ({ key: 'ch' + x.no, no: String(x.no), title: x.header.h1 || `第${x.no}章｜${x.title}`, href: x.href, deliverable: x.deliverable, lessons: x.lessons.map((l) => l.lesson_id), tool: x.tool })),
  { key: 'capstone', no: '総', title: D.chapters.capstone.header.h1, href: D.chapters.capstone.href, deliverable: '', lessons: [] },
];
const allLessonIds = chapters.flatMap((x) => x.lessons.map((l) => l.lesson_id));

// ---------- 第7章ページ：本文の処理（文字は変えない）
const processArticle = (html, srcFile, route, { lessonBlocks }) => {
  let out = rewriteLinks(html, srcFile, route);
  let curH2 = 'top', h3n = 0;
  const toc = [];
  out = out.replace(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>|<h3>([\s\S]*?)<\/h3>/g, (m, id2, t2, t3) => {
    if (id2) {
      curH2 = id2; h3n = 0;
      const lm = t2.match(/^(WR-00-\d\d-\d\d)｜([\s\S]*)$/);
      toc.push({ id: id2, text: t2.replace(/<[^>]+>/g, ''), lesson: lm ? lm[1] : null, title: lm ? lm[2] : t2, children: [] });
      return lm ? `<h2 id="${id2}" data-lesson="${lm[1]}"><span class="lesson-id">${lm[1]}｜</span>${lm[2]}</h2>` : m;
    }
    h3n++;
    const id = `${curH2}-${h3n}`;
    toc[toc.length - 1]?.children.push({ id, text: t3.replace(/<[^>]+>/g, '') });
    return `<h3 id="${id}">${t3}</h3>`;
  });
  if (lessonBlocks) {
    // 各レッスン（h2にlesson-id）の終わり＝次のh2の直前に「完了にする」ブロックを差し込む
    const parts = out.split(/(?=<h2 id=")/);
    out = parts.map((part, i) => {
      const m = part.match(/^<h2 id="[^"]+" data-lesson="([^"]+)"><span class="lesson-id">[^<]*<\/span>([^<]*)<\/h2>/);
      if (!m) return part;
      const block = `<div class="lesson-done" data-platform data-lesson-done="${m[1]}"><p><span data-done-label>${m[1]} を読み終えたら</span></p><button type="button" class="btn sm" data-toggle-lesson="${m[1]}" aria-pressed="false">レッスン完了にする</button></div>`;
      return part + block;
    }).join('');
  }
  return { html: out, toc };
};

const chapterRoute = cfg.pages.chapter.route;
const CP = D.chapterPage;
const art = processArticle(CP.article_html, CP.path, chapterRoute, { lessonBlocks: true });
const tocHtml = (toc, idp = '') => `<ol>${toc.map((t) => `<li data-sec="${t.id}"><a href="#${t.id}" data-toc="${t.id}">${t.lesson ? `<span class="lid">${t.lesson}<span class="ck" data-ck="${t.lesson}"></span></span>${esc(t.title)}` : esc(t.text)}</a>${t.children.length ? `<ol>${t.children.map((h) => `<li><a href="#${h.id}" data-toc="${h.id}">${esc(h.text)}</a></li>`).join('')}</ol>` : ''}</li>`).join('')}</ol>`;
const idx7 = chapters.indexOf(ch7);
const prevCh = chapters[idx7 - 1], nextCh = chapters[idx7 + 1];
const pagerHtml = CP.pager_links.map((l) => { const res = resolveSrc(l.href, chapterRoute); return { ...l, ...res }; });
const navCard = (label, title, res) => res.migrated ? `<a href="${res.href}"><small>${esc(label)}</small><b>${esc(title)}</b></a>` : `<a href="${res.href}" data-unmigrated><small>${esc(label)}｜未移行</small><b>${esc(title)}</b></a>`;
const chapterMain = `
<div class="reader">
<div class="sheet">
<div class="reader-bar" data-platform><span><small data-rb-lesson></small><span data-rb-title>${esc(CP.header.h1)}</span></span><button type="button" class="btn sm ghost" data-toc-open aria-haspopup="dialog">目次</button></div>
<header class="chapter-head" data-platform>
<p class="meta-line">${esc(CP.header.sub)}</p>
<h1>${esc(CP.header.h1)}</h1>
<div class="lesson-track" role="group" style="--n:${ch7.lessons.length}" aria-label="レッスンの完了状況">${ch7.lessons.map((l, i) => `<a href="#${art.toc.find((t) => t.lesson === l.lesson_id)?.id}" data-track="${l.lesson_id}" title="${esc(l.lesson_id + '：' + l.title)}" aria-label="${esc(l.lesson_id + '：' + l.title)}"></a>`).join('')}</div>
<p class="small muted" data-lesson-summary>${ch7.lessons.length}レッスン中 0 完了</p>
<div class="resume-hint" data-resume-hint hidden><span data-resume-text></span><span style="display:flex;gap:8px"><button type="button" class="btn sm" data-resume-go>続きへ移動</button><button type="button" class="btn sm quiet" data-resume-dismiss>閉じる</button></span></div>
<div class="tools-row">
<button type="button" class="btn sm ghost" data-focus-toggle aria-pressed="false">集中モード</button>
<button type="button" class="btn sm ghost" data-expand-all>解答・補足をすべて開く</button>
<a class="btn sm ghost" href="${rootOf(chapterRoute)}${cfg.pages.lab.route}">${esc('演習ラボで試す')}</a>
</div>
</header>
<article class="prose" id="content" data-source="${esc(CP.path)}" data-source-sha256="${CP.source.sha256}">
${art.html}
</article>
<nav class="chapter-nav" aria-label="章移動" data-platform>
${prevCh ? navCard('前の章', prevCh.header.h1 || prevCh.title, resolveSrc(prevCh.href, chapterRoute)) : ''}
${nextCh ? navCard('次の章', nextCh.header.h1 || nextCh.title, resolveSrc(nextCh.href, chapterRoute)) : ''}
</nav>
<nav aria-label="原本の章末リンク" class="small" style="margin-top:16px" data-platform>
<p class="muted" style="margin:0 0 6px">原本の章末リンク：</p>
<div class="row-wrap">${pagerHtml.map((l) => `<a class="btn sm ghost" href="${l.href}"${l.download ? ' download' : ''}${l.migrated ? '' : ' data-unmigrated'}>${esc(l.text)}${l.migrated ? '' : '（未移行）'}</a>`).join('')}</div>
<p class="muted small" style="margin:12px 0 0">原本フッター表記：${esc(CP.footer)}</p>
</nav>
</div>
<aside class="toc-col"><nav class="toc" aria-label="この章の目次"><h2>この章の目次</h2>${tocHtml(art.toc)}</nav></aside>
</div>
<dialog class="sheet-dialog" id="toc-sheet" aria-label="この章の目次"><div class="sd-head"><h2>目次</h2><button type="button" class="btn sm quiet" data-toc-close>閉じる</button></div><nav class="toc">${tocHtml(art.toc)}</nav></dialog>
<div class="readbar" data-readbar aria-hidden="true"></div>
`;
const chapterScripts = CP.scripts.map((s) => s.replace('src="../04-assets/scripts.js"', `src="${rootOf(chapterRoute)}assets/course/scripts.js"`));
write(chapterRoute, shell({
  route: chapterRoute, title: CP.header.h1, active: 'learn',
  crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: '学習ルート', href: 'index.html#route' }, { label: CP.header.h1 }],
  main: chapterMain,
  data: { route: chapterRoute, chapter: ch7.no, title: CP.header.h1, lessons: ch7.lessons, toc: art.toc.map((t) => ({ id: t.id, lesson: t.lesson, text: t.text })) },
  scripts: [...chapterScripts, 'reader.js'],
}));

// ---------- 演習ラボ
const labRoute = cfg.pages.lab.route;
const LP = D.labPage;
const labArt = processArticle(LP.article_html, LP.path, labRoute, { lessonBlocks: false });
const caseCount = (LP.article_html.match(/data-copy-case/g) || []).length;
const labPager = LP.pager_links.map((l) => ({ ...l, ...resolveSrc(l.href, labRoute) }));
const labMain = `
<div class="page-head" data-platform><div><h1>${esc(LP.header.h1)}</h1><p>${esc(LP.header.sub)}</p></div>
<div class="row-wrap">${labPager.map((l) => `<a class="btn sm ghost" href="${l.href}"${l.download ? ' download' : ''}>${esc(l.text)}</a>`).join('')}</div></div>
<nav class="lab-tabs" aria-label="ラボの構成" data-platform>${LP.toc.map((t, i) => `<a href="#${t.id}" data-tab="${t.id}"${i === 0 ? ' class="active"' : ''}>${esc(t.text)}</a>`).join('')}</nav>
<div class="lab-layout">
<div class="sheet"><article class="prose" id="content" data-source="${esc(LP.path)}" data-source-sha256="${LP.source.sha256}">
${labArt.html}
</article>
<p class="muted small" style="margin:24px 0 0" data-platform>原本フッター表記：${esc(LP.footer)}</p></div>
<aside class="lab-side" data-platform aria-label="ケースの進み具合">
<div class="card">
<div class="card-head"><h2>ケース比較の進み具合</h2></div>
<ol class="lab-steps" aria-label="演習の流れ"><li>選ぶ</li><li>判定</li><li>理由を読む</li><li>再挑戦</li></ol>
<p class="stat" style="margin:6px 0 4px"><span data-lab-judged>0</span><small>/ ${caseCount} 判定済み</small></p>
<p class="small muted" style="margin:0 0 12px">推奨案と一致 <b data-lab-match>0</b>・別案が適合 <b data-lab-other>0</b></p>
<div class="case-dots" role="list">${Array.from({ length: caseCount }, (_, i) => `<button type="button" class="case-dot" role="listitem" data-goto-case="${i}" data-state="none" aria-label="ケース${i + 1}：未判定">${String(i + 1).padStart(2, '0')}<small>未判定</small></button>`).join('')}</div>
<div class="row-wrap" style="margin-top:14px"><button type="button" class="btn sm ghost" data-step-toggle aria-pressed="false">1ケースずつ表示</button><button type="button" class="btn sm quiet" data-lab-clear>進み具合を消去</button></div>
<div class="confirm" data-lab-confirm hidden style="margin-top:10px"><p>ケースの判定記録（この画面の進み具合表示）を消去しますか？ 設計ワークの入力は消えません。</p><button type="button" class="btn sm" data-lab-confirm-yes>消去する</button><button type="button" class="btn sm ghost" data-lab-confirm-no>やめる</button></div>
</div>
<div class="callout gold small"><p>「推奨案」はこの設定での推奨であり、実測の成約率ではありません（原本の注記に準拠）。判定と診断のロジックは原本ラボのまま動いています。</p></div>
</aside>
</div>
`;
write(labRoute, shell({
  route: labRoute, title: LP.header.h1, active: 'lab',
  crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: CP.header.h1, href: chapterRoute }, { label: LP.header.h1 }],
  main: labMain, data: { route: labRoute, cases: caseCount, title: LP.header.h1 },
  scripts: [...LP.scripts, 'lab.js'],
}));

// ---------- 実践支援ステーション
const H = D.help, S = D.station;
const stRoute = 'station/index.html';
const cats = [...new Set(H.cases.map((x) => x.category))];
const caseCard = (x) => {
  const tool = resolveSrc(x.tool, stRoute);
  const chap = chapters.find((y) => y.no === x.chapter_no);
  const chapRes = chap ? resolveSrc(chap.href, stRoute) : null;
  const toolName = path.posix.basename(x.tool);
  return `<article class="case" id="case-${x.id}" data-case data-cat="${esc(x.category)}" data-min="${x.minutes}" data-text="${esc([x.title, x.category, x.first_action, x.done_when, x.tool_raw].join(' '))}">
<div class="case-top"><span class="case-num">${x.id}</span><div><h3>${esc(x.title)}</h3><div class="tags"><span class="badge todo">${esc(x.category)}</span><span class="badge todo">${x.minutes}分</span></div></div></div>
<div class="steps"><div class="step first"><b>最初の行動</b><span data-hl>${esc(x.first_action)}</span></div><div class="step"><b>終了条件</b><span data-hl>${esc(x.done_when)}</span></div></div>
<div class="links"><span class="small muted">対応ツール：</span>${tool.migrated ? `<a class="btn sm" href="${tool.href}">${esc(toolName)}<span class="sr-only">（${esc(x.title)}）</span></a>` : `<a class="btn sm ghost" href="${tool.href}" data-unmigrated>${esc(toolName)}（未移行）</a>`}${chap ? (chapRes.migrated ? `<a class="btn sm ghost" href="${chapRes.href}">${esc(x.chapter_label)}を読む</a>` : `<a class="btn sm quiet" href="${chapRes.href}" data-unmigrated>${esc(x.chapter_label)}（未移行）</a>`) : ''}</div>
<p class="src" style="margin:10px 0 0">原文：${esc(x.heading)}／対応ツール：${esc(x.tool_raw)}</p>
</article>`;
};
const entr = S.entrances.items.map((e) => { const res = resolveSrc(e.target, stRoute); return `<li><b>${esc(e.label)}</b>${esc(e.body)} ${res.migrated ? `<a href="${res.href}">${e.target.endsWith('quick-help.html') ? 'この画面で探す' : '開く'}</a>` : `<span class="badge unmigrated">未移行</span>`}</li>`; }).join('');
const bonus = S.bonus_list.items.map((b) => { const t = resolveSrc(b.tool, stRoute); const w = resolveSrc(b.worksheet, stRoute); return `<li><b>${esc(b.group)}｜${esc(b.label)}</b><span class="row-wrap" style="margin-top:4px">${t.migrated ? `<a class="btn sm" href="${t.href}">ラボを開く</a>` : `<a href="${t.href}" class="small" data-unmigrated>${esc(path.posix.basename(b.tool))}</a><span class="badge unmigrated">未移行</span>`}${w.migrated ? `<a class="btn sm ghost" href="${w.href}" download>記入シート</a>` : ''}</span></li>`; }).join('');
const stMain = `
<div class="page-head"><div><h1>${esc(S.title)}</h1><p>${esc(S.intro)}</p></div></div>
<section class="station-search" aria-labelledby="qh-title" data-platform>
<h2 id="qh-title" style="margin:0 0 4px;font-size:18px">${esc(H.title)}</h2>
<p class="small muted" style="margin:0 0 12px">${esc(H.intro)}</p>
<div class="search-field">${icon('search')}<input type="search" id="case-q" placeholder="困っていることを入力（例：書けない、CTA、AI、続かない）" aria-label="困りごとを検索" autocomplete="off"></div>
<div class="filters" role="group" aria-label="カテゴリで絞り込む"><span class="lbl">カテゴリ</span><button type="button" class="chip" data-cat-filter="" aria-pressed="true">すべて <span class="n">${H.cases.length}</span></button>${cats.map((ct) => `<button type="button" class="chip" data-cat-filter="${esc(ct)}" aria-pressed="false">${esc(ct)} <span class="n">${H.cases.filter((x) => x.category === ct).length}</span></button>`).join('')}</div>
<div class="filters" role="group" aria-label="目安時間で絞り込む"><span class="lbl">目安時間</span><button type="button" class="chip" data-min-filter="0" aria-pressed="true">指定なし</button><button type="button" class="chip" data-min-filter="10" aria-pressed="false">10分以内</button><button type="button" class="chip" data-min-filter="15" aria-pressed="false">15分以内</button><button type="button" class="chip" data-min-filter="20" aria-pressed="false">20分以内</button></div>
</section>
<div class="station-cols">
<section aria-label="困りごと一覧">
<div class="results-meta"><p style="margin:0" role="status" aria-live="polite" data-result-count>${H.cases.length}件を表示</p><button type="button" class="btn sm quiet" data-clear-filters hidden>条件をクリア</button></div>
<div class="empty" data-empty hidden><h3>該当する困りごとが見つかりません</h3><p class="muted" style="margin:0 0 14px">言葉を短くするか、カテゴリを「すべて」に戻してください。迷ったときは「01｜どこから始めるか分からない」から始められます。</p><div class="row-wrap" style="justify-content:center"><button type="button" class="btn sm" data-clear-filters>条件をクリア</button><a class="btn sm ghost" href="#case-01" data-goto-01>01を開く</a></div></div>
<div class="case-list">${H.cases.map(caseCard).join('')}</div>
</section>
<aside class="side-stack">
<section class="card"><div class="card-head"><h2>${esc(S.entrances.title)}</h2></div><ul class="entr">${entr}</ul></section>
<section class="card" id="tools"><div class="card-head"><h2>${esc(S.bonus_list.title)}</h2><span class="small muted">${S.bonus_list.items.length}件</span></div><ul class="entr">${bonus}</ul></section>
<section class="card"><div class="card-head"><h2>${esc(S.excel.title)}</h2><span class="badge unmigrated">未移行</span></div><p class="small" style="margin:0">${esc(S.excel.paras.map((p) => p.text).join(' '))}</p></section>
</aside>
</div>
`;
write(stRoute, shell({ route: stRoute, title: S.title, active: 'station', crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: S.title }], main: stMain, scripts: ['station.js'] }));

// ---------- 行動管理
const plRoute = 'plan/index.html';
const R = S.roadmap.items, F = S.first7.items;
const weekHtml = R.map((w) => `<li id="week-${w.week}" data-week="${w.week}" data-from="${w.from}" data-to="${w.to}" data-state="later">
<div class="wk">第${w.week}週</div>
<div class="wbody"><h3>${esc(w.theme)} <span class="range">${w.from}〜${w.to}日目</span><span class="badge" data-week-badge></span></h3>
<p class="small muted" style="margin:0">復習：${esc(w.review)}</p>
<div class="wchecks">
<label class="task"><input type="checkbox" data-check="w${w.week}-d"><span class="tx"><b>成果物</b><span>${esc(w.deliverable)}</span></span></label>
<label class="task"><input type="checkbox" data-check="w${w.week}-e"><span class="tx"><b>終了条件</b><span>${esc(w.done_when)}</span></span></label>
</div>
<details class="small" style="margin-top:8px"><summary>原文</summary><p style="margin:6px 0 0">${esc(w.text)}</p></details>
</div></li>`).join('');
const plMain = `
<div class="page-head"><div><h1>行動管理</h1><p>${esc(S.roadmap.title)}と${esc(S.first7.title)}（実践支援ステーションの原文）を、今日のタスクとして使えるようにした画面です。</p></div><span class="badge review">ローカル試作の機能</span></div>
<div class="plan-top">
<section class="today" aria-labelledby="today-h">
<div class="card-head" style="margin:0"><h2 id="today-h" style="font-size:17px;margin:0">今日のタスク</h2><span class="small muted" data-today-date></span></div>
<div data-no-start>
<div class="empty" style="text-align:left;padding:18px"><h3>開始日を決めると、今日やることが表示されます</h3><p class="muted small" style="margin:0 0 12px">開始日から数えて何日目かを計算し、7日間のスタートと90日ロードマップの該当週を出します。90日計画はペースの目安で、修了や収益を保証しません。</p>
<div class="field" style="max-width:280px"><label for="start-date">開始日</label><input class="input" type="date" id="start-date"></div>
<div class="row-wrap" style="margin-top:12px"><button type="button" class="btn" data-start-today>今日から始める</button><button type="button" class="btn ghost" data-start-set>この日付で始める</button></div></div>
</div>
<div data-has-start hidden>
<div class="daynum"><span class="stat" data-day-num>—</span><span class="muted" data-day-label></span><button type="button" class="btn sm quiet" data-change-start style="margin-left:auto">開始日を変更</button></div>
<div class="bar" aria-hidden="true"><i data-day-bar style="width:0"></i></div>
<div data-today-tasks style="display:grid;gap:8px"></div>
</div>
</section>
<section class="card" aria-labelledby="memo-h" style="display:flex;flex-direction:column;gap:10px">
<h2 id="memo-h">次回の再開メモ</h2>
<p class="small muted" style="margin:0">次に開いたとき最初にやることを1行で残します（逆引き05「途中で中断し再開できない」に対応）。</p>
<label class="sr-only" for="resume-memo">次回の再開メモ</label>
<textarea class="input" id="resume-memo" rows="4" placeholder="例：第7章 07-03 の「実践03」から。訴求Aでコピーを8案。" style="min-height:110px;resize:vertical"></textarea>
<div class="save-row"><span class="save-state" data-save-state role="status" aria-live="polite"></span></div>
<div class="save-row" style="margin-top:auto"><button type="button" class="btn sm ghost" data-export>TXT書き出し</button><button type="button" class="btn sm quiet" data-reset>すべてリセット</button></div>
<div class="confirm" data-confirm hidden><p>開始日・チェック・メモを消去します。元に戻せません。</p><button type="button" class="btn sm" data-confirm-yes>消去する</button><button type="button" class="btn sm ghost" data-confirm-no>やめる</button></div>
<p class="small muted" style="margin:0">保存先：このブラウザー（端末内）。ブラウザーやURLが変わると記録は引き継がれません。TXT書き出しを併用してください。</p>
</section>
</div>
<div class="plan-cols">
<section aria-labelledby="road-h"><div class="card-head"><h2 id="road-h" style="font-size:19px">${esc(S.roadmap.title)}</h2><span class="small muted" data-road-count></span></div><ol class="weeks">${weekHtml}</ol></section>
<aside class="side-stack">
<section class="card" aria-labelledby="f7-h"><div class="card-head"><h2 id="f7-h">${esc(S.first7.title)}</h2><span class="small muted" data-f7-count></span></div>
<div class="wchecks">${F.map((d) => `<label class="task" id="day-${d.day}"><input type="checkbox" data-check="d${d.day}"><span class="tx"><b>${d.day}日目</b><span>${esc(d.body)}</span></span></label>`).join('')}</div></section>
<section class="card"><h2>関連する道具</h2><ul class="entr"><li><b>Excel：実務コックピット</b><span class="badge unmigrated">未移行</span><span class="small muted" style="display:block">90日行動は6〜95行（原文の使用条件）。</span></li><li><b>困ったとき</b><a href="${rootOf(plRoute)}station/index.html#case-04">04｜忙しくて続かない</a>／<a href="${rootOf(plRoute)}station/index.html#case-05">05｜途中で中断し再開できない</a></li></ul></section>
</aside>
</div>
`;
write(plRoute, shell({ route: plRoute, title: '行動管理', active: 'plan', crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: '行動管理' }], main: plMain, data: { weeks: R.map(({ week, from, to, theme: t, deliverable, done_when, review }) => ({ week, from, to, theme: t, deliverable, done_when, review })), first7: F.map(({ day, body }) => ({ day, body })) }, scripts: ['plan.js'] }));

// ---------- 学習ホーム
const homeRoute = 'index.html';
const shortcuts = (cfg.home_help_shortcuts || []).map((id) => H.cases.find((x) => x.id === id)).filter(Boolean);
const routeList = chapterRows.map((row) => {
  const res = resolveSrc(row.href, homeRoute);
  return `<li class="${res.migrated ? 'live' : ''}" data-row="${row.key}"><span class="no">${esc(row.no)}</span><a class="t" href="${res.href}"${res.migrated ? '' : ' data-unmigrated'}>${esc(row.title)}</a><span class="d">${row.deliverable ? '完成物：' + esc(row.deliverable) : ''}</span><span class="r">${res.migrated ? '<span class="badge new">新UIで読める</span>' : '<span class="badge unmigrated">未移行</span>'}${row.lessons.length ? `<span class="mini-segs" role="img" data-mini="${row.lessons.join(',')}" aria-label="レッスン完了状況">${row.lessons.map(() => '<i></i>').join('')}</span>` : ''}</span></li>`;
}).join('');
const homeMain = `
<div class="page-head"><div><h1>学習ホーム</h1><p>${esc(D.course.title)}｜必修12章60レッスン・序章・総合実践</p></div><div class="row-wrap"><button type="button" class="btn sm quiet" data-demo-on>デモ状態で表示</button></div></div>
<div class="home-top">
<section class="next" aria-labelledby="next-h">
<svg class="next-art" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="50" cy="50" r="12" fill="currentColor"/></svg>
<span class="eyebrow" data-next-eyebrow>今日の次の一歩</span>
<h2 id="next-h" data-next-title>まず、学習の開始日を決めましょう</h2>
<p data-next-body>開始日を決めると、90日ロードマップから「今日やること」を1つだけ表示します。先に本文を読みたい場合は、新しい画面に移行済みの第7章から始められます。</p>
<div class="meta" data-next-meta></div>
<div class="actions-row"><a class="btn" data-next-cta href="plan/index.html">開始日を決める</a><a class="btn ghost" data-next-sub href="${chapterRoute}">第7章を読む</a></div>
</section>
<section class="card resume" aria-labelledby="resume-h">
<div class="card-head" style="margin:0"><h2 id="resume-h">前回の続き</h2></div>
<div data-resume-empty><p class="muted" style="margin:0">まだ読み始めた記録がありません。教材を開くと、読んだ位置をこの端末に記録し、ここから再開できます。</p></div>
<div data-resume-has hidden><p class="where" data-resume-where></p><p class="small muted" style="margin:0" data-resume-meta></p><div class="bar"><i data-resume-bar style="width:0"></i></div><a class="btn ghost" data-resume-link href="${chapterRoute}">続きから読む</a></div>
<div data-memo-wrap hidden style="border-top:1px solid var(--line-soft);padding-top:10px"><p class="small muted" style="margin:0 0 2px">再開メモ</p><p style="margin:0" data-memo-text></p></div>
</section>
</div>
<div class="stats">
<section class="card" aria-labelledby="st1"><h2 id="st1" class="small muted" style="font-size:13px">必修レッスンの完了</h2><p class="stat" style="margin:0"><span data-lessons-done>0</span><small>/ ${allLessonIds.length}</small></p><div class="bar"><i data-lessons-bar style="width:0"></i></div></section>
<section class="card" aria-labelledby="st2"><h2 id="st2" class="small muted" style="font-size:13px">今週の学習日</h2><div class="week-dots" data-week-dots></div><p class="small muted" style="margin:0" data-week-note>教材を開いた日を記録します</p></section>
<section class="card" aria-labelledby="st3"><h2 id="st3" class="small muted" style="font-size:13px">90日ロードマップ</h2><p class="stat" style="margin:0" data-plan-stat>未開始</p><p class="small muted" style="margin:0" data-plan-note>行動管理で開始日を決めると表示されます</p></section>
</div>
<div class="home-cols">
<section class="card" id="route" aria-labelledby="route-h"><div class="card-head"><h2 id="route-h">学習ルート</h2><span class="small muted">序章・12章・総合実践</span></div><p class="route-note">${esc(D.chapters.route_note.replace(/\*\*/g, ''))}</p><ol class="route">${routeList}</ol></section>
<div class="side-stack" style="position:static">
<section class="card help-list" aria-labelledby="help-h"><div class="card-head"><h2 id="help-h">困ったときは</h2><a href="station/index.html">31件すべて</a></div>${shortcuts.map((x) => `<a href="station/index.html#case-${x.id}"><span class="num">${x.id}</span><b>${esc(x.title)}</b><span class="min">${x.minutes}分</span></a>`).join('')}</section>
<section class="card" aria-labelledby="lab-h"><div class="card-head"><h2 id="lab-h">演習ラボ</h2><a href="${labRoute}">開く</a></div><p class="small" style="margin:0 0 10px">${esc(LP.header.h1)}：${caseCount}ケースの比較、A/B比較シミュレーター、訴求・コピー設計ワーク。</p><p class="small muted" style="margin:0" data-lab-summary>まだ判定していません</p></section>
<section class="card" aria-labelledby="mig-h"><div class="card-head"><h2 id="mig-h">この試作について</h2></div><p class="small" style="margin:0">新しい画面に移行したのは代表5画面（ホーム・第7章・演習ラボ・実践支援・行動管理）だけです。「未移行」の項目は、旧教材（パッケージ内のHTML）で利用します。</p></section>
</div>
</div>
`;
write(homeRoute, shell({ route: homeRoute, title: '学習ホーム', active: 'home', main: homeMain, data: { lessons: allLessonIds, chapterRoute, labRoute, labCases: caseCount, weeks: R.map(({ week, from, to, theme: t, deliverable, done_when }) => ({ week, from, to, theme: t, deliverable, done_when })), first7: F.map(({ day, body }) => ({ day, body })), ch7: { route: chapterRoute, title: CP.header.h1, lessons: ch7.lessons } }, scripts: ['home.js'] }));

// ---------- 未移行ページ
const unRoute = 'unmigrated.html';
const migratedList = [...new Set(Object.values(cfg.migrated))];
const unMain = `
<div class="notice-page">
<div class="page-head"><div><h1>この項目は、まだ新しい画面に移行していません</h1><p>フェーズAでは代表5画面のみを移行しています。教材の内容は削除・変更していません。</p></div></div>
<section class="card" style="margin-bottom:16px"><h2>開こうとした原本</h2><p data-un-path class="muted" style="margin:6px 0 0">（指定なし）</p><p class="small" style="margin:10px 0 0">ローカル環境では、パッケージの <code>source/WR-00/</code> にある同名のHTMLで閲覧できます。公開監査版には旧教材を同梱していません。</p></section>
<section class="card"><h2>移行済みの画面</h2><ul class="entr">${NAV.map((n) => `<li><a href="${n.route}">${esc(n.full || n.label)}</a></li>`).join('')}<li><a href="system.html">デザインシステム</a></li></ul>
<h2 style="margin-top:18px">原本パスと新ルートの対応</h2><div class="tablewrap" style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:13px">${Object.entries(cfg.migrated).map(([k, v]) => `<tr><td style="padding:6px 8px;border-bottom:1px solid var(--line-soft)">${esc(k)}</td><td style="padding:6px 8px;border-bottom:1px solid var(--line-soft)"><a href="${v}">${esc(v)}</a></td></tr>`).join('')}</table></div></section>
</div>`;
write(unRoute, shell({ route: unRoute, title: '未移行', active: 'unmigrated', crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: '移行状況' }], main: unMain, scripts: ['unmigrated.js'], track: false }));

// ---------- デザインシステム（部品見本）
const sysRoute = 'system.html';
const sw = Object.entries(c).map(([k, v]) => `<div><i style="background:${v}"></i><span><b>${k}</b><br>${v}</span></div>`).join('');
const sysMain = `
<div class="page-head"><div><h1>デザインシステム</h1><p>講座に依存しない母艦の部品とトークン。色は講座テーマ（${esc(COURSE)}：既存「言葉の編集室」）から読み込みます。</p></div></div>
<section class="sys-sec"><h2>色トークン（theme.json）</h2><div class="sw-grid">${sw}</div></section>
<section class="sys-sec"><h2>文字</h2><div class="card prose"><h2 style="margin-top:0;border:0;padding:0"><span class="lesson-id">WR-00-07-01｜</span>見出し2：レッスン見出し</h2><h3>見出し3：節の見出し</h3><p>本文 17px／行間1.9／最大幅760px。長文を読み進めやすい紙面を基準にしています（この段落は見本の文章です）。</p><p class="note">注記 13px</p></div></section>
<section class="sys-sec"><h2>ボタン・チップ・バッジ</h2><div class="card"><div class="row-wrap"><button class="btn" type="button">主ボタン</button><button class="btn ghost" type="button">副ボタン</button><button class="btn quiet" type="button">控えめ</button><button class="btn sm" type="button">小</button><button class="chip" type="button" aria-pressed="true">選択中</button><button class="chip" type="button" aria-pressed="false">未選択 <span class="n">5</span></button></div><div class="row-wrap" style="margin-top:12px"><span class="badge done">完了</span><span class="badge new">新UIで読める</span><span class="badge review">ローカル試作の機能</span><span class="badge todo">未着手</span><span class="badge unmigrated">未移行</span><span class="badge demo">デモ</span></div></div></section>
<section class="sys-sec"><h2>進捗</h2><div class="card grid"><div class="bar"><i style="width:40%"></i></div><div class="segs"><i class="on"></i><i class="on"></i><i class="cur"></i><i></i><i></i></div><p class="stat" style="margin:0">32<small>/ 60</small></p></div></section>
<section class="sys-sec"><h2>注意・結果・空状態・確認</h2><div class="grid"><div class="callout"><p>注意（情報）：本文中の補足に使います。</p></div><div class="callout gold"><p>注意（留意）：保証しない事項・架空データの明示に使います。</p></div><div class="prose"><p class="result">結果表示：判定や計算の結果を、色だけでなく文言で示します。</p></div><div class="empty"><h3>空状態</h3><p class="muted" style="margin:0">次に取れる行動を必ず添えます。</p></div><div class="confirm"><p>確認：消去など戻せない操作の前に、画面内で確認します。</p><button class="btn sm" type="button">実行</button><button class="btn sm ghost" type="button">やめる</button></div></div></section>
<section class="sys-sec"><h2>解答展開（details）</h2><div class="prose"><details><summary>解答例を表示</summary><p>折りたたんだ内容も「すべて開く」で全文表示できます。印刷時は展開されます。</p></details></div></section>
<section class="sys-sec"><h2>入力</h2><div class="card prose" style="font-size:16px"><label for="sys-ta">記入欄のラベル</label><textarea id="sys-ta" rows="3" placeholder="入力例"></textarea><div class="actions"><button type="button">端末内保存</button><button type="button" class="secondary">消去</button></div><p class="status">保存通知：このブラウザーに保存しました。</p></div></section>
`;
write(sysRoute, shell({ route: sysRoute, title: 'デザインシステム', active: 'system', crumbs: [{ label: 'ホーム', href: 'index.html' }, { label: 'デザインシステム' }], main: sysMain, track: false }));

// ---------- 検索インデックス
const sidx = [];
NAV.forEach((n) => sidx.push({ k: '画面', t: n.full || n.label, s: n.key === 'learn' ? CP.header.h1 : n.label, u: n.route }));
art.toc.forEach((t) => { sidx.push({ k: '第7章', t: t.text, s: CP.header.h1, u: chapterRoute + '#' + t.id }); t.children.forEach((h) => sidx.push({ k: '第7章', t: h.text, s: t.text, u: chapterRoute + '#' + h.id })); });
LP.toc.forEach((t) => sidx.push({ k: '演習ラボ', t: t.text, s: LP.header.h1, u: labRoute + '#' + t.id }));
H.cases.forEach((x) => sidx.push({ k: '困りごと', t: x.id + '｜' + x.title, s: x.category + '・' + x.minutes + '分', x: x.first_action + ' ' + x.done_when, u: stRoute + '#case-' + x.id }));
R.forEach((w) => sidx.push({ k: '90日', t: `第${w.week}週：${w.theme}`, s: `${w.from}〜${w.to}日目`, x: w.deliverable + ' ' + w.done_when, u: plRoute + '#week-' + w.week }));
S.bonus_list.items.forEach((b) => sidx.push({ k: '特典', t: `${b.group}｜${b.label}`, s: path.posix.basename(b.tool), u: stRoute + '#tools' }));
write('assets/search-index.js', 'window.__SEARCH__=' + JSON.stringify(sidx) + ';\n');

// ---------- 生成記録
write('build-info.json', JSON.stringify({ course_id: COURSE, course_version: D.course.version, built: new Date().toISOString(), routes: [homeRoute, chapterRoute, labRoute, stRoute, plRoute, sysRoute, unRoute], migrated: cfg.migrated }, null, 1));
console.log('built', fs.readdirSync(DIST, { recursive: true }).length, 'files; search entries', sidx.length);
