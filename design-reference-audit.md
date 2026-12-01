# WR-00 フェーズA｜デザイン参照分析（design-reference-audit）

調査日：2026-12-01 / 調査者：Claude Code / 方式：各URLをWebFetchで取得し、本文テキストとHTML構造から分析。
**重要な制約：ブラウザーでの実画面キャプチャ・ログイン後画面は未確認。** 下記の「観察」はページ本文の記述に基づく。見た目（余白px・色値）は計測していない。依頼者提供スクリーンショット（reference-images/）は未受領。

| 参考URL | 閲覧可否 | 観察したこと（本文記述ベース） | 採用する点 | 採用しない点 | WR-00での適用 |
|---|---|---|---|---|---|
| linear.app/now/behind-the-latest-design-refresh | 可（HTTP 200） | 「Don't compete for attention you haven't earned」。サイドバーを一段暗く、タブ小型化、罫線は角を丸めコントラストを下げる（Structure should be felt not seen）。アイコン削減。寒色→彩度を抑えた暖色寄りグレー。トークンをJSONで管理し新旧比較 | 主作業領域を主役、ナビを一段後退／罫線の弱化／装飾アイコン削減／トークンJSON管理 | ダーク基調、Linear固有アイコン・配色 | 全画面の階層原理、デザイントークンのJSON化 |
| linear.app/changelog/2026-03-12-ui-refresh | 可 | 「calmer, more consistent interface」。ヘッダー・ナビ・表示操作の統一。ショートカット統一 | 全画面でヘッダー・ナビ・操作位置を固定 | Enterprise機能等の製品仕様 | 共通シェル（AppShell）の位置固定 |
| gitbook.com/docs/ | 可 | 「What are you trying to do?」で目的別入口。主CTAと副CTAの分離。末尾「Keep going」カード | 目的別入口／主副CTA分離／次へ進むカード | 製品の配色・ロゴ | 学習ホームの「次の一歩」、章末の次導線 |
| gitbook.com/…/documentation-structure-tips | 可 | H1〜H4の一貫使用、下位ページは最大2階層、「On this page」目次、全体検索、重要情報は画像でなくテキストで。Diátaxis 4分類 | 浅い階層／ページ内目次／横断検索／テキスト優先 | — | 長文教材の目次・見出し規則、ステーションの用途分類 |
| help.codecademy.com/…Updates-to-your-Dashboard | **不可（HTTP 403）** | 未確認 | — | — | 未確認として扱う。依頼者スクショがあれば補完 |
| help.codecademy.com/…Learning-Environment | **不可（HTTP 403）** | 未確認 | — | — | 同上 |
| brilliant.org/about/ | 可 | 「Each lesson focuses on a single concept」、即時の個別フィードバック、事前に問う（asks instead of tells）、練習は低リスクの小テスト、ヒントは段階的に外す。Streaks/Leaguesあり、レベル表示は「reductive view」と自認 | 1単位1概念／先に問う→即時フィードバック→理由→再挑戦／低リスク | リーグ・XP等の過度なゲーミフィケーション、数学教材 | 演習ラボの状態遷移 |
| brilliant.org/ | 可 | 役割で入口を分岐、初回診断→学習計画、「mastered / still needs work」を並べる | 習得済み／要復習の並置 | 対話AIチューター（WR-00は外部AI非接続） | 進捗ページの「できた／要復習」 |
| notion.com/help | 可 | 冒頭に検索、「Popular topics」と「Browse by use case」の2軸、左に階層カテゴリ、「Still have questions?」で次の行動 | 検索＋2軸入口＋解決しない場合の導線 | 製品イラスト・UI | 実践支援ステーション |
| readwise.io/read | 可（製品LP） | distraction-free reading、キーボード読書、ハイライト第一級、全文検索、Markdown書き出し、Daily Review | 集中読書モード／キーボード移動／書き出し | 同期・AI・ハイライト共有（未実装を実装済み表示しない） | 長文教材の読書モード・既読位置の復元 |
| styleguide.mailchimp.com | 可（トップのみ） | 用途別トピック分割、全体検索可能、「Go to Section」常設 | 用途別に引ける知識構造 | 文章・イラスト（CC BY-NC。転載しない） | 将来の技法辞典の構造 |

## 最優先の利用者課題（各画面1つ）
1. 学習ホーム：「今日、何を1つやればいいか」が5秒で分かること
2. 長文教材（第7章 約6万字）：迷子にならず、中断しても同じ位置から再開できること
3. 演習ラボ：選ぶ→結果→理由→再挑戦が1画面で完結すること
4. 実践支援ステーション：困りごとから30秒以内に「最初の行動」と道具に着くこと
5. 行動管理：今日のタスクを完了にし、次回の再開位置が残ること
