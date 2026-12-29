---
name: migrate-from-dayjs
description: Day.js を使っているコードを Intay に移行する。「Day.js を Intay に置き換えて」「dayjs をやめたい」「dayjs から移行して」など、Day.js から Intay への移行・置き換え・その見積もりを頼まれたときに使う。
---

# Day.js から Intay への移行

Intay は Day.js と同じ I/F を持つ。多くの呼び出しはそのまま動き、書き換えるのは import と初期設定だけで済む。ただし、範囲の外の API があれば移行できない。最初に棚卸しをして、可否を判断してから書き換える。

## 仕様の在りか

推測で書かない。必ず、インストールされている版に同梱された文書を読む。

- `node_modules/@piayo/intay/docs/api.md`: 全 API。見出しや表に「未実装」とある API は、その版では使えない
- `node_modules/@piayo/intay/docs/compatibility.md`: Day.js との I/F の違い、未決の挙動、範囲の外

## 手順

### 1. 前提を確かめる

- `node_modules/@piayo/intay/package.json` があること。なければ、インストールしてよいかを利用者に聞く
- 実行環境に `Temporal` と `Intl.DurationFormat` があること
  - 対象のブラウザ（`browserslist` など）と Node.js の版（`engines` など）を確かめる
  - テストを動かす環境（Node.js、テスト用のブラウザ）も確かめる
  - ブラウザだけで動かす場合、インストールとビルドに使う Node.js の版は問わない。Intay は `engines` を書いていない
  - 満たさない環境が対象に含まれるなら、ここで止めて報告する

### 2. 棚卸しする（まだ何も変えない）

```sh
git grep -n -E "from ['\"]dayjs|require\(['\"]dayjs|import\(['\"]dayjs"   # import
git grep -n -E "\.extend\("                                             # プラグイン
git grep -n -E "dayjs/locale/|\.locale\("                               # ロケール
git grep -n -E "dayjs\.[A-Z][A-Za-z]+"                                  # 型（dayjs.Dayjs など）
git grep -n -E "\.(format|from|to|fromNow|toNow|diff|add|subtract|startOf|endOf|isSame|isBefore|isAfter|isBetween|isSameOrBefore|isSameOrAfter)\(" # 呼び出し
```

次を一覧にする。

- import している場所（Day.js を包んだ自前のモジュールがあるかどうかも）
- 外に公開しているもの（ライブラリの場合）: Day.js やプラグインの再 export、Day.js のインスタンスを受け渡す公開の関数と型、`peerDependencies`、文書に書いた「Day.js の書式」「Day.js が読める文字列」
- 当てているプラグイン
- ロケールの設定と、渡しているロケールの名前（用意してあるのは `"en"` と、読み込んで使う `"ja"` だけ。`"ja-JP"` は使えない）。`dayjs.locale(name, object)` のように、ロケールを登録・上書きしていないかも見る
- 使っている型
- 書式文字列と、書式を指定した解析の書式（解析では、書式の配列や、3 番目の引数のロケール名を渡していないかも見る）
- 使っているメソッドと単位（単位は、大文字や、`add`・`diff` に渡す `"D"`・`"date"` のような書き方がないかも見る）
- `utc`・`timezone` を使っているなら、夏時間をまたぐ計算、オフセット付きの文字列を `tz()` に渡す箇所、タイムゾーンが違う日時どうしの `diff`、`utcOffset()` に渡す文字列（どれも結果が違う。`compatibility.md`）
- `isBetween` の 4 番目の引数（`"()"`・`"[]"`・`"[)"`・`"(]"` のほかは使えない）
- `duration()` に渡している値（ISO 8601 の文字列は使えない。オブジェクトのキーは複数形だけ）と、`humanize()` の結果に頼っている箇所（Intay は現在時刻を見ないので、月と年の境にある長さで結果が違うことがある）
- 関数に渡している文字列の形（`"Dec 4 2026"` のような ISO 8601 でない形や、`Date#toString()` の結果を渡していないか）
- 外から受け取った書式文字列と日時の文字列を、そのまま渡している場所（属性・設定・API の応答など）。中身は検索では分からないので、場所を一覧にする

### 3. 可否を判断する

棚卸しの項目を、1 つずつ `api.md` と `compatibility.md` に照らす。

| 判定 | 例 | 対応 |
|---|---|---|
| そのまま動く | `api.md` に載っていて「未実装」でない | 何もしない |
| 書き換える | プラグイン、ロケールの設定、型の名前空間 | 手順 4・5 |
| 結果が変わる | `compatibility.md` の「I/F の違い」に当たる呼び出し（読めない形の文字列、表にない単位の名前など） | 場所と違いを利用者に報告し、直し方を確かめてから手順 5 で直す |
| 公開 I/F が変わる | プラグインの再 export（Intay にプラグインの実体はない）、公開の関数と型に出ている Day.js のインスタンス（受け取る側は、Intay の関数に渡せばそのまま読める。返す側は Intay のインスタンスに変わる）、外から受け取る書式文字列と日時の文字列 | 影響を受ける利用側と違いを利用者に報告し、進め方を確かめる |
| 移行できない | `weekOfYear`・`quarterOfYear` などの範囲の外のプラグイン、「未実装」の API、`ja`・`en` の文字列の上書き、書式・解析の範囲の外のトークン、解析に渡す書式の配列とロケール名の引数、`duration()` に渡す ISO 8601 の文字列 | **ここで止める** |

移行できない項目が 1 つでもあれば、書き換えを始めない。場所（ファイルと行）と理由を一覧にして利用者に報告し、進め方を聞く。代わりの実装を勝手に作らない。

