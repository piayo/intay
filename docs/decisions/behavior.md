# 決定: 日時の解釈と表示

決定を節ごとに置く。番号は変えない。覆すときは節を消さず、状態を「廃止（→ 新しい番号）」にする。

## BHV-1 相対時間は文字列表と閾値を自前で持つ

- 状態: 採用（2026-12-03）
- 決定:
  - ロケールごとに、Day.js と同じ文字列表と閾値を持つ（[api.md §11](../api.md#11-相対時間)）
  - `Intl.RelativeTimeFormat` は使わない
- 理由: `Intl.RelativeTimeFormat` では Day.js と同じ表示を作れない（実測）
  - `3日前` が `3 日前` になる
  - `数秒` に当たる言い方がない
  - 接尾辞なしの形（`3日`）を作れない
- 影響: ロケールを足すときは、文字列表も足す（1 ロケール 15 行ほど）

## BHV-2 日時はローカルのタイムゾーンの `ZonedDateTime` で持つ

- 状態: 提案（Phase 2 で確定する）
- 決定:
  - インスタンスは `Temporal.ZonedDateTime | null` を 1 つ持つ。`null` は不正な日時
  - タイムゾーンは生成したときの `Temporal.Now.timeZoneId()`
  - 存在しない時刻・重複する時刻は `disambiguation: "compatible"` で解決する（`Date` と同じ）
- 理由:
  - `Instant` だけでは、`startOf("day")` や `month()` を計算できない
  - `PlainDateTime` だけでは、`valueOf()` と夏時間を扱えない
  - 両方を満たすのは `ZonedDateTime` だけ
- 影響:
  - Day.js と同じく、ローカル時刻で動く
  - UTC や任意のタイムゾーンでの扱いは、Phase 7 で検討する
