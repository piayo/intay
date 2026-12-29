/**
 * 期間（BHV-10）。
 *
 * 全体の長さ（ミリ秒）と、部分（年・月・日・時・分・秒・ミリ秒）の 2 つを持つ。
 * 年と月は固定長で数える。暦の上の日付にも、現在時刻にも結び付かない。
 */
import { INVALID_DATE } from "./format.js";
import { assertLocale, type Locales } from "./locale/index.js";
import { relativeTime } from "./relative.js";
import type { LocaleName, OpUnitType } from "./types.js";
import { normalizeUnit, type NormalizedUnit } from "./units.js";

const DAY = 86_400_000;

/** 単位の長さ（ミリ秒）。1 年は 365 日、1 か月はその 12 分の 1（30 日と 10 時間）。 */
const LENGTHS = {
  years: 365 * DAY,
  months: (365 * DAY) / 12,
  weeks: 7 * DAY,
  days: DAY,
  hours: 3_600_000,
  minutes: 60_000,
  seconds: 1000,
  milliseconds: 1,
} as const;

type Key = keyof typeof LENGTHS;

/** 数値から部分を出すときの順。大きい単位から割る。週は部分にしない。 */
const ORDER = ["years", "months", "days", "hours", "minutes", "seconds"] as const;

/** `add` などと同じ単位の名前から、欄の名前へ。`date` は `day` と同じ。 */
const KEYS: Readonly<Record<NormalizedUnit, Key>> = {
  year: "years",
  month: "months",
  week: "weeks",
  day: "days",
  date: "days",
  hour: "hours",
  minute: "minutes",
  second: "seconds",
  millisecond: "milliseconds",
};

/** オブジェクトで期間を作るときの欄。 */
export type DurationParts = Partial<Record<Key, number>>;

type Parts = Readonly<Record<Key, number>>;

const ZERO: Parts = {
  years: 0,
  months: 0,
  weeks: 0,
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
  milliseconds: 0,
};

/** 全体の長さを、大きい単位から順に割って部分にする。0 の方向へ切り捨てる。 */
function split(ms: number): Parts {
  const parts: Record<Key, number> = { ...ZERO };
  let rest = ms;
  for (const key of ORDER) {
    parts[key] = Math.trunc(rest / LENGTHS[key]);
    rest %= LENGTHS[key];
  }
  parts.milliseconds = rest;
  return parts;
}

/** オブジェクトの欄を、書いてあるとおりに部分にする。 */
function fromObject(input: object): { ms: number; parts: Parts } {
  const parts: Record<Key, number> = { ...ZERO };
  let ms = 0;
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(LENGTHS, key)) {
      throw new TypeError(`intay: 期間の欄 ${key} は使えません`);
    }
    if (value === undefined) continue;
    const amount = Number(value);
    parts[key as Key] = amount;
    ms += amount * LENGTHS[key as Key];
  }
  const amounts = Object.values(parts);
  if (amounts.some((amount) => amount > 0) && amounts.some((amount) => amount < 0)) {
    throw new TypeError("intay: 期間の欄に、正の数と負の数を混ぜることはできません");
  }
  return { ms, parts };
}

/** `-0` を 0 にする。`NaN` はそのまま。 */
const positiveZero = (value: number): number => (value === 0 ? 0 : value);

/** 有限の数にならない長さは、不正な期間（`NaN`）にする。 */
const finite = (ms: number): number => (Number.isFinite(ms) ? ms : Number.NaN);

const TOKENS = /\[([^\]]+)\]|YYYY|YY|Y|M{1,2}|D{1,2}|H{1,2}|m{1,2}|s{1,2}|SSS/g;

/** `format()` のテンプレートを省いたときの書式。 */
const DEFAULT_TEMPLATE = "YYYY-MM-DDTHH:mm:ss";

const pad = (value: number, length: number): string => String(value).padStart(length, "0");

/** `Intl.DurationFormat` の置き場。ロケールとオプションの組ごとに 1 つ持つ（作るのは、出力の約 3 倍かかる。実測）。 */
const formatters = new Map<string, Intl.DurationFormat>();
/** 置き場の上限。超えたら空にする（オプションを毎回変える使い方で、増え続けないようにする）。 */
const MAX_FORMATTERS = 50;

