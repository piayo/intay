/**
 * 期間（BHV-10）。
 *
 * 全体の長さ（ミリ秒）と、部分（年・月・日・時・分・秒・ミリ秒）の 2 つを持つ。
 * 年と月は固定長で数える。暦の上の日付にも、現在時刻にも結び付かない。
 */
import { INVALID_DATE } from "./format.js";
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

/** ISO 8601 の 1 つの欄。0 なら書かない。符号は先頭にまとめて付けるので、ここでは外す。 */
const field = (amount: number, designator: string): string =>
  amount === 0 ? "" : `${Math.abs(amount)}${designator}`;

/** 期間。不変。`createIntay()` が返す関数の `duration()` で作る。 */
export class Duration {
  /** 全体の長さ（ミリ秒）。`NaN` は不正な期間。 */
  readonly #ms: number;
  readonly #parts: Parts;
  readonly #locale: LocaleName;

  /** @internal 直接 new しない。`intay.duration()` を使う。 */
  constructor(ms: number, parts: Parts, locale: LocaleName) {
    this.#ms = ms;
    this.#parts = parts;
    this.#locale = locale;
  }

  /** 部分の値。不正な期間なら `NaN`。`-0` は返さない。 */
  #part(key: Key): number {
    return Number.isNaN(this.#ms) ? Number.NaN : positiveZero(this.#parts[key]);
  }

  /** 期間全体をミリ秒で表した数。不正な期間なら `NaN`（ほかの `as*` も同じ）。 */
  asMilliseconds(): number {
    return this.#ms;
  }

  /** 期間全体を秒で表した数。 */
  asSeconds(): number {
    return this.#ms / LENGTHS.seconds;
  }

  /** 期間全体を分で表した数。 */
  asMinutes(): number {
    return this.#ms / LENGTHS.minutes;
  }

  /** 期間全体を時間で表した数。 */
  asHours(): number {
    return this.#ms / LENGTHS.hours;
  }

  /** 期間全体を日で表した数。1 日は 24 時間。 */
  asDays(): number {
    return this.#ms / LENGTHS.days;
  }

  /** 期間全体を週で表した数。 */
  asWeeks(): number {
    return this.#ms / LENGTHS.weeks;
  }

  /** 期間全体を月で表した数。1 か月は 365 日の 12 分の 1。 */
  asMonths(): number {
    return this.#ms / LENGTHS.months;
  }

  /** 期間全体を年で表した数。1 年は 365 日。 */
  asYears(): number {
    return this.#ms / LENGTHS.years;
  }

  /** ミリ秒の部分。全体の長さから求める（1000 で割った余り）。 */
  milliseconds(): number {
    return positiveZero(this.#ms % LENGTHS.seconds);
  }

  /** 秒の部分。 */
  seconds(): number {
    return this.#part("seconds");
  }

  /** 分の部分。 */
  minutes(): number {
    return this.#part("minutes");
  }

  /** 時の部分。 */
  hours(): number {
    return this.#part("hours");
  }

  /** 日の部分。 */
  days(): number {
    return this.#part("days");
  }

  /** 全体の長さを週で数えて、0 の方向へ切り捨てた数。部分ではない。 */
  weeks(): number {
    return positiveZero(Math.trunc(this.#ms / LENGTHS.weeks));
  }

  /** 月の部分。 */
  months(): number {
    return this.#part("months");
  }

  /** 年の部分。 */
  years(): number {
    return this.#part("years");
  }

  /**
   * 長さを言い表す（`2時間`）。相対時間と同じ表を使う（BHV-9）。
   *
   * 期間そのものの長さだけで決まる。現在時刻は見ない（BHV-10）。
   * `withSuffix` が真なら、「前」「後」を付ける。正の長さは「後」、0 と負の長さは「前」。
   * 不正な期間なら `Invalid Date`。
   */
  humanize(withSuffix?: boolean): string {
    const text = relativeTime((unit) => this.#ms / LENGTHS[KEYS[unit]], this.#locale, !withSuffix);
    return text ?? INVALID_DATE;
  }

  /**
   * ISO 8601 の期間（`PT1H30M`）。部分から作る。週は日に直す。長さが 0 なら `P0D`。
   * 不正な期間なら `RangeError` を投げる。
   */
  toISOString(): string {
    if (Number.isNaN(this.#ms)) throw new RangeError("intay: 不正な期間は ISO 8601 にできません");
    const { years, months, weeks, days, hours, minutes, seconds, milliseconds } = this.#parts;
    // 秒は、ミリ秒を足して小数 3 桁に丸める
    const wholeSeconds =
      milliseconds === 0 ? seconds : Math.round((seconds + milliseconds / 1000) * 1000) / 1000;
    const date = field(years, "Y") + field(months, "M") + field(days + weeks * 7, "D");
    const time = field(hours, "H") + field(minutes, "M") + field(wholeSeconds, "S");
    if (date === "" && time === "") return "P0D";
    return `${this.#ms < 0 ? "-" : ""}P${date}${time === "" ? "" : `T${time}`}`;
  }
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
export function createDuration(input: unknown, unit: unknown, locale: LocaleName): Duration {
  const invalid = (ms: number) => (Number.isFinite(ms) ? ms : Number.NaN);
  if (unit != null) {
    const ms = invalid(Number(input) * LENGTHS[KEYS[normalizeUnit(unit as OpUnitType)]]);
    return new Duration(ms, split(ms), locale);
  }
  if (input === undefined) return new Duration(0, ZERO, locale);
  if (typeof input === "number") {
    const ms = invalid(input);
    return new Duration(ms, split(ms), locale);
  }
  // 配列・Date・期間などは受けない。黙って長さ 0 にしない
  const plain =
    typeof input === "object" &&
    input !== null &&
    Object.getPrototypeOf(input) === Object.prototype;
  if (!plain) throw new TypeError("intay: 期間は、数値かオブジェクトから作ります");
  const { ms, parts } = fromObject(input);
  return new Duration(invalid(ms), parts, locale);
}
