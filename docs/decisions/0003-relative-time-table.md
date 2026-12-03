# 0003. 相対時間は Day.js と同じ文字列表と閾値で出す

- 状態: 採用
- 日付: 2026-12-03

## 背景

`Intl.RelativeTimeFormat('ja')` は `3日前` を `3 日前` と出し、`数秒` や接尾辞なしの形（`to(other, true)`）も作れない（[compatibility.md §4](../compatibility.md)）。

## 決定

ロケールごとに Day.js と同じ形の文字列表と、同じ閾値（45 秒・45 分・22 時間・26 日・11 か月など）を持つ。`Intl.RelativeTimeFormat` は使わない。

## 影響

- 表示は Day.js から変わらない
- 対応ロケール（`ja` / `en`）ごとに 15 行ほどの表を保守する。ロケールを増やすときは表も増える
- 計画書 §5.7 の「`Intl.RelativeTimeFormat` を利用する」から外れる
