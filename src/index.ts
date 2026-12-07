import { createIntay } from "./create.js";
import type { Intay as IntayInstance } from "./instance.js";
import type * as types from "./types.js";

export { createIntay } from "./create.js";
export type { IntayStatic } from "./create.js";
export { Duration } from "./duration.js";
export type { DurationParts } from "./duration.js";
export { Intay } from "./instance.js";
export type { IntayInput } from "./instance.js";
export type { IntayOptions, LocaleName, OpUnitType, Unit, UnitType } from "./types.js";

/** 既定のロケールが `en` の関数。`intay.Intay` の形で型も使える（API-2）。 */
const intay = createIntay({ locale: "en" });
declare namespace intay {
  /** インスタンスの型。 */
  type Intay = IntayInstance;
  /** `startOf` などに渡せる単位。 */
  type OpUnitType = types.OpUnitType;
}
export default intay;
