# 学びの母艦 フェーズA（WR-00 言葉の錬金術）

複数の専門講座に横展開できる教育プラットフォームの「母艦」と共通デザインシステム。代表5画面だけを実教材で実装した試作です（全ページ移行・公開・決済・配信は対象外）。

## 起動（ローカル）
```
cd phaseA
node build/extract.mjs courses/WR-00   # 原本 → 講座データ(JSON)
node build/render.mjs courses/WR-00    # 講座データ + 母艦 → dist/
python3 -m http.server 8791 --bind 127.0.0.1
# ブラウザーで http://127.0.0.1:8791/dist/
```
外部ライブラリ不要（Node 18以上・標準ライブラリのみ）。検証だけ `qa/` で Playwright と axe-core を使う。

## 検証
```
cd qa && npm install
node verify.mjs http://127.0.0.1:8791/   # 32項目の自動試験 → reports/test-results.json
node report.mjs                           # 原本対応表・差分一覧・試験ログ・manifest を生成
node shots.mjs http://127.0.0.1:8791/dist/ reports/screens [--demo]
```

## 構成（教材データとデザインを分離）
| フォルダ | 役割 |
|---|---|
| `source/WR-00/` | 原本（ZIP解凍・読み取り専用）。`source-sha256.txt` が台帳 |
| `courses/WR-00/` | 講座設定 `course.config.json`・テーマ `theme.json`・抽出データ `data/*.json`（原文＋抽出元の行・SHA-256） |
| `platform/` | 講座に依存しない母艦：`tokens/base.json`・`css/platform.css`・`js/*.js` |
| `build/` | 抽出・生成スクリプト（冪等。dist は毎回作り直す） |
| `dist/` | 生成物（購入者向けのみ。02-sales・05-quality・ZIP・manifestは含めない） |
| `qa/` | 検証・スクリーンショット・提出レポート（`qa/reports/`） |
| `docs/` | 参考サイト分析・計画書 |

## 講座・教材を追加するとき
- 章を移行：`course.config.json` の `migrated` に「原本パス → 新ルート」を足し、ページ定義を追加。章数・レッスン数はコードに固定していない（原本の skill-map から抽出）。
- 別講座：`courses/XX-00/` を作り、`theme.json`（色）と `course.config.json` を用意して `node build/render.mjs courses/XX-00`。保存領域は `course_id` ごとに分かれる。
- 本文は原本HTMLの article を無加工で取り込む。文章をAIで生成・整形しない。著者資料は `05-quality/author-content-intake.md` に従い教材正本を更新してから取り込む。

## 保存について
学習記録（レッスン完了・読了位置・演習の判定・行動管理）はブラウザーの localStorage（`WR-00:platform:v1`）に保存。原本ワークの保存キー（`WR-00:WR-00-copy-work` 等）はそのまま。ログイン・同期・分析は未実装。
