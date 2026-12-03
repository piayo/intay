# Day.js 互換性一覧（Phase 0）

> 状態: 草案 ｜ 作成日: 2026-12-03 ｜ 使用件数は移行対象プロジェクトの src（テスト除く）での目安

## 1. API

| API | 使用 | Intay 対応 | 優先度 | 注意点 |
|---|---:|---|---|---|
| `dayjs()` / `dayjs(undefined)` | 多数 | 対応 | 高 | 現在時刻 |
| `dayjs(null)` | 3 | 対応 | 高 | 不正な日時になる（`isValid() === false`） |
| `dayjs(string)` | 多数 | 対応 | 高 | ISO 形式と `YYYY-MM-DD HH:mm:ss` 形式。日付だけの文字列は**ローカル時刻の 0 時**（`Date` の UTC 解釈と違う点に注意） |
| `dayjs(Date)` / `dayjs(Dayjs)` | 数件 | 対応 | 高 | |
| `dayjs(str, fmt[, strict])` | 9 | 対応 | 高 | `customParseFormat` 相当を本体に含める |
| `year()` `month()` `date()` `day()` `hour()` `minute()` `second()` | 多数 | 対応 | 高 | `month()` は 0 始まり、`day()` は日曜 0（Temporal は月 1 始まり・月曜 1 なので変換する） |
| 上記の setter（`.month(3)` など） | 約 15 | 対応 | 高 | 範囲外の値は繰り上がる（Day.js の `Date` 準拠の挙動） |
| `daysInMonth()` | 1 | 対応 | 高 | |
| `add` / `subtract` | 約 50 | 対応 | 高 | 月末: 1/31 + 1 か月 = 2/28（Day.js と Temporal の `constrain` が一致） |
| `startOf` / `endOf` | 約 20 | 対応 | 高 | `endOf` は `.999` ミリ秒 |
| `isBefore` / `isAfter` / `isSame` | 約 40 | 対応 | 高 | 単位指定あり。引数に文字列も受ける |
| `isSameOrAfter` / `isSameOrBefore` | 約 8 | 対応（本体に含める） | 高 | |
| `isBetween(a, b, unit, '[]')` | 1 | 対応（本体に含める） | 高 | 包含指定 `()` `[]` `[)` `(]` |
| `diff(other, unit)` | 1 | 対応 | 高 | 月・年は Day.js 独自の月差アルゴリズムに合わせる（後述） |
| `clone()` | 2 | 対応 | 高 | 不変なので自分自身を返してよい |
| `isValid()` | 約 15 | 対応 | 高 | |
| `format()` | 約 40 | 対応 | 高 | 「2. 書式トークン」参照 |
| `toDate()` / `valueOf()` | 3 | 対応 | 高 | |
| `to(other, true)` / `from(other)` | 2 | 対応 | 高 | Intl では表記が合わない（「4. 相対時間」） |
| `dayjs.duration()` / `asHours()` | 1 | 対応 | 中 | 計画書の `as*` 一式と `humanize()` |
| `dayjs.extend(plugin)` | 6 | 互換用に提供 | 高 | 「5. プラグイン」 |
| `dayjs.locale()` | 2 | 取得のみ | 高 | `ja` / `en` のみ。設定は `createIntay({ locale })`（ADR 0002） |
| 型 `dayjs.Dayjs` / `dayjs.OpUnitType` | 多数 | 対応 | 高 | `import dayjs` で名前空間として使えるよう、関数と namespace を合成する |
| `fromNow()` / `toNow()` | 0 | 対応 | 中 | `from` / `to` の派生 |
| `toISOString()` / `unix()` | 0 | 対応 | 低 | |
| UTC / timezone | 0 | 未対応 | — | Phase 7 で検討 |
| week / quarter / localeData | 0 | 未対応 | — | 同上 |

## 2. 書式トークン

| トークン | 内部使用 | 実装 | ja の出力 |
|---|---|---|---|
| `YYYY` / `YY` | ○ / — | 数値 | |
| `M` / `MM` | ○ / ○ | 数値 | |
| `MMM` / `MMMM` | — | ロケール表 | `11月` |
| `D` / `DD` | ○ / ○ | 数値 | |
| `d` | — | 数値 | |
| `dd` | ○ | ロケール表 | `金` |
| `ddd` | — | ロケール表 | `金` |
| `dddd` | ○ | ロケール表 | `金曜日` |
| `H` `HH` `h` `hh` `m` `mm` `s` `ss` `SSS` | `HH` `mm` `ss` | 数値 | |
| `A` / `a` | — | ロケール表 | `午前` / `午後` |
| `Z` / `ZZ` | — | オフセット | `+09:00` / `+0900` |
| `[...]` | — | エスケープ | |
| その他の文字 | `T` `/` `-` `年` `（` など | そのまま出す | |

数値トークンは自前で書く（Intl を通すと ja でも結果は同じだが、遅く利点がない）。名前のトークン（月名・曜日・午前午後）は `Intl.DateTimeFormat#formatToParts` から作ったロケール表を使う。`ja` の `dd`（`weekday: 'narrow'` → `金`）と `dddd`（`long` → `金曜日`）は Day.js の `ja` と一致することを確認済み。

## 3. 不正な日時

| 入力 | Day.js | Intay |
|---|---|---|
| `dayjs(null)` | 不正 | 不正 |
| `dayjs('abc')` | 不正 | 不正 |
| `dayjs('2026-9-8', 'YYYY-MM-DD', true)` | 不正 | 不正 |
| 不正な日時の `format()` | `'Invalid Date'` | 同じ |
| 不正な日時の比較 | `false` | 同じ |

Temporal は不正な値で例外を投げるので、生成の段階で捕まえて「不正」状態のインスタンスにする。

## 4. 相対時間（Intl.RelativeTimeFormat との差）

| 例 | Day.js（ja） | `Intl.RelativeTimeFormat('ja')` |
|---|---|---|
| 3 日前 | `3日前` | `3 日前`（空白あり） |
| 45 秒未満 | `数秒前` | 対応する言い方がない |
| 1 か月 | `1ヶ月` | `1 か月` |
| 接尾辞なし（`to(x, true)`） | `3日` | 対応する出力がない |

**Intl.RelativeTimeFormat では Day.js の表記を再現できない**（実測）。互換を優先するなら、ロケールごとに Day.js と同じ形の文字列表と、閾値（45 秒・45 分・22 時間・26 日・11 か月）を持つ必要がある。→ 文字列表を持つと決定（[ADR 0003](decisions/0003-relative-time-table.md)）。

## 5. プラグイン

移行対象が使う 6 つのうち、`customParseFormat` / `isBetween` / `isSameOrAfter` / `isSameOrBefore` / `relativeTime` の 5 つは本体に入れる。合計しても小さく、分ける利点がない。

`extend()` は互換のために残すが、Intay のプラグインオブジェクトを受けて何もしない（すでに本体にある）。`duration` は tree shaking できるよう別 export にする（`dayjs.extend(duration)` で `dayjs.duration` が生える挙動は再現する）。

## 6. diff の月・年

Day.js の `diff(x, 'month')` は独自の月差アルゴリズム（月末を考慮した小数を出してから切り捨て）を使う。Temporal の `until({ largestUnit: 'month' })` とは、月末をまたぐ場合に結果が変わることがある。比較テストで差を洗い出して決める。
