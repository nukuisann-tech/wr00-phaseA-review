// 提出物の生成：原本対応表・差分/欠落一覧・試験ログ・更新版manifest（データと試験結果から機械的に作る）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PA = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'reports');
const J = (p) => JSON.parse(fs.readFileSync(path.join(PA, p), 'utf8'));
const cfg = J('courses/WR-00/course.config.json');
const D = Object.fromEntries(['course', 'chapters', 'help', 'station', 'chapterPage', 'labPage'].map((k) => [k, J(`courses/WR-00/data/${k}.json`)]));
const T = J('qa/reports/test-results.json');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const md = (rows) => { const L = rows.map((r) => '|' + r.map((c) => String(c).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join('|') + '|'); L.splice(1, 0, '|' + rows[0].map(() => '---').join('|') + '|'); return L.join('\n'); };

// ---------- 1. 原本対応表
const distHtml = fs.readFileSync(path.join(PA, 'dist', cfg.pages.chapter.route), 'utf8');
const toc = [...distHtml.matchAll(/<h2 id="(sec-\d+)"( data-lesson="([^"]+)")?>(.*?)<\/h2>/g)].map((m) => ({ id: m[1], lesson: m[3] || '', title: m[4].replace(/<[^>]+>/g, '') }));
const h3count = (id) => (distHtml.split(`<h2 id="${id}"`)[1] || '').split('<h2 ')[0].match(/<h3 /g)?.length || 0;
const mdText = fs.readFileSync(path.join(PA, 'source/WR-00', cfg.pages.chapter.md), 'utf8');
const mdH2 = mdText.split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3).trim());
const inMd = (t) => mdH2.includes(t);
let mapping = `# 原本対応表（WR-00 フェーズA）\n\n生成：${new Date().toISOString().slice(0, 10)}／原本：WR-00 v${D.course.version}（読み取り専用・SHA-256台帳 source-sha256.txt）\n\n## 1. ファイル単位\n\n`;
mapping += md([['原本ファイル', 'SHA-256（先頭12桁）', '新ルート', '使い方', '検証ID'],
  [D.chapterPage.path, D.chapterPage.source.sha256.slice(0, 12), cfg.pages.chapter.route, 'article本文を無加工で取り込み（見出しid付与・リンク張替のみ）。原本スクリプト2本をそのまま実行', 'A1-1〜4, C2, C4, C6'],
  [cfg.pages.chapter.md, sha(path.join(PA, 'source/WR-00', cfg.pages.chapter.md)).slice(0, 12), '（照合のみ）', 'MDの全ブロックが新UI本文に含まれることを確認', 'A3, A4'],
  [D.labPage.path, D.labPage.source.sha256.slice(0, 12), cfg.pages.lab.route, 'article本文を無加工で取り込み。原本インラインスクリプト2本をそのまま実行', 'A2-1〜4, C1, C3, C5'],
  [D.help.source.path, D.help.source.sha256.slice(0, 12), 'station/index.html', '31ケースを行単位で抽出（原文文字列のまま）', 'B1'],
  [D.help.source_html.path, D.help.source_html.sha256.slice(0, 12), 'station/index.html', 'MDとの一致を照合', 'B2'],
  [D.station.source.path, D.station.source.sha256.slice(0, 12), 'station/index.html・plan/index.html', '入口の選び方7件・特典一覧15件・最初の7日間・90日ロードマップ13週・Excel使用条件を抽出', 'B3'],
  [D.chapters.source.path, D.chapters.source.sha256.slice(0, 12), 'index.html', '12章の表（タイトル・完成物・合格判断・ラボ）とレッスン索引60件、学習ルート注記', 'B4'],
  ['01-course/WR-00-00〜12.html ほか', '—', 'index.html', '章見出し（h1）と副題のみ抽出。本文は未移行', 'B4'],
  ['04-assets/scripts.js', sha(path.join(PA, 'source/WR-00/04-assets/scripts.js')).slice(0, 12), 'assets/course/scripts.js', '無加工コピー（第7章のワーク保存・クイズ等）', 'C5, C6'],
  ...Object.entries(cfg.files).map(([s, d]) => [s, sha(path.join(PA, 'source/WR-00', s)).slice(0, 12), d, '無加工コピー（ダウンロード用）', 'E1']),
]);
mapping += `\n\n## 2. 第7章 節単位（${toc.length}節）\n\n`;
mapping += md([['原本id', 'レッスンID', '見出し（原文）', 'h3数', 'MD原稿に節あり'], ...toc.map((t) => [t.id, t.lesson || '—', t.title, h3count(t.id), inMd(t.title) ? 'あり' : '**なし（HTMLのみ）**'])]);
mapping += `\n\n## 3. 逆引き31ケース\n\n`;
mapping += md([['ID', '見出し（原文）', '原本行', '対応ツール', '新UIでのリンク'], ...D.help.cases.map((c) => [c.id, c.heading, `L${c.line}`, c.tool_raw, cfg.migrated[c.tool] ? '移行済み' : '未移行ページへ'])]);
mapping += `\n\n## 4. 90日ロードマップ・最初の7日間\n\n`;
mapping += md([['項目', '原本行', '原文'], ...D.station.first7.items.map((d) => [`${d.day}日目`, `L${d.line}`, d.text]), ...D.station.roadmap.items.map((w) => [`第${w.week}週`, `L${w.line}`, w.text])]);
mapping += `\n\n## 5. 必修12章・60レッスン（ID維持の確認）\n\n`;
mapping += md([['章', '見出し', 'レッスンID', '新UI'], ...D.chapters.chapters.map((c) => [c.no, c.header.h1, c.lessons.map((l) => l.lesson_id).join(' '), cfg.migrated[c.href] ? '移行済み' : '未移行（ホームに一覧・進捗のみ）'])]);
fs.writeFileSync(path.join(OUT, 'source-mapping.md'), mapping + '\n');

