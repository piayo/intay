# Day.js との互換

Intay は Day.js と同じ I/F を持ち、互換の範囲では同じ入力に同じ結果を返す。

- 互換の範囲: [api.md](api.md) に載っている API すべて
- この文書: 範囲の外にあるものと、I/F の違いをまとめる

## 1. I/F の違い

| 項目 | Day.js | Intay |
|---|---|---|
| ロケールの設定 | グローバルに設定する | `createIntay({ locale })` で関数ごとに決める。インスタンスなら `locale(name)` で変える。グローバルな設定はない |
| 関数の `locale()` | 取得と設定 | 取得だけ |
| プラグイン | `extend()` で当てる | `extend()` はない。次の機能は最初から入っている: `customParseFormat`・`isBetween`・`isSameOrAfter`・`isSameOrBefore`・`relativeTime`・`duration` |
| 型の名前空間 | 関数に型の名前空間がある | default export は名前空間 `Intay`・`OpUnitType` を持つ。`createIntay()` で作った関数に名前空間を付けたいときは、自分で重ねる（[api.md §16](api.md#16-型)） |
| 開発中の版での未実装の入力 | — | 黙って現在時刻を返さず、`TypeError` を投げる |

## 2. 未決の挙動

実装するときに Day.js と結果を比べて決める。決まったら [api.md](api.md) に書き、ここから消す。

| 論点 | 状況 |
|---|---|
| `diff` の月と年 | Day.js は、月末を考慮した小数を出してから切り捨てる。Temporal の `until({ largestUnit: "month" })` とは、月末をまたぐと結果が違うことがある |
| 夏時間の境での `diff`・`startOf` | 夏時間のあるタイムゾーンで比べて決める |
| `add`・`subtract` に `date`・`D` を渡したとき | Day.js では値が変わらない。合わせるか、`day` と同じにするかを決める |

## 3. 範囲の外

| 機能 | 区分 |
|---|---|
| UTC・任意のタイムゾーン | 将来（必要が分かったら足す） |
| 週番号・四半期・`localeData` | 将来 |
| Temporal 型との相互変換（入力として受ける・取り出す） | 将来（Intay 独自） |
| `ja` と `en` 以外のロケール | 将来 |
| 上の表と [api.md](api.md) にないプラグインと API | 対象外 |
