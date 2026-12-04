import type { OpUnitType } from "./types.js";

/**
 * 正規化した単位。
 *
 * `date`（月の中の日）と `day` は分けて持つ。`get`・`set` では `day` が曜日を指すため。
 * `add`・`startOf` などは、`date` を `day` と同じに扱う。
 */
export type NormalizedUnit =
  | "year"
  | "month"
  | "week"
  | "day"
  | "date"
  | "hour"
  | "minute"
  | "second"
  | "millisecond";

const names = (unit: NormalizedUnit, short: string): [string, NormalizedUnit][] => [
  [unit, unit],
  [`${unit}s`, unit],
  [short, unit],
];

/** 受け付ける名前の一覧。大文字と小文字を区別する（`M` は月、`m` は分）。 */
const UNITS: ReadonlyMap<string, NormalizedUnit> = new Map([
  ...names("year", "y"),
  ...names("month", "M"),
  ...names("week", "w"),
  ...names("day", "d"),
  ...names("date", "D"),
  ...names("hour", "h"),
  ...names("minute", "m"),
  ...names("second", "s"),
  ...names("millisecond", "ms"),
]);

/** 時以下の単位の長さ（ミリ秒）。 */
export const MILLISECONDS = {
  hour: 3_600_000,
  minute: 60_000,
  second: 1_000,
  millisecond: 1,
} as const;

/** 単位の名前を正規化する。一覧にない名前は `TypeError`（BHV-4）。 */
export function normalizeUnit(unit: OpUnitType): NormalizedUnit {
  const found = UNITS.get(unit);
  if (found === undefined) throw new TypeError(`intay: 単位 ${String(unit)} は使えません`);
  return found;
}