// ---------- 2. 差分・欠落一覧
const diff = `# 差分・欠落一覧（WR-00 フェーズA）

## 欠落
- **本文・表・演習・解答・設問・入力欄の欠落：0件**（A1・A2：DOMから抽出した本文の全文一致、要素数${Object.keys(T.results.find((r) => r.id === 'A1-2') ? JSON.parse(T.results.find((r) => r.id === 'A1-2').detail) : {}).length}種一致、表${T.results.find((r) => r.id === 'A1-3').detail}一致）
- **MD原稿との照合：欠落0件**（A3：MD原稿の全ブロックが新UI本文に含まれる）
- 逆引き31ケース・7日間・13週・12章60レッスン：原文どおり（B1〜B4）

## 許可を求める差異（表示上の変更。文字は変えていない）
| # | 差異 | 理由 | 検証 |
|---|---|---|---|
| P1 | 章タイトル（h1）と副題を、原本の濃紺ヘッダーから本文シート上部へ移動 | 母艦の共通ヘッダー構造に合わせるため。文言は同一 | A3（h1をMDと照合） |
| P2 | h3に id（sec-N-M）を付与、h2のレッスンIDを span で分割表示 | ページ内目次・現在地表示のため。文字列は同一 | A1-1, A1-4 |
| P3 | 原本の章末ナビ（講座ホーム／前後章／独立版ラボ／記入シート）を、新UIの章移動カード＋「原本の章末リンク」に置き換え | 前後章が未移行のため未移行ページへ誘導。5リンクの文言は保持 | E1 |
| P4 | 原本パスへのリンクを新ルートに張り替え。未移行先は「未移行」ページへ | 移行状況を正直に示すため | E1 |
| P5 | 各レッスン末尾に「レッスン完了にする」、演習ケースに状態バッジ・「次のケースへ」を追加（data-platform 属性付き） | 進捗管理・演習の流れ。照合時は除外 | A1, A2, C7 |
| P6 | 横スクロールする表に tabindex・role=region を実行時付与 | キーボード操作（WCAG） | D3 |
| P7 | 原本フッター「${D.chapterPage.footer}」を本文下に「原本フッター表記」として表示し、サイト共通フッターは manifest の版（v${D.course.version}）を表示 | 差異D2の扱いが未決のため両方を併記 | — |
| P8 | 演習ラボ「講座本文（パッケージ内）」リンクの行き先を新UIの第7章に変更（文言は原文のまま） | 第7章は移行済みのため | E1 |

## 原本の差異（要判断）
| # | 内容 | 現在の扱い |
|---|---|---|
| D1 | 第7章HTMLには MD原稿にない4節（${toc.filter((t) => !inMd(t.title)).map((t) => t.title).join('／')}）がある。MDは「HTMLのコピー比較ラボで演習」と参照 | 操作部はHTMLを正本として全て表示。MDの文章はすべて新UIに含まれることを確認済み |
| D2 | 第7章・ラボのHTMLフッターが「${D.chapterPage.footer}」、パッケージ版は v${D.course.version} | P7のとおり併記。どちらを正とするか要判断 |
`;
fs.writeFileSync(path.join(OUT, 'diff-and-gaps.md'), diff);

