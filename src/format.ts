/**
 * 書式テンプレートを文字列にする。
 *
 * 長いトークンから先に当てる（`YYY` は `YY` と `Y`）。`[...]` の中はそのまま出す。
 * トークンでない文字も、そのまま出す。
 */
import { namesOf } from "./locale/index.js";
import type { LocaleName } from "./types.js";

const TOKENS =
  /\[([^\]]+)\]|YYYY|YY|M{1,4}|D{1,2}|d{1,4}|H{1,2}|h{1,2}|m{1,2}|s{1,2}|SSS|Z{1,2}|A|a/g;

/** 不正な日時と不正な期間を、文字列にしたもの。 */
export const INVALID_DATE = "Invalid Date";

/** テンプレートを省いたときの書式。 */
export const DEFAULT_TEMPLATE = "YYYY-MM-DDTHH:mm:ssZ";

const pad = (value: number, length = 2): string => String(value).padStart(length, "0");

/** オフセットを `+09:00` の形にする。分より下は四捨五入する（標準時ができる前の日時にだけ現れる）。 */
function offset(zdt: Temporal.ZonedDateTime, separator: string): string {
  const minutes = Math.round(zdt.offsetNanoseconds / 60e9);
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${pad(Math.trunc(abs / 60))}${separator}${pad(abs % 60)}`;
}

/** 表から名前を取る。添字は、いつも表の範囲に収まる。表は、名前を出すトークンがあるときだけ作る。 */
const pick = (list: readonly string[], index: number): string => list[index] as string;

export function format(zdt: Temporal.ZonedDateTime, template: string, locale: LocaleName): string {
  return template.replace(TOKENS, (token: string, escaped: string | undefined) => {
    if (escaped !== undefined) return escaped;
    switch (token) {
      case "YYYY":
        return pad(zdt.year, 4);
      case "YY":
        return String(zdt.year).slice(-2);
      case "M":
        return String(zdt.month);
      case "MM":
        return pad(zdt.month);
      case "MMM":
        return pick(namesOf(locale).monthsShort, zdt.month - 1);
      case "MMMM":
        return pick(namesOf(locale).months, zdt.month - 1);
      case "D":
        return String(zdt.day);
      case "DD":
        return pad(zdt.day);
      case "d":
        return String(zdt.dayOfWeek % 7);
      case "dd":
        return pick(namesOf(locale).weekdaysMin, zdt.dayOfWeek % 7);
      case "ddd":
        return pick(namesOf(locale).weekdaysShort, zdt.dayOfWeek % 7);
      case "dddd":
        return pick(namesOf(locale).weekdays, zdt.dayOfWeek % 7);
      case "H":
        return String(zdt.hour);
      case "HH":
        return pad(zdt.hour);
      case "h":
        return String(zdt.hour % 12 || 12);
      case "hh":
        return pad(zdt.hour % 12 || 12);
      case "m":
        return String(zdt.minute);
      case "mm":
        return pad(zdt.minute);
      case "s":
        return String(zdt.second);
      case "ss":
        return pad(zdt.second);
      case "SSS":
        return pad(zdt.millisecond, 3);
      case "Z":
        return offset(zdt, ":");
      case "A":
        return pick(namesOf(locale).meridiem, zdt.hour < 12 ? 0 : 1);
      case "a":
        return pick(namesOf(locale).meridiem, zdt.hour < 12 ? 0 : 1).toLowerCase();
      default:
        // TOKENS に合うトークンで、残るのは ZZ だけ
        return offset(zdt, "");
    }
  });
}
