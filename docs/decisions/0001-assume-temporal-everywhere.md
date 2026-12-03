# 0001. Temporal は全対象ブラウザで使える前提にする

- 状態: 採用
- 日付: 2026-12-03

## 背景

2026-12-03 時点で、Temporal は Chrome 144 以降・Firefox 139 以降・Node.js 26 で使えるが、Safari の正式版は未対応（Technology Preview と 27.3 ベータで対応との報告）。移行対象プロジェクトは「Temporal が Baseline に入るまで Day.js を残す」と決めている。

## 決定

- Safari も対応予定のため、**Temporal は対象ブラウザすべてで使える前提**で設計・実装する
- ポリフィルは同梱しない。Temporal が無い環境向けの代替経路も作らない
- 移行（Phase 8）の時期を Baseline 入りで縛らない。移行対象プロジェクト側の「Day.js を残す」判断は、移行時にその側で更新する

## 影響

- ブラウザテストの WebKit は「既知の失敗」扱いにせず、対象として扱う。Playwright の WebKit に Temporal が無い間の扱いは Phase 1 で実測して決める
- リリース前（Phase 9）に Safari 正式版の対応状況を確かめる（計画書 §2.5）