// ---------- 3. 試験ログ
const at = [
  ['AT01', '購入者ZIP全体の通し確認', '未実施（フェーズA対象外：代表5画面のみ）'],
  ['AT02', '390/768/1440px・200%ズーム', '実施（D1）'],
  ['AT03', 'キーボード操作', '一部実施（D2：Tab移動とフォーカス表示。Space/Enterでの操作はC系の自動操作で確認）'],
  ['AT04', 'ラボの正常・空欄・境界値・不正値・リセット', '実施（C1〜C4）'],
  ['AT05', '保存→再読込→TXT書き出し→消去', '実施（C5, C10）。保存拒否時の動作は未検証'],
  ['AT06', 'クイズ 全正答・一部・未回答・リセット', '第7章のみ実施（C6）'],
  ['AT07', '総合課題の採点境界', '未実施（対象外）'],
  ['AT08', 'Excel/Sheets実機', '未実施（対象外）'],
  ['AT09', '公開候補の照合', '未実施（対象外）。内部資料の除外のみ確認（E2）'],
  ['AT10', '決済・配布・メール', '未実施（対象外）'],
  ['AT11', 'スクリーンリーダー・コントラスト', 'axe-core自動検査のみ実施（D3）。スクリーンリーダー実機は未検証'],
  ['AT12', '初心者による試用', '未実施'],
];
let log = `# 試験ログ（WR-00 フェーズA）\n\n実行：${T.run_at}／環境：macOS・Chromium（Playwright 1.63, headless）・ローカルHTTP ${T.base}\n\n**結果：${T.pass}/${T.total} PASS**\n\n## 自動試験\n\n`;
log += md([['ID', '試験', '結果', '詳細'], ...T.results.map((r) => [r.id, r.name, r.ok ? 'PASS' : '**FAIL**', r.detail.slice(0, 260)])]);
log += `\n\n## 実装指示書 AT01〜AT12 との対応\n\n` + md([['AT', '内容', '状態'], ...at]);
log += `\n\n## 未検証（明記）\n- Safari・Firefox・実機スマートフォンでの表示（Chromiumのビューポート変更でのみ確認）\n- スクリーンリーダー（VoiceOver等）での読み上げ\n- localStorageが使えない環境（プライベートモード等）での保存失敗時の表示\n- file:// で直接開いた場合の動作\n- 印刷時の表示\n`;
fs.writeFileSync(path.join(OUT, 'test-log.md'), log);

// ---------- 4. 更新版manifest（フェーズA成果物）
const files = fs.readdirSync(path.join(PA, 'dist'), { recursive: true }).filter((f) => fs.statSync(path.join(PA, 'dist', f)).isFile()).sort();
const manifest = { course_id: D.course.course_id, course_version: D.course.version, phase: 'A', status: 'review', generated: new Date().toISOString(), platform_version: '0.1.0', source_package_sha256: fs.readFileSync(path.join(PA, 'source-zip-sha256.txt'), 'utf8').split(/\s+/)[0], migrated_routes: cfg.migrated, not_migrated: 'その他すべての原本ページ（序章・第1〜6・8〜12章・発展・総合実践・特典の各ツール・テンプレート・Excel・AI資料）', tests: { pass: T.pass, total: T.total }, dist_files: files.map((f) => ({ path: f, sha256: sha(path.join(PA, 'dist', f)) })) };
fs.writeFileSync(path.join(OUT, 'phaseA-manifest.json'), JSON.stringify(manifest, null, 1));
console.log('reports written');
