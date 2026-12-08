# Intay

Day.js と同じ I/F を持つ日時ライブラリ。日時の計算は Temporal、表示は Intl に任せる。ランタイム依存はゼロ。

## 動作環境

Temporal と `Intl.DurationFormat` がある環境で動く。ポリフィルは同梱していない。

| 環境 | 対応（2026-12-03 時点） |
|---|---|
| Chrome | 144 以降 |
| Firefox | 139 以降 |
| Node.js | 26 以降 |
| Safari | 正式版は未対応。対応する予定がある |

ブラウザ向けにビルドするだけなら、ビルドに使う Node.js の版は問わない。

## インストール

```sh
npm install @piayo/intay
```

## 使い方

アプリの中で 1 度だけ関数を作り、それを import して使う。グローバルな設定はない。

```ts
// date.ts
import { createIntay } from "@piayo/intay";

export const intay = createIntay({ locale: "ja" });
```

```ts
import { intay } from "./date";

intay("2026-12-04").add(1, "month").startOf("month").format("YYYY-MM-DD"); // "2027-01-01"
intay("2026-12-04").format("YYYY年M月D日(dd)");                            // "2026年12月4日(金)"
intay("2026-12-04 10:00").isSame("2026-12-04 23:00", "day");              // true
intay("2026-12-01").from(intay("2026-12-04"));                            // "3日前"
intay.duration(90, "minutes").asHours();                                  // 1.5
```

インスタンスは不変（ immutable ）。どの操作も新しいインスタンスを返し、元は変えない。

全 API は [docs/api.md](docs/api.md)。

## Day.js からの移行

呼び出しの多くはそのまま動く。書き換えるのは次の 3 つ。

- import の行
- プラグインの `extend()`: 消す。必要な機能は最初から入っている
- ロケールのグローバル設定: `createIntay({ locale })` に置き換える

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
