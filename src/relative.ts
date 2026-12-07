/**
 * 相対時間の言い表し（BHV-1・BHV-9）。
 *
 * 差を小さい単位から順に数え、四捨五入した数が決まった範囲に入った単位で言い表す。
 */
import { relativeTimeOf, type RelativeTime } from "./locale/index.js";
import type { LocaleName } from "./types.js";

/** 差を数える単位。 */
export type RelativeUnit = "second" | "minute" | "hour" | "day" | "month" | "year";

type Key = Exclude<keyof RelativeTime, "future" | "past">;

interface Step {
  readonly unit: RelativeUnit;
  /** 数が 1 以下のときの言い表し（`1分`）。 */
  readonly one: Key;
  /** 数が 2 以上のときの言い表し（`%d分`）。 */
  readonly many: Key;
  /** この数までなら、この単位で言い表す。 */
  readonly max: number;
  /** `max` を超えても、この数までなら、次の単位の 1 つぶん（`1時間`）で言い表す。 */
  readonly nextMax: number;
}

/** 小さい単位から順に試す。秒は、数によらず「数秒」になる。 */
const STEPS: readonly Step[] = [
  { unit: "second", one: "s", many: "s", max: 44, nextMax: 89 },
  { unit: "minute", one: "m", many: "mm", max: 44, nextMax: 89 },
  { unit: "hour", one: "h", many: "hh", max: 21, nextMax: 35 },
  { unit: "day", one: "d", many: "dd", max: 25, nextMax: 45 },
  { unit: "month", one: "M", many: "MM", max: 10, nextMax: 17 },
  { unit: "year", one: "y", many: "yy", max: Infinity, nextMax: Infinity },
];

/**
 * 差を言い表す。正の差は未来、0 と負の差は過去。数えられないときは `null`。
 *
 * @param diffIn 差を、その単位で端数まで数える関数。数えられないときは `NaN` を返す
 * @param withoutSuffix 真なら、「前」「後」を付けない
 */
export function relativeTime(
  diffIn: (unit: RelativeUnit) => number,
  locale: LocaleName,
  withoutSuffix: boolean,
): string | null {
  const table = relativeTimeOf(locale);
  let text = "";
  let future = false;
  for (const [index, step] of STEPS.entries()) {
    const value = diffIn(step.unit);
    if (Number.isNaN(value)) return null;
    const count = Math.round(Math.abs(value));
    if (count > step.nextMax) continue;
    const key =
      count > step.max ? (STEPS[index + 1] ?? step).one : count <= 1 ? step.one : step.many;
    text = table[key].replace("%d", String(count));
    future = value > 0;
    break;
  }
  if (withoutSuffix) return text;
  return (future ? table.future : table.past).replace("%s", text);
}
