# 0002. ロケールはグローバル状態にせず、インスタンス単位で持つ

- 状態: 採用（API の形も 2026-12-03 に合意）
- 日付: 2026-12-03

## 背景

Day.js のラッパーは import した時点で `dayjs.extend(...)` と `dayjs.locale('ja')` をグローバルに当てている。同じ方式にすれば移行は import の差し替えだけで済むが、モジュール単位の可変状態が残る。

## 決定

Intay はモジュール単位の可変状態を持たない。ロケールは各インスタンスが持つ。

## API の形

```ts
import { createIntay } from 'intay';

// ラッパー側: 既定のロケールを決めた関数を作って default export する
const dayjs = createIntay({ locale: 'ja' });
export default dayjs;

dayjs('2026-12-03').format('dddd');       // 'ja' で出力
dayjs('2026-12-03').locale('en').format('dddd'); // このインスタンスだけ 'en'
dayjs.locale();                             // 'ja'（取得のみ。設定はしない）
```

- `createIntay()` が返す関数は、その中で作るインスタンスに既定のロケールを渡すだけ。別の `createIntay()` の結果とは状態を共有しない
- パッケージの default export は `createIntay({ locale: 'en' })` 相当
- `dayjs.locale(name)`（設定）は提供しない。呼ぶと型エラーになる
- `dayjs.extend()` も提供しない。必要な機能（`customParseFormat` / `isSameOrAfter` / `isSameOrBefore` / `isBetween` / `relativeTime` / `duration` 相当）は最初から組み込む

## 影響

- 移行は「import の差し替えだけ」にはならない。ラッパーの中身（`extend` と `locale('ja')` の呼び出し）を `createIntay({ locale: 'ja' })` に書き換える必要がある
- ラッパー経由で使っている箇所（移行対象の内部と利用側アプリ）は、呼び出しの変更なしで動く見込み
- `dayjs.extend(duration)` を自分で呼んでいる箇所は、呼び出しを消す必要がある
