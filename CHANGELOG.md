# 変更履歴

版ごとの変更を書く。I/F を変えたとき、同じ入力の結果を変えたときは、必ず書く。

版の番号は Semantic Versioning に従う。0.x の間は、マイナーの版（0.1 → 0.2）で I/F を変えることがある。

## 0.3.0（未公開）

- パッケージの名前を `@piayo/intay` から `intay` に変えた（PLT-6）。`@piayo/intay` は取り下げる
  - 入れ替えるには、`npm uninstall @piayo/intay && npm install intay` を実行し、import の先を `"@piayo/intay"` から `"intay"` に変える
- コードの変更はない

## 0.2.0（2026-12-09）

- 名前付きの export `intay` を足した。`import { intay } from "@piayo/intay"` と書いて、そのまま使える。default export と同じ関数で、既定のロケールは `en`
- `intay.locale("ja")` で、既定のロケールを変えられるようにした。変えたあとに作る日時と期間に効く
  - 0.1.x では、名前を渡しても何も変えず、今の名前を返していた（型ではエラー）
  - `createIntay()` で作った関数も同じ。既定のロケールは関数ごとに持ち、ほかの関数には効かない
- README と [docs/api.md](docs/api.md) を、`intay` を import して使う形から始めるように直した。`createIntay()` の説明は、ロケールの節に移した
- 移行の skill を、モジュールを作らずに import の行を変える形に直した
- これまでの書き方（default export・`createIntay()`）は、そのまま使える

## 0.1.1（2026-12-08）

- `package.json` に、リポジトリの URL（`repository`・`homepage`・`bugs`）を足した
- README の「開発」から、リポジトリの文書へリンクした
- コードの変更はない

## 0.1.0（2026-12-08）

最初の版。パッケージの名前は `@piayo/intay`。

- Day.js と同じ I/F の日時と期間。使える API は [docs/api.md](docs/api.md)
  - 生成、取得・設定、`add`・`subtract`、`startOf`・`endOf`、比較、`diff`、書式、書式を指定した解析、相対時間、期間
  - ロケールは `ja` と `en`
- Day.js との違いと、範囲の外の機能は [docs/compatibility.md](docs/compatibility.md)
- Day.js からの移行手順（AI 向けの skill）を同梱
- 動作環境: Temporal と `Intl.DurationFormat` がある環境。ランタイム依存はない。ESM のみ
