/**
 * 入力を、エポックミリ秒か、ローカルのタイムゾーンの `ZonedDateTime` にする（BHV-2・BHV-3・BHV-12）。
 * 精度はミリ秒に揃える。解釈できない入力は `null`（不正な日時）。
 * 書式を指定した解析は parse.ts にある。
 */

import { epochFromFields, localFromFields, remember } from "./civil.js";

const DIGITS = String.raw`(\d{1,2})?`;
/**
 * オフセットのない文字列。年は 4 桁。月から秒までは省けて、1 桁でもよい。
 * 区切り（`-` `/` `:`、日付と時刻の間の `T` や空白）も省ける。
 */
const LOCAL_TEXT = new RegExp(
  String.raw`^(\d{4})[-/]?${DIGITS}[-/]?${DIGITS}[Tt\s]*${DIGITS}:?${DIGITS}:?${DIGITS}[.:]?(\d+)?$`,
);

const HYPHEN = 45;
const COLON = 58;

/** `index` から 2 桁の数字を読む。数字でなければ `NaN`。 */
function twoDigits(text: string, index: number): number {
  const high = text.charCodeAt(index) - 48;
  const low = text.charCodeAt(index + 1) - 48;
  return high >= 0 && high <= 9 && low >= 0 && low <= 9 ? high * 10 + low : Number.NaN;
}

/**
 * よくある形を、正規表現も Temporal も使わずに読む。
 *
 * - オフセットなし: `YYYY-MM-DD` と、それに `THH:mm`・`:ss`・`.SSS` を順に続けた形（`T` は空白でもよい）。
 *   欄を返す。`LOCAL_TEXT` で読むのと同じ欄になる
 * - オフセット付き: 秒まで、またはミリ秒まであるオフセットなしの形の後ろに、`Z` か `±HH:mm` が付いた形。
 *   エポックミリ秒を返す。`Temporal.Instant.from()` で読むのと同じ時点になる
 *
 * ほかの形と、範囲外の欄があるオフセット付きの文字列は `undefined` を返し、今までの手順に回す。
 */
function readCommon(text: string): Fields | number | undefined {
  // 後ろに付いたオフセットの長さ。全体の長さから決まる
  const suffix =
    text.length === 20 || text.length === 24 ? 1 : text.length === 25 || text.length === 29 ? 6 : 0;
  // 日付と時刻の長さ
  const length = text.length - suffix;
  if (length !== 10 && length !== 16 && length !== 19 && length !== 23) return undefined;
  if (text.charCodeAt(4) !== HYPHEN || text.charCodeAt(7) !== HYPHEN) return undefined;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let millisecond = 0;
  if (length > 10) {
    const separator = text.charCodeAt(10);
    // T か空白
    if ((separator !== 84 && separator !== 32) || text.charCodeAt(13) !== COLON) return undefined;
    hour = twoDigits(text, 11);
    minute = twoDigits(text, 14);
    if (length > 16) {
      if (text.charCodeAt(16) !== COLON) return undefined;
      second = twoDigits(text, 17);
      if (length > 19) {
        // 小数点
        if (text.charCodeAt(19) !== 46) return undefined;
        millisecond = twoDigits(text, 20) * 10 + (twoDigits(text, 21) % 10);
      }
    }
  }
  const year = twoDigits(text, 0) * 100 + twoDigits(text, 2);
  const month = twoDigits(text, 5);
  const day = twoDigits(text, 8);
  // どこかが数字でなければ、NaN になる
  if (Number.isNaN(year + month + day + hour + minute + second + millisecond)) return undefined;
  const fields = { year, month, day, hour, minute, second, millisecond };
  if (suffix === 0) return fields;

  let offset = 0;
  if (suffix === 1) {
    // Z
    if (text.charCodeAt(length) !== 90) return undefined;
  } else {
    const sign = text.charCodeAt(length);
    const hours = twoDigits(text, length + 1);
    const minutes = twoDigits(text, length + 4);
    if (
      (sign !== 43 && sign !== HYPHEN) ||
      text.charCodeAt(length + 3) !== COLON ||
      !(hours <= 23 && minutes <= 59)
    ) {
      return undefined;
    }
    offset = (hours * 60 + minutes) * 60_000;
    if (sign === HYPHEN) offset = -offset;
  }
  // UTC の欄として数えてから、オフセットを引く
  const utc = localFromFields(fields);
  return utc === undefined ? undefined : utc - offset;
}

/**
 * `LOCAL_TEXT` に当たりえない文字列なら true。`Z` で終わるか、`+` があるか、9 文字目より後ろに `-` がある。
 *
 * オフセット付きの文字列を、先に外すために使う。`LOCAL_TEXT` は、当たらないと分かるまでの後戻りが多く、遅い。
 * `LOCAL_TEXT` の `-` は、年のあとと月のあとにしか現れないので、8 文字目までにある。
 */
