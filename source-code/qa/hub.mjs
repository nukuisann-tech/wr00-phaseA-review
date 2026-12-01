// 監査用ハブページ（公開レビュー用リポジトリのトップ）を生成する
// 使い方: node hub.mjs <出力先ディレクトリ> <GitHubリポジトリURL> <PagesのURL>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const [out, repo, pages] = process.argv.slice(2);
const T = JSON.parse(fs.readFileSync(path.join(HERE, 'reports/test-results.json'), 'utf8'));
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const screens = [['01-home', '学習ホーム'], ['02-chapter7', '長文教材（第7章）'], ['03-lab', '演習ラボ'], ['04-station', '実践支援ステーション'], ['05-plan', '行動管理']];
const app = [['app/index.html', '学習ホーム'], ['app/learn/WR-00-07.html', '長文教材（第7章）'], ['app/lab/WR-00-copy-lab.html', '演習ラボ'], ['app/station/index.html', '実践支援ステーション'], ['app/plan/index.html', '行動管理'], ['app/system.html', 'デザインシステム（部品見本）']];
const blob = (p) => `${repo}/blob/main/${p}`;
const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>WR-00 母艦フェーズA 監査ハブ</title>
<style>
:root{--ink:#202933;--paper:#f6f3ed;--accent:#24567b;--gold:#785725;--muted:#50616d;--line:#e3e1dc}
*{box-sizing:border-box;min-width:0}body{margin:0;background:#fff;color:var(--ink);font:16px/1.75 system-ui,-apple-system,"Hiragino Sans","Yu Gothic",sans-serif}
.w{max-width:1120px;margin:0 auto;padding:32px max(4vw,16px) 64px}a{color:var(--accent)}
h1{font-size:clamp(26px,3.4vw,36px);line-height:1.3;margin:0 0 8px}h2{font-size:21px;margin:40px 0 12px;padding-top:20px;border-top:1px solid var(--line)}h3{font-size:16px;margin:18px 0 6px}
.lead{font-size:17px;max-width:820px}.meta{color:var(--muted);font-size:14px}
.box{border:1px solid var(--line);border-radius:12px;padding:16px 18px;background:#fff}.gold{border-color:var(--gold);background:#faf6ee}
.links{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:14px 0}
.links a{display:block;border:1px solid var(--line);border-radius:10px;padding:12px 14px;text-decoration:none;font-weight:700;background:var(--paper);color:var(--ink)}
.links a small{display:block;font-weight:500;color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.6}th,td{border-bottom:1px solid var(--line);padding:8px;text-align:left;vertical-align:top}th{background:var(--paper)}
.ok{color:var(--accent);font-weight:800}.ng{color:#a12a12;font-weight:800}
.shots{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,1fr);gap:14px;align-items:start;margin:10px 0 26px}
.shots img{width:100%;border:1px solid var(--line);border-radius:8px;display:block}
.shots figcaption{font-size:12px;color:var(--muted);margin-top:4px}
ol li,ul li{margin:6px 0}
@media(max-width:700px){.shots{grid-template-columns:1fr 1fr}.shots figure:first-child{grid-column:1/-1}}
</style></head><body><div class="w">
<p class="meta">WR-00 ライティングマスター講座｜教育プラットフォーム母艦 フェーズA｜監査・承認用｜${esc(T.run_at.slice(0, 10))}</p>
<h1>代表5画面を実教材で実装しました（監査待ち）</h1>
<p class="lead">複数講座に横展開できる母艦（共通デザインシステム＋講座データ分離）を作り、学習ホーム・第7章・演習ラボ・実践支援・行動管理の5画面を実際の教材で動く状態にしました。全ページ移行・決済・配信は行っていません。</p>
<div class="box gold"><b>自動試験 ${T.pass}/${T.total} PASS</b>：第7章とラボの本文は原本HTMLと全文一致（DOM抽出比較）、MD原稿の全ブロックを含有、表466セル一致、演習の判定・計算・保存・クイズは同一入力で原本と同一結果、原本173ファイルのハッシュ不変。</div>

<h2>実物を見る</h2>
<p class="meta">どの画面も、右上（スマホは上部）の検索・下部タブで行き来できます。学習ホームの「デモ状態で表示」を押すと、架空の学習記録（デモと明示）で進捗表示を確認できます。</p>
<div class="links">${app.map(([u, t]) => `<a href="${u}">${esc(t)}<small>${esc(pages + u)}</small></a>`).join('')}</div>

<h2>確認・判断してほしいこと</h2>
<ol>
<li><b>原本の差異D2</b>：第7章・ラボのHTMLフッターは「制作版 v0.7・制作本部レビュー前」、パッケージは v1.0-RC1。今は両方を併記しています。どちらを正としますか。</li>
<li><b>原本の差異D1</b>：第7章HTMLにはMD原稿にない4節（コピー比較ラボ8ケース／A/B比較／設計ワーク／理解度チェック）があります。操作部はHTMLを正本として扱いました。この扱いでよいか。</li>
<li><b>このURLの公開範囲</b>：GPT監査のため、第7章とコピー比較ラボの全文が公開URLに載っています（検索除外設定のみ、認証なし）。監査後に非公開化・削除しますか。</li>
<li><b>「今日の次の一歩」の優先順位</b>：①行動管理の開始日がある→今日の週のタスク、②なければ前回の続き、③どちらもなければ開始日の設定、の順にしています。</li>
<li><b>演習ラボの表示</b>：既定は全ケース一覧、「1ケースずつ表示」で1問ずつに切り替え。既定を1問ずつにするか。</li>
<li><b>ゲーム要素の強さ</b>：今は「今週の学習日」と完了チェックのみ（リーグ・ポイントなし）。物足りなければ「連続日数」などを追加できます。</li>
<li><b>許可を求める表示上の差異P1〜P8</b>（文字は変えていない）：<a href="${blob('reports/diff-and-gaps.md')}">差分・欠落一覧</a>を確認してください。</li>
</ol>

<h2>画面（デモ状態）</h2>
${screens.map(([k, t]) => `<h3>${esc(t)}</h3><div class="shots"><figure style="margin:0"><img loading="lazy" src="screens/${k}-pc-demo.png" alt="${esc(t)} PC 1440px"><figcaption>PC 1440px</figcaption></figure><figure style="margin:0"><img loading="lazy" src="screens/${k}-sp-demo.png" alt="${esc(t)} スマホ 390px"><figcaption>スマホ 390px</figcaption></figure></div>`).join('')}
<p class="meta">初回訪問時（記録なし）とタブレット768pxの画像も <a href="${repo}/tree/main/screens">screens/</a> にあります（ファイル名 -pc / -tablet / -sp、-demo 付きがデモ状態）。</p>

<h2>試験結果（${T.pass}/${T.total}）</h2>
<div class="scroll"><table><tr><th>ID</th><th>試験</th><th>結果</th><th>詳細</th></tr>${T.results.map((r) => `<tr><td>${r.id}</td><td>${esc(r.name)}</td><td class="${r.ok ? 'ok' : 'ng'}">${r.ok ? 'PASS' : 'FAIL'}</td><td style="font-size:12px">${esc(r.detail.slice(0, 180))}</td></tr>`).join('')}</table></div>

<h2>提出物</h2>
<ul>
<li><a href="${blob('reports/test-log.md')}">試験ログ</a>（AT01〜AT12との対応・未検証一覧つき）</li>
<li><a href="${blob('reports/source-mapping.md')}">原本対応表</a>（ファイル・第7章12節・31ケース・13週・60レッスン）</li>
<li><a href="${blob('reports/diff-and-gaps.md')}">差分・欠落一覧</a>（欠落0件、許可を求める差異P1〜P8、原本差異D1・D2）</li>
<li><a href="${blob('reports/phaseA-manifest.json')}">更新版manifest</a>／<a href="${blob('design-reference-audit.md')}">デザイン参照分析</a>／<a href="plan.html">当初の計画書</a></li>
<li>ソースコード：<a href="${repo}/tree/main/source-code">source-code/</a>（build・platform・courses設定・qa）</li>
</ul>

<h2>残課題</h2>
<ul>
<li>未検証：Safari・Firefox・実機スマホ、スクリーンリーダー、localStorage不可環境、file://、印刷（Chromiumのビューポート変更でのみ確認）。</li>
<li>参考サイトは文章とHTML構造での分析のみ。実画面の視覚分析は未実施、Codecademyは403で未確認。</li>
<li>未移行：序章・第1〜6・8〜12章・発展・総合実践・他14ラボ・テンプレート・Excel・AI資料（ホームと特典一覧で「未移行」と表示）。</li>
<li>2つ目の講座での横展開は未試験（設定とテーマの差し替えで動く構造まで）。ダークテーマは未実装。</li>
<li>学習記録は端末内のみ（ログイン・同期・計測なし）。</li>
</ul>
<p class="meta">作成：Claude Code（WR-00 母艦フェーズA）。教材の著作物を含むため、監査以外の目的で共有しないでください。</p>
</div></body></html>`;
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('hub written');
