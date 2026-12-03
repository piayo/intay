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
├── index.ts          # default export（関数 + namespace）、型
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
- **型**: `dayjs.Dayjs` と `dayjs.OpUnitType` を使えるよう、`function dayjs()` と `namespace dayjs` を合成して default export する

## 4. 開発環境（Phase 1 の案）

| 用途 | 案 | 理由 |
|---|---|---|
| 言語 | TypeScript | |
| ビルド | `tsc` のみ（または tsdown） | 依存ゼロのライブラリなのでバンドラーは不要 |
| テスト | Vitest（Node.js 26）と Vitest Browser Mode（Playwright: Chromium / Firefox / WebKit） | 移行対象と同じ道具。WebKit は Safari が対応するまで失敗を「既知」として扱う |
| 比較テスト | `dayjs` を devDependencies に入れ、同じ入力で結果を比べる | |
| Lint / Format | oxlint / oxfmt | 移行対象と揃える |
| タイムゾーン固定 | `TZ=Asia/Tokyo` と、DST 検証用に `TZ=America/New_York` | |

## 確認したいこと

実装の前に決めたい点。

1. **過去の判断との関係**: 移行対象プロジェクトでは「Temporal が Baseline に入るまで Day.js を残す」と決めています。Intay の開発はその判断と別に進め、移行（Phase 8）は Safari の正式版が Temporal に対応してから、移行対象側で判断を更新して行う、という整理でよいですか。
2. **利用側アプリの調査**: 利用側アプリ（ラッパーの直接 import 31 件、書式属性 116 件）のコードは手元にありません。実際の書式とメソッドを互換性一覧に反映するため、リポジトリを用意できますか。それとも計画書の初期トークン一式で進めますか。
3. **グローバルな副作用**: Day.js のラッパーは import 時に `extend` と `locale('ja')` をグローバルに当てています。Intay でも `dayjs.locale('ja')` をグローバル状態として持つ方式でよいですか（推奨: はい。移行が import の差し替えだけで済みます）。
4. **相対時間の表記**: Intl.RelativeTimeFormat では `3日前` が `3 日前` になり、`数秒` や接尾辞なしの形も作れません。次のどちらにしますか。
   - (a) Day.js と同じ文字列表と閾値を持つ（推奨。表示が変わらない。表はロケールごとに 15 行ほど）
   - (b) Intl に任せ、表記の変化を互換性の差として受け入れる
5. **リポジトリ**: Intay は `~/github/intay` に置きました。GitHub にリポジトリを作りますか（公開範囲・作成先のアカウントも）。npm 公開の予定とパッケージ名（`intay` の空き状況）もあれば教えてください。
6. **Node.js**: 手元は Node.js 24 で、Temporal がありません。開発用に Node.js 26 を入れてよいですか。
