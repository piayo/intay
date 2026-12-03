# Intay アーキテクチャ（Phase 0 提案）

> 状態: 提案（合意待ち） ｜ 作成日: 2026-12-03

## 1. 内部表現

各インスタンスは `Temporal.ZonedDateTime | null` を 1 つ持つ（`null` は不正な日時）。

- タイムゾーンは生成時の `Temporal.Now.timeZoneId()`（システムのローカル時刻）。Day.js が `Date` のローカル時刻で動くのと合わせる
- `Instant` だけでは `startOf('day')` や `month()` が計算できない。`PlainDateTime` だけでは `valueOf()` と DST が扱えない。両方を満たすのは `ZonedDateTime`
- DST で存在しない時刻・重複する時刻は `disambiguation: 'compatible'`（`Date` と同じ挙動）

### 入力ごとの解釈

| 入力 | 解釈 |
|---|---|
| なし / `undefined` | `Temporal.Now.zonedDateTimeISO()` |
| `null` / 解析不能 | 不正 |
| `Date` / 数値 | `Instant` → ローカルの `ZonedDateTime` |
| オフセット付き ISO 文字列 | `Instant` として解析 → ローカルへ |
| オフセットなしの文字列（`2026-12-03`・`2026-12-03 10:00`） | `PlainDateTime` として解析 → ローカルで `ZonedDateTime` に |
| `Temporal.Instant` / `ZonedDateTime` | そのまま（`ZonedDateTime` はローカルへ） |
| `Temporal.PlainDate` / `PlainDateTime` | ローカルの 0 時 / その時刻 |

## 2. モジュール構成

計画書の初期案より平らにする（必要な API が少ないため）。

```text
src/
├── index.ts          # createIntay()、default export（関数 + namespace）、型
├── instance.ts       # Intay クラス: 取得・設定・算術・境界・比較・diff・変換
├── create.ts         # 入力 → ZonedDateTime | null
├── units.ts          # 単位名の正規化（'day' 'days' 'd' など）
├── format.ts         # 書式トークンの字句解析と出力
├── parse.ts          # customParseFormat 相当
├── locale/
│   ├── index.ts      # 現在のロケール、ロケール表の取得・キャッシュ
│   ├── ja.ts         # 相対時間の文字列表（Day.js と同じ形）
│   └── en.ts
├── relative.ts       # from / to / fromNow / toNow
└── duration.ts       # 別 export。Temporal.Duration を包む
```

依存の向き: `index → instance → (create, format, parse, relative) → (units, locale)`。`duration` は `units` と `locale` だけに依存する。循環なし。

## 3. 主要な実装方針

- **算術**: 日以上の単位は `ZonedDateTime.add({ months })`（暦の加算。DST の日も 1 日は 1 日）、時以下は経過時間の加算。Day.js と同じ区別
- **境界**: `startOf('day')` は `zdt.startOfDay()`、月・年は `with({ day: 1 })` 後に `startOfDay()`。`endOf` は次の境界から 1 ミリ秒引く
- **比較**: 単位なしは `Instant` の比較、単位ありは `startOf(unit)` 同士の比較（Day.js と同じ定義）
- **書式**: 書式文字列を一度だけ字句解析してトークン列にし、上限付きキャッシュ（LRU 100 件程度）に入れる
- **ロケール表**: 月名・曜日・午前午後を、ロケールごとに `Intl.DateTimeFormat` から一度だけ作る
- **ロケール**: モジュール単位の可変状態を持たない。`createIntay({ locale })` で既定のロケールを決めた関数を作り、各インスタンスがロケールを持つ。`extend()` は提供せず、必要な機能は組み込む（[ADR 0002](decisions/0002-instance-scoped-locale.md)）
- **相対時間**: Day.js と同じ文字列表と閾値を持つ（[ADR 0003](decisions/0003-relative-time-table.md)）
- **型**: `dayjs.Dayjs` と `dayjs.OpUnitType` を使えるよう、`function dayjs()` と `namespace dayjs` を合成して default export する

## 4. 開発環境（Phase 1 の案）

| 用途 | 案 | 理由 |
|---|---|---|
| 言語 | TypeScript | |
| Node.js | 26（`.nvmrc` で固定） | Temporal が使える最初の LTS 系。手元には nvm で導入済み（v26.14.0） |
| ビルド | `tsc` のみ（または tsdown） | 依存ゼロのライブラリなのでバンドラーは不要 |
| テスト | Vitest（Node.js 26）と Vitest Browser Mode（Playwright: Chromium / Firefox / WebKit） | 移行対象と同じ道具。WebKit も対象として扱う（[ADR 0001](decisions/0001-assume-temporal-everywhere.md)） |
| 比較テスト | `dayjs` を devDependencies に入れ、同じ入力で結果を比べる | |
| Lint / Format | oxlint / oxfmt | 移行対象と揃える |
| タイムゾーン固定 | `TZ=Asia/Tokyo` と、DST 検証用に `TZ=America/New_York` | |

## 確認事項への回答（2026-12-03）

| # | 論点 | 回答 | 記録 |
|---|---|---|---|
| Q1 | 過去の判断との関係 | Safari も対応予定。Temporal は全対象ブラウザで使える前提で進める | [ADR 0001](decisions/0001-assume-temporal-everywhere.md) |
| Q2 | 利用側アプリの調査 | リポジトリを用意してもらう。届いたら書式とメソッドを [compatibility.md](compatibility.md) に反映する | **未完了**（場所の連絡待ち） |
| Q3 | グローバルな副作用 | グローバル状態にせず、インスタンス単位にする | [ADR 0002](decisions/0002-instance-scoped-locale.md)（`createIntay({ locale })` 案で合意） |
| Q4 | 相対時間の表記 | (a) Day.js と同じ文字列表と閾値を持つ | [ADR 0003](decisions/0003-relative-time-table.md) |
| Q5 | リポジトリ | GitHub にはまだ作らない。当面ローカルのみ。npm 公開も未定 | — |
| Q6 | Node.js | nvm で Node.js 26 を導入（v26.14.0、Temporal 動作確認済み） | — |

## 残っている確認事項

1. **利用側アプリのリポジトリ（Q2 の続き）**: 用意できたら、手元の場所を教えてください。
