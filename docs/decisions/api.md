# 決定: 公開 API の形

決定を節ごとに置く。番号は変えない。覆すときは節を消さず、状態を「廃止（→ 新しい番号）」にする。

## API-1 モジュール単位の状態を持たない

- 状態: 採用（2026-12-03）
- 決定:
  - `createIntay({ locale })` で、既定のロケールを決めた関数を作る。関数どうしは状態を共有しない
  - ロケールは各インスタンスが持つ。`instance.locale(name)` はロケールだけを変えた新しいインスタンスを返す
  - 関数の `locale()` は取得だけ。設定はできない（型エラーになる）
  - `extend()` は持たない。書式指定の解析・`isBetween` などの比較・相対時間・期間は、最初から本体に入れる
  - パッケージの default export は `createIntay({ locale: "en" })` で作った関数
- 理由:
  - グローバルな状態を持たなければ、import の順番や副作用に左右されない
  - 機能はどれも小さく、プラグインに分けても得るものが少ない
- 影響:
  - Day.js の I/F との違いが 2 つある。ロケールのグローバル設定と `extend()` がない
  - 置き換えるときは、`createIntay()` で作った関数を自分のモジュールから export し、それを import して使う

```ts
import { createIntay } from "intay";

export const intay = createIntay({ locale: "ja" });

intay("2026-12-04").format("dddd");              // ja で出る
intay("2026-12-04").locale("en").format("dddd"); // このインスタンスだけ en
intay.locale();                                  // "ja"
```

## API-2 型を `<関数名>.<型名>` の形でも使えるようにする

- 状態: 採用（2026-12-04）
- 決定:
  - default export は、関数に型だけの名前空間を重ねる。中身は `Intay`（インスタンス）と `OpUnitType`
  - 名前付き export は `createIntay`・`Intay`（クラス）と、型 `IntayStatic`・`IntayInput`・`IntayOptions`・`LocaleName`・`Unit`・`OpUnitType`
  - 期間のために、`Duration`（クラス）と型 `DurationParts` を足した（2026-12-07 追加）
- 理由:
  - Day.js と同じ書き方（`<関数名>.<型名>`）で型を使っているコードを、そのまま使えるようにする
  - `createIntay()` の戻り値は const なので、そのままでは名前空間を持たない
- 影響:
  - 利用者は、自分の const に型だけの名前空間を重ねれば同じ書き方ができる
  - 型名は利用者が自由に付けられる
  - TypeScript 7.0 で、型定義の出力まで含めて動くことを確かめた（`test/types/namespace.ts`）

```ts
import { createIntay } from "intay";
import type * as types from "intay";

const intay = createIntay({ locale: "ja" });
declare namespace intay {
  type Instance = types.Intay;
  type OpUnitType = types.OpUnitType;
}
export default intay;
// 使う側: const d: intay.Instance = intay();
```
