// docs/decisions/api.md API-2 の例。型だけを確かめる（tsc --noEmit で検査し、実行はしない）
import { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";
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

// 足したロケールの名前は、その関数と、作ったインスタンス・期間で使える（API-5）
declare const rules: types.LocaleRules;
const extended = createIntay({ locale: "fr", locales: { fr: rules } });
export const added: "ja" | "en" | "fr" = extended().locale("fr").add(1, "day").locale();
export const addedLength: "ja" | "en" | "fr" = extended.duration(1).locale("fr").locale();
// 足していない関数にも、入力として渡せる
export const mixed = intay(extended()).isSame(extended());

// @ts-expect-error 足していない名前は渡せない
extended.locale("de");
// @ts-expect-error 既定にもできない
createIntay({ locale: "de", locales: { fr: rules } });
// @ts-expect-error 足していない関数のインスタンスでは使えない
intay().locale("fr");
