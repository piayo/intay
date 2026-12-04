/**
 * 書式テンプレートを文字列にする。
 *
 * 長いトークンから先に当てる（`YYY` は `YY` と `Y`）。`[...]` の中はそのまま出す。
 * トークンでない文字も、そのまま出す。
 */
const TOKENS =
  /\[([^\]]+)\]|YYYY|YY|M{1,4}|D{1,2}|d{1,4}|H{1,2}|h{1,2}|m{1,2}|s{1,2}|SSS|Z{1,2}|A|a/g;

/** テンプレートを省いたときの書式。 */
export const DEFAULT_TEMPLATE = "YYYY-MM-DDTHH:mm:ssZ";

const pad = (value: number, length = 2): string => String(value).padStart(length, "0");

/** オフセットを `+09:00` の形にする。分より下は四捨五入する（標準時ができる前の日時にだけ現れる）。 */
function offset(zdt: Temporal.ZonedDateTime, separator: string): string {
  const minutes = Math.round(zdt.offsetNanoseconds / 60e9);
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${pad(Math.trunc(abs / 60))}${separator}${pad(abs % 60)}`;
}

export function format(zdt: Temporal.ZonedDateTime, template: string): string {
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
      case "D":
        return String(zdt.day);
      case "DD":
        return pad(zdt.day);
      case "d":
        return String(zdt.dayOfWeek % 7);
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
      case "ZZ":
        return offset(zdt, "");
      default:
        // 名前を出すトークン（MMM・MMMM・dd・ddd・dddd・A・a）は Phase 3 で対応する
        throw new TypeError(`intay: 書式トークン ${token} にはまだ対応していません`);
    }
  });
}