function cannotBeLocal(text: string): boolean {
  const last = text.charCodeAt(text.length - 1);
  return last === 90 || last === 122 || text.includes("+") || text.lastIndexOf("-") > 7;
}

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

/** 読み取った欄。月と日は 1 始まり。 */
export interface Fields {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

/**
 * 欄からローカルの日時を作る。
 *
 * 範囲内の値は、そのまま日時にする。
 * 範囲外の値（13 月、0 日、25 時など）は繰り上げ・繰り下げる。1 月 1 日 0 時から順に足す。
 */
export function fromFields(fields: Fields, timeZone: string): Temporal.ZonedDateTime {
  try {
    // 範囲外の値は RangeError になるので、下の手順に回す
    return new Temporal.PlainDateTime(
      fields.year,
      fields.month,
      fields.day,
      fields.hour,
      fields.minute,
      fields.second,
      fields.millisecond,
    ).toZonedDateTime(timeZone);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return Temporal.PlainDateTime.from({ year: fields.year, month: 1, day: 1 })
    .add({ months: fields.month - 1 })
    .add({ days: fields.day - 1 })
    .add({
      hours: fields.hour,
      minutes: fields.minute,
      seconds: fields.second,
      milliseconds: fields.millisecond,
    })
    .toZonedDateTime(timeZone);
}

/** 表せるエポックミリ秒の上限。下限は、この符号を変えた値。`Date` と Temporal で同じ。 */
const MAX_EPOCH_MILLISECONDS = 8.64e15;

/** 表せるエポックミリ秒ならその値、表せなければ `NaN`。`-0` は `0` にする。 */
export const validMs = (ms: number): number =>
  Math.abs(ms) <= MAX_EPOCH_MILLISECONDS ? ms + 0 : Number.NaN;

/**
 * 日時のオブジェクトを作らなくてもエポックミリ秒が決まる入力なら、その値（不正な日時は `NaN`）。
 * 文字列などは `undefined`（BHV-12）。
 *
 * 数値は、小数を切り捨てる。`toDate()` を持つオブジェクトは、それが返す `Date` の時点にする（BHV-14）。
 */
export function epochOf(input: unknown): number | undefined {
  if (input === undefined) return Date.now();
  if (typeof input === "number") return validMs(Math.trunc(input));
  if (input instanceof Date) return validMs(input.getTime());
  if (typeof input === "object" && input !== null && "toDate" in input) {
    const date: unknown = typeof input.toDate === "function" ? input.toDate() : undefined;
    if (date instanceof Date) return validMs(date.getTime());
  }
  return undefined;
}

/**
 * 文字列を読む。整数の計算で済めばエポックミリ秒を、済まなければ日時のオブジェクトを返す（BHV-13）。
 * 読めなければ `RangeError`。
 *
 * オフセットのない文字列は、タイムゾーン `zone` の時計の時刻として読む。
 */
function readText(text: string, zone: string | undefined): Temporal.ZonedDateTime | number {
  const common = readCommon(text);
  if (typeof common === "number") return validMs(common);
  let fields = common;
  if (fields === undefined) {
    const local = cannotBeLocal(text) ? null : LOCAL_TEXT.exec(text);
    if (local === null) {
      // オフセット付きの文字列は、その時点として読む。オフセットがなければ RangeError になる
      return validMs(Temporal.Instant.from(text).epochMilliseconds);
    }
    const [, year, month = "1", day = "1", hour = "0", minute = "0", second = "0", fraction] =
      local;
    fields = {
      year: Number(year),
      month: Number(month),
      day: Number(day),
      hour: Number(hour),
      minute: Number(minute),
      second: Number(second),
      millisecond: toMilliseconds(fraction),
    };
  }
  const timeZone = zone ?? Temporal.Now.timeZoneId();
  const ms = epochFromFields(fields, timeZone);
  if (ms !== undefined) return ms;
  const zdt = fromFields(fields, timeZone);
  remember(zdt.epochMilliseconds, timeZone);
  return zdt;
}

/**
 * インスタンス以外の入力を解釈する。
 *
 * エポックミリ秒だけで決まれば数値（不正な日時は `NaN`）を、決まらなければ日時のオブジェクトを返す。
 * 解釈できない入力は `null`。
 *
 * `zone` は、オフセットのない文字列を読むタイムゾーン。省くと、今のタイムゾーン。
 */
export function toValue(input: unknown, zone?: string): Temporal.ZonedDateTime | number | null {
  const ms = epochOf(input);
  if (ms !== undefined) return ms;
  if (typeof input !== "string") return null;
  return orInvalid(() => readText(input, zone));
}

/** インスタンス以外の入力を、タイムゾーン `zone` の日時のオブジェクトにする。 */
export function toZoned(input: unknown, zone: string): Temporal.ZonedDateTime | null {
  const value = toValue(input);
  if (typeof value !== "number") return value === null ? null : value.withTimeZone(zone);
  return Number.isNaN(value) ? null : fromEpochMilliseconds(value, zone);
}
