# Intay 要件定義（Phase 0）

> 状態: 草案（確認事項 Q1〜Q6 回答済み・利用側アプリの調査待ち） ｜ 作成日: 2026-12-03

## 1. 目的

Day.js に近い API を、Temporal と Intl の上に独自実装する。移行対象プロジェクトの Day.js 依存を、import の差し替えだけで外せることを最優先の受け入れ条件とする。

## 2. 移行対象の利用状況（調査結果）

### 2.1 依存のかたち

- 移行対象プロジェクトは UI 部品ライブラリ。`dayjs` を `peerDependencies` に置いている
- Day.js を包んだモジュールを 2 つ公開している
  - **ラッパー**: `customParseFormat` / `isSameOrAfter` / `isSameOrBefore` / `isBetween` / `relativeTime` を当て、`ja` ロケールにした `dayjs` を default export する。import した時点で、グローバルな `dayjs` に作用する（副作用）
  - **プラグインの再 export**: 上の 5 つに `duration` を加えた 6 つ。`duration` だけはラッパーが当てず、使う側が `dayjs.extend(duration)` で当てる
- 内部で Day.js を使うファイル: 10 ファイル・約 3,200 行（カレンダー・日付入力・期間選択・日付書式・相対時間・検証・差分計算）
- **利用側アプリ**はラッパーを直に import している（過去の調査で 31 件）。日付書式部品の `format` 属性には Day.js の書式をそのまま渡している（同 116 件）。**利用側アプリのコードは今回の調査範囲外（手元にない）**

### 2.2 過去の判断との関係

移行対象プロジェクトには「Day.js を残す」という設計判断の記録（2026-11-13）がある。却下理由は次のとおり。

1. Temporal が Baseline 外（Safari の正式版が未対応）
2. 互換を最優先にすると、Day.js 本体と 6 プラグインの細かな挙動まで合わせることになり、Day.js を書き写して保守するのと変わらない
3. 部品の中だけ置き換えると、日付の扱いが 2 通りになる

Intay はこの判断を見直す計画にあたる。移行（Phase 8）の前に、移行対象プロジェクト側で判断を更新する記録が必要になる。1. については、Safari も対応予定のため、全対象ブラウザで使える前提で進める（[ADR 0001](decisions/0001-assume-temporal-everywhere.md)）。2. への答えとして、Intay は **実際に使われている範囲だけ** を互換の対象にする（[compatibility.md](./compatibility.md)）。

## 3. 機能要件

### 3.1 必須（移行対象が使っている）

| 区分 | API |
|---|---|
| 生成 | `dayjs()` / `dayjs(undefined)`（現在）、`dayjs(null)`（不正）、`dayjs(string)`、`dayjs(Date)`、`dayjs(Dayjs)`、`dayjs(string, format)`、`dayjs(string, format, true)`（厳密） |
| 取得・設定 | `year()` `month()` `date()` `day()` `hour()` `minute()` `second()`（取得と設定の両方）、`daysInMonth()` |
| 算術 | `add` / `subtract`（`year` `month` `day` `hour` `minute` `second`） |
| 境界 | `startOf` / `endOf`（`year` `month` `day`） |
| 比較 | `isBefore` `isAfter` `isSame` `isSameOrAfter` `isSameOrBefore`（単位 `year` `month` `day` `second` と単位なし）、`isBetween(a, b, 'day', '[]')` |
| 差分 | `diff(other, unit)`（`year`〜`second`。小数なし） |
| 変換 | `format()`、`toDate()`、`valueOf()`、`clone()`、`isValid()` |
| 相対時間 | `to(other, true)`、`from(other)`（`ja` の表記。Day.js と同じ文字列表で出す: [ADR 0003](decisions/0003-relative-time-table.md)） |
| 期間 | `dayjs.duration(90, 'minutes').asHours()` |
| ロケール | `dayjs.locale()`（取得）。`'ja'` の設定は `createIntay({ locale: 'ja' })` で行う。`dayjs.extend()` は提供せず、機能を組み込む（[ADR 0002](decisions/0002-instance-scoped-locale.md)） |
| 型 | `dayjs.Dayjs`、`dayjs.OpUnitType` |

### 3.2 書式トークン（移行対象の内部で使っているもの）

`YYYY` `M` `MM` `D` `DD` `dd` `dddd` `HH` `mm` `ss`、未知の英字（例: `T`）はそのまま出す。

利用側アプリが `format` 属性に渡す書式は未調査（リポジトリを用意してもらい、届いたら反映する）。計画書の初期トークン（`YY` `MMM` `MMMM` `ddd` `d` `H` `h` `hh` `m` `s` `SSS` `A` `a` `Z` `ZZ`）と `[...]` のエスケープまで含めて対応する。

### 3.3 解析書式（`customParseFormat` 相当）

`YYYY-MM-DD` `YYYY-MM` `YYYY-MM-DD HH:mm` `YYYY-MM-DD HH:mm:ss` `YYYY/MM/DD`。厳密モードあり・なしの両方。

### 3.4 対象外（現時点）

UTC / timezone プラグイン、週番号、四半期、`localeData`、`ja` / `en` 以外のロケール。必要になってから Phase 7 で検討する。

## 4. 非機能要件

- ランタイム依存ゼロ。ESM のみ。TypeScript の型定義を同梱する
- ポリフィルなし。Temporal と `Intl.DurationFormat` が無い環境は非対応とする
- 不変（すべての操作が新しいインスタンスを返す）
- Intl formatter はキャッシュする（上限付き）

## 5. 実行環境の状況（2026-12-03 時点）

| 環境 | Temporal | Intl.DurationFormat |
|---|---|---|
| Chrome | 144 以降 | 対応 |
| Firefox | 139 以降 | 対応 |
| Safari 正式版 | **未対応**（Technology Preview と 27.3 ベータで対応との報告） | 対応 |
| Node.js 24（手元） | **未対応**（`typeof Temporal === 'undefined'`） | 対応 |
| Node.js 26 | 対応 | 対応 |

- 開発とテストには Node.js 26 以上か、実ブラウザ（Chrome / Firefox）が必要。手元には nvm で Node.js 26.14.0 を導入済み
- Safari も対応予定のため、全対象ブラウザで Temporal が使える前提で進める。移行（Phase 8）の時期は Baseline 入りで縛らない（[ADR 0001](decisions/0001-assume-temporal-everywhere.md)）

## 6. 未決事項

[architecture.md の「残っている確認事項」](./architecture.md#残っている確認事項) を参照。
