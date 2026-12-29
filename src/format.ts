/**
 * 書式テンプレートを文字列にする。
 *
 * 長いトークンから先に当てる（`YYY` は `YY` と `Y`）。`[...]` の中はそのまま出す。
 * トークンでない文字も、そのまま出す。
 */
import type { Clock } from "./civil.js";
import { namesOf, type Locales } from "./locale/index.js";

const TOKENS =
  /\[([^\]]+)\]|YYYY|YY|M{1,4}|D{1,2}|d{1,4}|H{1,2}|h{1,2}|m{1,2}|s{1,2}|SSS|Z{1,2}|A|a/g;

/** 不正な日時と不正な期間を、文字列にしたもの。 */
export const INVALID_DATE = "Invalid Date";

/** テンプレートを省いたときの書式。 */
export const DEFAULT_TEMPLATE = "YYYY-MM-DDTHH:mm:ssZ";

/** UTC の日時で、テンプレートを省いたときの書式。 */
export const UTC_TEMPLATE = "YYYY-MM-DDTHH:mm:ss[Z]";

const pad = (value: number, length = 2): string => String(value).padStart(length, "0");

/** オフセット（分）を `+09:00` の形にする。 */
function offset(minutes: number, separator: string): string {
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${pad(Math.trunc(abs / 60))}${separator}${pad(abs % 60)}`;
}

/** オフセットを、分にする。分より下は四捨五入する（標準時ができる前の日時にだけ現れる）。 */
export const offsetMinutesOf = (zdt: Temporal.ZonedDateTime): number =>
  Math.round(zdt.offsetNanoseconds / 60e9);

/** 表から名前を取る。添字は、いつも表の範囲に収まる。表は、名前を出すトークンがあるときだけ作る。 */
const pick = (list: readonly string[], index: number): string => list[index] as string;

/**
 * @param plain 欄を読む先。Temporal の `PlainDateTime` か、整数で計算した時計の日時
 * @param offsetMinutes オフセット（分）
 */
export function format(
  plain: Clock,
  offsetMinutes: number,
  template: string,
  locale: string,
  locales?: Locales,
): string {
  return template.replace(TOKENS, (token: string, escaped: string | undefined) => {
    if (escaped !== undefined) return escaped;
    switch (token) {
      case "YYYY":
        return pad(plain.year, 4);
      case "YY":
        return String(plain.year).slice(-2);
      case "M":
        return String(plain.month);
      case "MM":
        return pad(plain.month);
      case "MMM":
        return pick(namesOf(locale, locales).monthsShort, plain.month - 1);
      case "MMMM":
        return pick(namesOf(locale, locales).months, plain.month - 1);
      case "D":
        return String(plain.day);
      case "DD":
        return pad(plain.day);
      case "d":
        return String(plain.dayOfWeek % 7);
      case "dd":
        return pick(namesOf(locale, locales).weekdaysMin, plain.dayOfWeek % 7);
      case "ddd":
        return pick(namesOf(locale, locales).weekdaysShort, plain.dayOfWeek % 7);
      case "dddd":
        return pick(namesOf(locale, locales).weekdays, plain.dayOfWeek % 7);
      case "H":
        return String(plain.hour);
      case "HH":
        return pad(plain.hour);
      case "h":
        return String(plain.hour % 12 || 12);
      case "hh":
        return pad(plain.hour % 12 || 12);
      case "m":
        return String(plain.minute);
      case "mm":
        return pad(plain.minute);
      case "s":
        return String(plain.second);
      case "ss":
        return pad(plain.second);
      case "SSS":
        return pad(plain.millisecond, 3);
      case "Z":
        return offset(offsetMinutes, ":");
      case "A":
        return pick(namesOf(locale, locales).meridiem, plain.hour < 12 ? 0 : 1);
      case "a":
        return pick(namesOf(locale, locales).meridiem, plain.hour < 12 ? 0 : 1).toLowerCase();
      default:
        // TOKENS に合うトークンで、残るのは ZZ だけ
        return offset(offsetMinutes, "");
    }
  });
}
