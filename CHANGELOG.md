# 変更履歴

版ごとの変更を書く。I/F を変えたとき、同じ入力の結果を変えたときは、必ず書く。

版の番号は Semantic Versioning に従う。0.x の間は、マイナーの版（0.1 → 0.2）で I/F を変えることがある。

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
