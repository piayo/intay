# 変更履歴

版ごとの変更を書く。I/F を変えたとき、同じ入力の結果を変えたときは、必ず書く。

版の番号は Semantic Versioning に従う。0.x の間は、マイナーの版（0.1 → 0.2）で I/F を変えることがある。

## 0.5.0（2026-12-29）

- UTC とタイムゾーンを扱えるようにした（[docs/api.md §17](docs/api.md#17-utc-とタイムゾーン)）。プラグインは要らない
  - 関数: `intay.utc()`・`intay.tz()`・`intay.tz.guess()`・`intay.tz.setDefault()`
  - インスタンス: `utc()`・`local()`・`isUTC()`・`utcOffset()`・`tz()`・`offsetName()`
  - 型 `IntayTimezone` を足した
  - Day.js と違うところは [docs/compatibility.md](docs/compatibility.md) にある。主な違いは、夏時間をまたぐ計算でオフセットも変わること
- 書式を指定した解析で、`YY`・`h`・`hh`・`A`・`a` を読めるようにした（[docs/api.md §9.2](docs/api.md#92-書式を指定した解析)）。これまでは `TypeError` だった
- 関数 `intay.unix(seconds)`・`intay.isIntay(value)` を足した（[docs/api.md §3](docs/api.md#3-生成)）
- `diff()` で、四半期（`quarter`・`quarters`・`Q`）を数えられるようにした（[docs/api.md §8](docs/api.md#8-差分)）。型 `QUnitType` を足した
- `startOf(unit, false)` を `TypeError` にした。これまでは 2 番目の引数を黙って無視し、その単位の最初の時点を返していた（型ではエラー）。最後の時点には `endOf` を使う
- 日と週の `diff()` を、Node.js で約 3 倍速くした。結果は変わらない
- バンドルが gzip で約 1.3 kB 増えた

## 0.4.0（2026-12-29）

- **I/F の変更**: `ja` を本体から分けた。`ja` を使うには、`import "@piayo/intay/locale/ja"` を足す（[docs/api.md §13](docs/api.md#13-ロケール)）
  - アプリで 1 か所だけでよい。`intay.locale("ja")` や `createIntay({ locale: "ja" })` は、そのまま使える
  - 読み込まずに `"ja"` を渡すと、`TypeError` を投げる。型では見つからない
  - 既定のロケールは、これまでと同じ `en`
- `ja` と `en` のほかのロケールを、`createIntay()` の `locales` で足せるようにした（[docs/api.md §13.2](docs/api.md#132-ロケールを足す)）
  - 型 `LocaleRules`・`RelativeTimeRules`・`RelativeTimeText`・`RelativeTimeKey` を足した
  - 型 `Intay`・`Duration`・`IntayStatic`・`IntayOptions` は、足したロケールの名前を型引数に取る。省けば、これまでと同じ
- `Temporal` がない環境で日時を作ると、必要な環境を書いたエラーを投げるようにした。これまでは `Temporal is not defined`（`ReferenceError`）だった。`import` と `createIntay()` では投げない
- 相対時間（`from`・`to`・`fromNow`・`toNow`）を速くした。作ったばかりの日時の、差が 1 か月ほどまでの `fromNow()` は、Node.js と Chromium で約 3〜11 倍速い。結果は変わらない
- 型定義から `Temporal` の型を外した。`skipLibCheck` を付けていない利用側でも、`lib` に `ESNext.Temporal` を足さなくてよい。README に、TypeScript の設定の説明を足した
- ライブラリに組み込むときの注意（[docs/api.md §2](docs/api.md#ライブラリに組み込むとき)）と、版の範囲の決め方（README）を足した
- `"ja-JP"` のような地域付きの言語タグから、ロケールの名前を選ぶ例を足した（[docs/api.md §13](docs/api.md#13-ロケール)）

## 0.3.0（2026-12-28）

- `toDate()` が `Date` を返すオブジェクトを、生成・比較・`diff`・相対時間の入力に受けるようにした。Day.js のインスタンスなどを、そのまま渡せる（[docs/api.md §3](docs/api.md#3-生成)）
  - これまでは、不正な日時になっていた（型ではエラー）
  - 型 `IntayInput` に `{ toDate(): Date }` を足した

## 0.2.1（2026-12-16）

- 動作環境に Safari 27.3 以降を足した。Safari 27.3（2026-12-14 公開）で Temporal が使えるようになった
  - iOS・iPadOS では、ほかのブラウザも Safari と同じエンジンで動くので、OS が 27.3 以降である必要がある
- コードは変えていない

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