### 4. import する先を決める

ふつうは、パッケージの関数をそのまま import する。モジュールは作らない。既定のロケールは `en` で、`locale(name)` で変えられる。どちらも Day.js と同じ。

```ts
import dayjs from "@piayo/intay"; // import { intay } from "@piayo/intay" とも書ける
import "@piayo/intay/locale/ja"; // ja を使うときだけ。アプリで 1 か所に書く
```

次のどちらかに当たるときだけ、Intay の関数を作るモジュールを 1 つ置く。

- Day.js を包んだ自前のモジュールがある: その中身だけを置き換える。呼び出し側の import は変えずに済む
- `dayjs.Dayjs` の形の型を、名前を変えずに使い続けたい: 新しく 1 つ作る。名前を変えてよければ、`dayjs.Intay` に書き換えるだけで済み、モジュールは要らない

関数の名前は、呼び出し側が使っている名前に合わせる。そうすれば差分が import の行だけになる。

```ts
import { createIntay } from "@piayo/intay";
import "@piayo/intay/locale/ja";
import type * as intay from "@piayo/intay";

// 既定のロケールを決める。作ったあとに dayjs.locale(name) で変えることもできる
const dayjs = createIntay({ locale: "ja" });

// 型を dayjs.Dayjs の形で使っている場合だけ要る。使っている型の名前に合わせる
declare namespace dayjs {
  type Dayjs = intay.Intay;
  type OpUnitType = intay.OpUnitType;
}

export default dayjs;
```

型の名前は、次のように対応する。

| Day.js の型 | Intay の型 |
|---|---|
| `Dayjs` | `Intay` |
| `ConfigType` | `IntayInput` |
| `UnitType`・`OpUnitType`・`QUnitType` | 同じ名前 |
| `ManipulateType` | `OpUnitType` |
| 期間のプラグインの `Duration` | `Duration` |
| `OptionType`・`PluginFunc` | ない。使っていれば、手順 3 の「移行できない」として扱う |

### 5. 置き換える

| Day.js | Intay |
|---|---|
| `import dayjs from "dayjs"` | 手順 4 で決めた先から import する（`"@piayo/intay"` か、作ったモジュール） |
| `import x from "dayjs/plugin/..."` と `dayjs.extend(x)` | 消す。`customParseFormat`・`isBetween`・`isSameOrAfter`・`isSameOrBefore`・`relativeTime`・`duration`・`utc`・`timezone` は本体に入っている |
| `import "dayjs/locale/ja"` | `import "@piayo/intay/locale/ja"` に変える。`en` は最初から入っているので、import は消す。ほかの言語は、`createIntay()` の `locales` で足す |
| `dayjs.locale("ja")`（設定・実行中の切り替え）と `dayjs.locale()`（取得） | そのまま |
| `dayjs.locale(name, object)`（ロケールの登録・上書き） | `ja`・`en` 以外の登録は、`createIntay()` の `locales` に書き換える（`api.md` の §13.2）。`ja`・`en` の上書きは使えない。手順 3 の「移行できない」として扱う |
| `dayjs.duration(...)`・`dayjs.unix(...)` | そのまま |
| `dayjs.isDayjs(value)` | `isIntay(value)` に変える |
| `dayjs(input, { locale })` | `dayjs(input).locale(name)` に変える |
| `startOf(unit, false)` | `endOf(unit)` に変える |

- `package.json` の依存に `@piayo/intay` を足す
- `dayjs` を `peerDependencies` に置いているライブラリなら、その扱いを利用者に確かめる。利用者側のプロジェクトにも影響する
  - アプリが `dayjs.locale(name)` で決めたロケールにライブラリが従う作りなら、移行後も、アプリとライブラリが同じ `@piayo/intay` の実体を import する必要がある（`peerDependencies` に置く）
- バンドラーの設定（`external`・`globals`・事前バンドルの一覧など）に `dayjs` があれば、合わせて直す

### 6. 確かめる

- 型検査・lint・テストを回す。日時のテストは、プロジェクトが決めているタイムゾーンで回す
- テストが失敗したら、`compatibility.md` の「I/F の違い」と「未決の挙動」に当たるかを調べる
- テストの期待値は、黙って書き換えない。差の内容を報告して、どちらに合わせるかを利用者に聞く
- プラグインを当てたこと自体を確かめるテスト（`extend` を呼ぶ、当てる前は使えないことを確かめる）は、成り立たなくなる。消すか書き換えるかを利用者に確かめる
- 画面がある場合は、日付を表示する画面を開いて見比べる

### 7. Day.js を外す

- `package.json` から `dayjs` を消し、ロックファイルを更新する
- `git grep -n dayjs` で、残っている参照がないことを確かめる
  - 手順 4 で関数名に `dayjs` を残した場合は、その名前が残る
- できれば、移行の前後でバンドルサイズを比べる。目安は `compatibility.md` の「バンドルサイズ」にある

### 8. 報告する

次をまとめる。

- 置き換えたファイルの数
- 消したプラグインとロケールの設定
- 書き換えたロケールの切り替え
- テストの結果
- Day.js と結果が違った箇所と、その扱い
- 残した課題

## してはいけないこと

- `api.md` にない API や「未実装」の API を、推測で使う
- 移行できない項目があるのに、書き換えを始める
- テストの期待値を、報告せずに書き換える
- Day.js と Intay が混ざった状態で、完了とする（段階的な移行を利用者が決めた場合は除く）
