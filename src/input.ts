/**
 * 入力を、ローカルのタイムゾーンの `ZonedDateTime` にする（BHV-2・BHV-3）。
 * 精度はミリ秒に揃える。解釈できない入力は `null`（不正な日時）。
 */

const DIGITS = String.raw`(\d{1,2})?`;
/**
 * オフセットのない文字列。年は 4 桁。月から秒までは省けて、1 桁でもよい。
 * 区切り（`-` `/` `:`、日付と時刻の間の `T` や空白）も省ける。
 */
const LOCAL_TEXT = new RegExp(
  String.raw`^(\d{4})[-/]?${DIGITS}[-/]?${DIGITS}[Tt\s]*${DIGITS}:?${DIGITS}:?${DIGITS}[.:]?(\d+)?$`,
);

/** エポックミリ秒から作る。範囲外なら `RangeError`。 */
export function fromEpochMilliseconds(ms: number, timeZone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(timeZone);
}

/** `fn` が `RangeError` を投げたら `null` にする。Temporal は、範囲外の値と読めない文字列で `RangeError` を投げる。 */
export function orInvalid<T>(fn: () => T | null): T | null {
  try {
    return fn();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** 小数秒の数字をミリ秒にする。`5` は 500、`1234` は 123。 */
function toMilliseconds(fraction: string | undefined): number {
  return fraction === undefined ? 0 : Number(fraction.slice(0, 3).padEnd(3, "0"));
}

function parseText(text: string, timeZone: string): Temporal.ZonedDateTime {
  const local = LOCAL_TEXT.exec(text);
  if (local === null) {
    // オフセット付きの文字列は、その時点として読む。オフセットがなければ RangeError になる
    return fromEpochMilliseconds(Temporal.Instant.from(text).epochMilliseconds, timeZone);
  }
  const [, year, month = "1", day = "1", hour = "0", minute = "0", second = "0", fraction] = local;
  // 範囲外の値（13 月、0 日、25 時など）は繰り上げ・繰り下げる。1 月 1 日 0 時から順に足す
  return Temporal.PlainDateTime.from({ year: Number(year), month: 1, day: 1 })
    .add({ months: Number(month) - 1 })
    .add({ days: Number(day) - 1 })
    .add({
      hours: Number(hour),
      minutes: Number(minute),
      seconds: Number(second),
      milliseconds: toMilliseconds(fraction),
    })
    .toZonedDateTime(timeZone);
}

/** インスタンス以外の入力を解釈する。 */
export function toZoned(input: unknown): Temporal.ZonedDateTime | null {
  const timeZone = Temporal.Now.timeZoneId();
  return orInvalid(() => {
    if (input === undefined) return fromEpochMilliseconds(Date.now(), timeZone);
    if (typeof input === "string") return parseText(input, timeZone);
    if (typeof input === "number") return fromEpochMilliseconds(Math.trunc(input), timeZone);
    if (input instanceof Date) return fromEpochMilliseconds(input.getTime(), timeZone);
    return null;
  });
}
