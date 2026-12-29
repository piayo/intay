// skills/migrate-from-dayjs/SKILL.md の手順 4 の例。型だけを確かめる（tsc --noEmit で検査し、実行はしない）
import { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";
import type * as intay from "../../src/index.js";

const dayjs = createIntay({ locale: "ja" });
declare namespace dayjs {
  type Dayjs = intay.Intay;
  type OpUnitType = intay.OpUnitType;
}
export default dayjs;

// 呼び出し側は、型も以前と同じ書き方で使える
export const today: dayjs.Dayjs = dayjs();
export const unit: dayjs.OpUnitType = "day";

// 手順 4 の型の対応表。ほかの型も、同じ形で別名にできる
declare namespace dayjs {
  type ConfigType = intay.IntayInput;
  type UnitType = intay.UnitType;
  type ManipulateType = intay.OpUnitType;
  type Duration = intay.Duration;
}
export const input: dayjs.ConfigType = "2026-12-04";
export const field: dayjs.UnitType = "date";
export const step: dayjs.ManipulateType = "week";
export const added: dayjs.Dayjs = today.add(1, step).set(field, 1);
export const length: dayjs.Duration = dayjs.duration(90, "minutes");
export const same: boolean = dayjs(input).isSame(today, unit);
