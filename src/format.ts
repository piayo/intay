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

/**
 * @param zdt 日時。オフセットは、ここから読む
 * @param plain 欄を読む先。`zdt` の時計の日時を控えていれば、それを渡す（BHV-12）
 */
export function format(
  zdt: Temporal.ZonedDateTime,
  template: string,
  locale: LocaleName,
  plain: Temporal.PlainDateTime = zdt.toPlainDateTime(),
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
        return pick(namesOf(locale).monthsShort, plain.month - 1);
      case "MMMM":
        return pick(namesOf(locale).months, plain.month - 1);
      case "D":
        return String(plain.day);
      case "DD":
        return pad(plain.day);
      case "d":
        return String(plain.dayOfWeek % 7);
      case "dd":
        return pick(namesOf(locale).weekdaysMin, plain.dayOfWeek % 7);
      case "ddd":
        return pick(namesOf(locale).weekdaysShort, plain.dayOfWeek % 7);
      case "dddd":
        return pick(namesOf(locale).weekdays, plain.dayOfWeek % 7);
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
        return offset(zdt, ":");
      case "A":
        return pick(namesOf(locale).meridiem, plain.hour < 12 ? 0 : 1);
      case "a":
        return pick(namesOf(locale).meridiem, plain.hour < 12 ? 0 : 1).toLowerCase();
      default:
        // TOKENS に合うトークンで、残るのは ZZ だけ
        return offset(zdt, "");
    }
  });
}