function formatterOf(
  locale: string,
  options: Intl.DurationFormatOptions | undefined,
): Intl.DurationFormat {
  // 鍵は、欄の名前・値の型・値の文字列。JSON にすると NaN と null を取り違えるので、自分で並べる
  const entries: string[] = [locale];
  for (const name in options) {
    const value: unknown = options[name as keyof Intl.DurationFormatOptions];
    entries.push(name, typeof value, String(value));
  }
  const key = JSON.stringify(entries);
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DurationFormat(locale, options);
    if (formatters.size >= MAX_FORMATTERS) formatters.clear();
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * 期間の状態。通常のプロパティに持つ（API-3）。
 *
 * Proxy に包まれても、別のオブジェクトへ写されても読める。型定義には出さない。
 */
interface State {
  /** 全体の長さ（ミリ秒）。`NaN` は不正な期間。 */
  $ms: number;
  /** 部分。期間ごとに別のオブジェクトを持つ（包む側が書き換えても、ほかの期間に響かない）。 */
  $d: Parts;
  /** ロケールの名前。 */
  $L: string;
  /** 関数に足したロケールの規則。なければ、プロパティも持たない（API-5）。 */
  $R?: Locales;
}

const stateOf = (duration: Duration<string>): State => duration as unknown as State;

/** 全体の長さ。数値でない値は、不正な期間として扱う。 */
function msOf(duration: Duration<string>): number {
  const ms: unknown = stateOf(duration).$ms;
  return typeof ms === "number" ? ms : Number.NaN;
}

const partsOf = (duration: Duration<string>): Parts => stateOf(duration).$d;

const localeOf = (duration: Duration<string>): string => stateOf(duration).$L;

const localesOf = (duration: Duration<string>): Locales | undefined => stateOf(duration).$R;

/** 全体の長さから作り直す。部分は割り出す。ロケールは引き継ぐ。 */
function withLength<L extends string>(self: Duration<L>, ms: number): Duration<L> {
  const length = finite(ms);
  return new Duration(length, split(length), localeOf(self), localesOf(self));
}

/** 相手の長さ（ミリ秒）。期間ならその長さ、ほかは `duration()` と同じ規則で読む。 */
function lengthOfInput(self: Duration<string>, input: unknown, unit: unknown): number {
  if (unit == null && input instanceof Duration) return msOf(input);
  return msOf(createDuration(input, unit, localeOf(self)));
}

/** 部分の値。不正な期間なら `NaN`。`-0` は返さない。 */
function part(self: Duration<string>, key: Key): number {
  return Number.isNaN(msOf(self)) ? Number.NaN : positiveZero(partsOf(self)[key]);
}

/** ISO 8601 の 1 つの欄。0 なら書かない。符号は先頭にまとめて付けるので、ここでは外す。 */
const field = (amount: number, designator: string): string =>
  amount === 0 ? "" : `${Math.abs(amount)}${designator}`;

/** 期間。不変。`createIntay()` が返す関数の `duration()` で作る。`L` は、足したロケールの名前。 */
export class Duration<L extends string = never> {
  /** @internal 直接 new しない。`intay.duration()` を使う。 */
  constructor(ms: number, parts: Parts, locale: string, locales?: Locales) {
    const state = stateOf(this);
    state.$ms = ms;
    state.$d = { ...parts };
    state.$L = locale;
    if (locales !== undefined) state.$R = locales;
  }

  /** 期間全体をミリ秒で表した数。不正な期間なら `NaN`（ほかの `as*` も同じ）。 */
  asMilliseconds(): number {
    return msOf(this);
  }

  /** 期間全体を秒で表した数。 */
  asSeconds(): number {
    return msOf(this) / LENGTHS.seconds;
  }

  /** 期間全体を分で表した数。 */
  asMinutes(): number {
    return msOf(this) / LENGTHS.minutes;
  }

  /** 期間全体を時間で表した数。 */
  asHours(): number {
    return msOf(this) / LENGTHS.hours;
  }

  /** 期間全体を日で表した数。1 日は 24 時間。 */
  asDays(): number {
    return msOf(this) / LENGTHS.days;
  }

  /** 期間全体を週で表した数。 */
  asWeeks(): number {
    return msOf(this) / LENGTHS.weeks;
  }

  /** 期間全体を月で表した数。1 か月は 365 日の 12 分の 1。 */
  asMonths(): number {
    return msOf(this) / LENGTHS.months;
  }

  /** 期間全体を年で表した数。1 年は 365 日。 */
  asYears(): number {
    return msOf(this) / LENGTHS.years;
  }

  /** ミリ秒の部分。全体の長さから求める（1000 で割った余り）。 */
  milliseconds(): number {
    return positiveZero(msOf(this) % LENGTHS.seconds);
  }

  /** 秒の部分。 */
  seconds(): number {
    return part(this, "seconds");
  }

  /** 分の部分。 */
  minutes(): number {
    return part(this, "minutes");
  }

  /** 時の部分。 */
  hours(): number {
    return part(this, "hours");
  }

  /** 日の部分。 */
  days(): number {
    return part(this, "days");
  }

  /** 全体の長さを週で数えて、0 の方向へ切り捨てた数。部分ではない。 */
  weeks(): number {
    return positiveZero(Math.trunc(msOf(this) / LENGTHS.weeks));
  }

  /** 月の部分。 */
  months(): number {
    return part(this, "months");
  }

  /** 年の部分。 */
  years(): number {
    return part(this, "years");
  }

  /** 期間全体を、名前で指定した単位で表した数。`as("hours")` は `asHours()` と同じ。 */
  as(unit: OpUnitType): number {
    return msOf(this) / LENGTHS[KEYS[normalizeUnit(unit)]];
  }

  /** 部分を、名前で指定して取る。`get("hours")` は `hours()` と同じ。 */
  get(unit: OpUnitType): number {
    const key = KEYS[normalizeUnit(unit)];
    if (key === "milliseconds") return this.milliseconds();
    if (key === "weeks") return this.weeks();
    return part(this, key);
  }

  /** `asMilliseconds()` と同じ。数として使うと、ミリ秒の長さになる。 */
  valueOf(): number {
    return msOf(this);
  }

  /**
   * 長さを足した新しい期間を返す。相手は、期間か、`duration()` と同じ入力。
   *
   * 結果の部分は、全体の長さから割り出す。
   */
  add(input?: number | DurationParts | Duration<string>, unit?: OpUnitType): Duration<L> {
    return withLength(this, msOf(this) + lengthOfInput(this, input, unit));
  }

  /** 長さを引いた新しい期間を返す。 */
  subtract(input?: number | DurationParts | Duration<string>, unit?: OpUnitType): Duration<L> {
    return withLength(this, msOf(this) - lengthOfInput(this, input, unit));
  }

  /** 同じ長さ・同じ部分・同じロケールの別の期間。 */
  clone(): Duration<L> {
    return new Duration(msOf(this), partsOf(this), localeOf(this), localesOf(this));
  }

  /** この期間のロケールを返す。 */
  locale(): LocaleName | L;
  /** ロケールだけを変えた新しい期間を返す。対応していない名前は `TypeError`。 */
  locale(name: LocaleName | L): Duration<L>;
  locale(name?: LocaleName | L): LocaleName | L | Duration<L> {
    if (name === undefined) return localeOf(this) as LocaleName | L;
    assertLocale(name, localesOf(this));
    return new Duration(msOf(this), partsOf(this), name, localesOf(this));
  }

  /**
   * 部分を、書式テンプレートに従って文字列にする。省くと `YYYY-MM-DDTHH:mm:ss`。
   *
   * トークンは `Y`・`YY`・`YYYY`・`M`・`MM`・`D`・`DD`・`H`・`HH`・`m`・`mm`・`s`・`ss`・`SSS`。
   * `D` は、週を日に直して足す。不正な期間なら `Invalid Date`。
   */
  format(template?: string): string {
    if (Number.isNaN(msOf(this))) return INVALID_DATE;
    const { years, months, weeks, days, hours, minutes, seconds, milliseconds } = partsOf(this);
    const values: Readonly<Record<string, number>> = {
      Y: years,
      M: months,
      D: days + weeks * 7,
      H: hours,
      m: minutes,
      s: seconds,
      S: milliseconds,
    };
    return (template || DEFAULT_TEMPLATE).replace(TOKENS, (token: string, escaped?: string) =>
      escaped === undefined ? pad(values[token.charAt(0)] ?? 0, token.length) : escaped,
    );
  }

  /**
   * 部分を、`Intl.DurationFormat` で文字列にする（`1 時間 30 分`）。ロケールは、この期間のもの（BHV-11）。
   *
   * `options` は `Intl.DurationFormat` にそのまま渡す（`{ style: "long" }` など）。
   * 小数の欄があるときは、全体の長さ（ミリ秒より下は切り捨て）から割り出した部分を出す。
   * 不正な期間なら `Invalid Date`。
   */
  toLocaleString(options?: Intl.DurationFormatOptions): string {
    // 標準の toLocaleString(locales, options) と取り違えて、ロケールを渡した呼び出しを通さない
    if (
      options !== undefined &&
      (typeof options !== "object" || options === null || Array.isArray(options))
    ) {
      throw new TypeError(
        "intay: toLocaleString にはオプションのオブジェクトだけを渡せます。ロケールは locale(name) で変えます",
      );
    }
    // オプションの誤りは、期間が不正でも知らせる
    const formatter = formatterOf(localeOf(this), options);
    if (Number.isNaN(msOf(this))) return INVALID_DATE;
    const whole = Object.values(partsOf(this)).every((value) => Number.isInteger(value));
    return formatter.format(whole ? partsOf(this) : split(Math.trunc(msOf(this))));
  }

  /**
   * 長さを言い表す（`2時間`）。相対時間と同じ表を使う（BHV-9）。
   *
   * 期間そのものの長さだけで決まる。現在時刻は見ない（BHV-10）。
   * `withSuffix` が真なら、「前」「後」を付ける。正の長さは「後」、0 と負の長さは「前」。
   * 不正な期間なら `Invalid Date`。
   */
  humanize(withSuffix?: boolean): string {
    const text = relativeTime(
      (unit) => msOf(this) / LENGTHS[KEYS[unit]],
      !withSuffix,
      localeOf(this),
      localesOf(this),
    );
    return text ?? INVALID_DATE;
  }

  /**
   * ISO 8601 の期間（`PT1H30M`）。部分から作る。週は日に直す。長さが 0 なら `P0D`。
   * 不正な期間なら `RangeError` を投げる。
   */
  toISOString(): string {
    if (Number.isNaN(msOf(this))) throw new RangeError("intay: 不正な期間は ISO 8601 にできません");
    const { years, months, weeks, days, hours, minutes, seconds, milliseconds } = partsOf(this);
    // 秒は、ミリ秒を足して小数 3 桁に丸める
    const wholeSeconds =
      milliseconds === 0 ? seconds : Math.round((seconds + milliseconds / 1000) * 1000) / 1000;
    const date = field(years, "Y") + field(months, "M") + field(days + weeks * 7, "D");
    const time = field(hours, "H") + field(minutes, "M") + field(wholeSeconds, "S");
    if (date === "" && time === "") return "P0D";
    return `${msOf(this) < 0 ? "-" : ""}P${date}${time === "" ? "" : `T${time}`}`;
  }

  /** `toISOString()` と同じ。不正な期間なら `null`。 */
  toJSON(): string | null {
    return Number.isNaN(msOf(this)) ? null : this.toISOString();
  }
}

/**
 * 期間を日時に足すときの量。年・月・日・時・分・秒・ミリ秒の順に足す。週は日に直す。
 * 不正な期間なら `null`。
 */
export function addendsOf(
  duration: Duration<string>,
): readonly (readonly [NormalizedUnit, number])[] | null {
  if (Number.isNaN(msOf(duration))) return null;
  const parts = partsOf(duration);
  return [
    ["year", parts.years],
    ["month", parts.months],
    ["day", parts.days + parts.weeks * 7],
    ["hour", parts.hours],
    ["minute", parts.minutes],
    ["second", parts.seconds],
    ["millisecond", parts.milliseconds],
  ];
}

/**
 * 期間を作る（BHV-10）。
 *
 * - 数値: ミリ秒。単位を付けると、その単位の数。全体の長さを割って部分にする
 * - オブジェクト: 書いてある欄を、そのまま部分にする
 * - なし: 長さ 0
 *
 * 有限の数にならない長さは、不正な期間にする。
 */
export function createDuration<L extends string>(
  input: unknown,
  unit: unknown,
  locale: string,
  locales?: Locales,
): Duration<L> {
  if (unit != null) {
    const ms = finite(Number(input) * LENGTHS[KEYS[normalizeUnit(unit as OpUnitType)]]);
    return new Duration(ms, split(ms), locale, locales);
  }
  if (input === undefined) return new Duration(0, ZERO, locale, locales);
  if (typeof input === "number") {
    const ms = finite(input);
    return new Duration(ms, split(ms), locale, locales);
  }
  // 配列・Date・期間などは受けない。黙って長さ 0 にしない
  const plain =
    typeof input === "object" &&
    input !== null &&
    Object.getPrototypeOf(input) === Object.prototype;
  if (!plain) throw new TypeError("intay: 期間は、数値かオブジェクトから作ります");
  const { ms, parts } = fromObject(input);
  return new Duration(finite(ms), parts, locale, locales);
}
