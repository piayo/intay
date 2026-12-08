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

// 名前付きの export も、同じ関数と同じ形の型
import { intay as namedIntay } from "../../src/index.js";
export const named: namedIntay.Intay = namedIntay(null);
export const namedUnit: namedIntay.OpUnitType = "year";

// 関数の既定のロケールは、名前を渡して変えられる（API-4）
export const current: "ja" | "en" = intay.locale("en");

// @ts-expect-error 対応していないロケールの名前は渡せない
intay.locale("fr");
