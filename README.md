# Intay

Day.js と同じ I/F を持つ日時ライブラリ。日時の計算は Temporal、表示は Intl に任せる。ランタイム依存はゼロ。

## 動作環境

`Temporal` と `Intl.DurationFormat` がある環境で動く。ポリフィルは同梱していない。

| 環境 | 対応（2026-12-16 時点） |
|---|---|
| Chrome | 144 以降 |
| Firefox | 139 以降 |
| Node.js | 26 以降 |
| Safari | 27.3 以降 |

これより古い版では、日時を作るときにエラーを投げる（避け方は [docs/api.md §2](docs/api.md#ライブラリに組み込むとき)）。iOS・iPadOS では、ほかのブラウザも Safari と同じエンジンで動くので、OS が 27.3 以降である必要がある。

ブラウザ向けにビルドするだけなら、ビルドに使う Node.js の版は問わない。

## インストール

```sh
npm install @piayo/intay
```

1.0 より前は、マイナーの版（0.3 → 0.4）で I/F を変えることがある。`^0.3.0` のような範囲に、0.4.0 は入らない。上げるときは、[CHANGELOG.md](CHANGELOG.md) を確かめる。

### TypeScript の設定

`target` か `lib` が `ES2025` 以降なら、設定は要らない（TypeScript 6 以降）。

それより古いときは、`'Intl' has no exported member named 'DurationFormatOptions'` と出る。`tsconfig.json` の `lib` に `ES2025.Intl` を足す。

```json
{ "compilerOptions": { "lib": ["ES2022", "DOM", "DOM.Iterable", "ES2025.Intl"] } }
```

`skipLibCheck` が `true` のときは要らない。TypeScript 5.9 以前では、`skipLibCheck` を `true` にする。

## 使い方

import して、そのまま使う。

```ts
import { intay } from "@piayo/intay";

intay("2026-12-04").add(1, "month").startOf("month").format("YYYY-MM-DD"); // "2027-01-01"
intay("2026-12-04 10:00").isSame("2026-12-04 23:00", "day");              // true
intay("2026-12-04").format("dddd, MMMM D");                               // "Friday, December 4"
intay.duration(90, "minutes").asHours();                                  // 1.5
```

インスタンスは不変（immutable）。どの操作も新しいインスタンスを返し、元は変えない。

全 API は [docs/api.md](docs/api.md)。

### UTC とタイムゾーン

```ts
import { intay } from "@piayo/intay";

intay.utc("2026-12-04 10:00").format();                    // "2026-12-04T10:00:00Z"
intay.tz("2026-12-04 10:00", "America/New_York").format(); // "2026-12-04T10:00:00-05:00"
```

夏時間をまたぐ計算も、そのタイムゾーンの規則で行う。詳しくは [docs/api.md §17](docs/api.md#17-utc-とタイムゾーン)。

### 日本語で出す

曜日・月の名前と相対時間の言葉は、既定では英語（`en`）。日本語のロケールは別のファイルにあるので、アプリの最初に import して、`intay.locale("ja")` を 1 度呼ぶ。その後に作る日時が日本語になる。

```ts
import { intay } from "@piayo/intay";
import "@piayo/intay/locale/ja";

intay.locale("ja");

intay("2026-12-04").format("YYYY年M月D日(dd)"); // "2026年12月4日(金)"
intay("2026-12-01").from(intay("2026-12-04")); // "3日前"
```

- import するのは、アプリで 1 か所だけでよい。import しただけでは、既定は `en` のまま。import せずに `"ja"` を使うと、`TypeError` を投げる
- `locale(name)` は、実行中に呼んでもよい。利用者が選んだ言語に合わせて切り替えられる
- 1 か所だけ変えるなら、インスタンスの `locale()` を使う: `intay("2026-12-04").locale("en")`
- `ja` と `en` のほかの言語は、規則を渡して足せる（[docs/api.md §13.2](docs/api.md#132-ロケールを足す)）
- 設定をほかと分けたいときは、`createIntay()` で別の関数を作る（[docs/api.md §13.1](docs/api.md#131-createintayoptions)）

## Day.js からの移行

呼び出しの多くはそのまま動く。書き換えるのは次の 4 つ。

```ts
// 前
import dayjs from "dayjs";
import "dayjs/locale/ja";
import relativeTime from "dayjs/plugin/relativeTime";
dayjs.extend(relativeTime);
dayjs.locale("ja");

// 後
import dayjs from "@piayo/intay";
import "@piayo/intay/locale/ja";
dayjs.locale("ja");
```

- import の行: `"dayjs"` を `"@piayo/intay"` に変える
- ロケールの import: `"dayjs/locale/ja"` を `"@piayo/intay/locale/ja"` に変える。`dayjs.locale("ja")` はそのまま
- プラグインの import と `extend()`: 消す。必要な機能は最初から入っている
- 型の `dayjs.Dayjs`: `dayjs.Intay` に書き換える

I/F の違いと範囲の外の機能は、[docs/compatibility.md](docs/compatibility.md) にまとめている。

### AI に任せる

移行手順の skill を同梱している。AI はこれに沿って、使っている API の棚卸し、可否の判断、置き換え、確認、報告までを行う。

Claude Code で使うときは、skill へのシンボリックリンクをプロジェクトに張る。コピーしないので、Intay を更新すると skill も同じ版になる。

```sh
mkdir -p .claude/skills
ln -s ../../node_modules/@piayo/intay/skills/migrate-from-dayjs .claude/skills/migrate-from-dayjs
```

そのうえで「Day.js を Intay に移行して」と頼む。ほかの AI ツールでは、`node_modules/@piayo/intay/skills/migrate-from-dayjs/SKILL.md` を読ませる。

## 安全のために

- ランタイム依存はない。インストールしても、ほかのパッケージは入らない
- インストールのときに動くスクリプトはない
- 実行中に、通信・ファイルの読み書き・コードの組み立て（`eval` など）をしない
- 同梱の skill は、AI への指示として読まれる。Intay を更新したら、skill の差分も確かめてから使う

上の 3 つは、公開する tarball を作るたびに検査している。

## ライセンス

MIT。変更履歴は [CHANGELOG.md](CHANGELOG.md)。

## 開発

開発とリリースの手順は、リポジトリの [CONTRIBUTING.md](https://github.com/piayo/intay/blob/main/CONTRIBUTING.md) と [AGENTS.md](https://github.com/piayo/intay/blob/main/AGENTS.md) にある。
