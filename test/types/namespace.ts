// docs/decisions/api.md API-2 の例。型だけを確かめる（tsc --noEmit で検査し、実行はしない）
import { createIntay } from "../../src/index.js";
import type * as types from "../../src/index.js";

const intay = createIntay({ locale: "ja" });
declare namespace intay {
  type Instance = types.Intay;
  type OpUnitType = types.OpUnitType;
}
export default intay;

// 使う側は <関数名>.<型名> の形で型を使える
export const today: intay.Instance = intay();
export const unit: intay.OpUnitType = "day";

// パッケージの default export も同じ形の型を持つ
import defaultIntay from "../../src/index.js";
export const other: defaultIntay.Intay = defaultIntay(null);
export const otherUnit: defaultIntay.OpUnitType = "month";

// @ts-expect-error 関数のロケールは設定できない（API-1）
intay.locale("en");
