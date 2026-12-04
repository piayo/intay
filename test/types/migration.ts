// skills/migrate-from-dayjs/SKILL.md の手順 4 の例。型だけを確かめる（tsc --noEmit で検査し、実行はしない）
import { createIntay } from "../../src/index.js";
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
