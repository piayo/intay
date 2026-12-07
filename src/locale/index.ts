/**
 * ロケールごとの名前と文字列。
 *
 * - 月名・曜日・午前午後は `Intl.DateTimeFormat` から作る（BHV-5）。Intl にない規則だけを、
 *   ロケールごとのファイルに置く。作った表は、ロケールごとに 1 度だけ作って持つ
 * - 相対時間の文字列表は、ロケールごとのファイルに持つ（BHV-1）
 */
import type { LocaleName } from "../types.js";
import * as en from "./en.js";
import * as ja from "./ja.js";

/** 月は 1 月から、曜日は日曜から並べる。 */
export interface Names {
  /** `MMMM` */
  readonly months: readonly string[];
  /** `MMM` */
  readonly monthsShort: readonly string[];
  /** `dddd` */
  readonly weekdays: readonly string[];
  /** `ddd` */
  readonly weekdaysShort: readonly string[];
  /** `dd` */
  readonly weekdaysMin: readonly string[];
  /** `A`。午前、午後の順。`a` は、これを小文字にする。 */
  readonly meridiem: readonly string[];
}

/**
 * 相対時間の文字列表。`%d` は数、`%s` は言い表し（`3日` など）に置き換える。
 *
 * 1 文字の欄は 1 つぶん（`1分`）、2 文字の欄は 2 つ以上（`%d分`）の言い表し。
 */
export interface RelativeTime {
  /** 未来（`%s後`） */
  readonly future: string;
  /** 過去（`%s前`） */
  readonly past: string;
  /** 数秒 */
  readonly s: string;
  readonly m: string;
  readonly mm: string;
  readonly h: string;
  readonly hh: string;
  readonly d: string;
  readonly dd: string;
  readonly M: string;
  readonly MM: string;
  readonly y: string;
  readonly yy: string;
}

/** ロケールごとのファイルが持つもの。 */
interface Rules {
  readonly weekdayMin: (names: { readonly long: string; readonly short: string }) => string;
  readonly relativeTime: RelativeTime;
}

const RULES = { ja, en } satisfies Record<LocaleName, Rules>;

/** 対応しているロケールの名前かを確かめる。ほかは `TypeError`。 */
export function assertLocale(name: unknown): asserts name is LocaleName {
  if (typeof name !== "string" || !Object.hasOwn(RULES, name)) {
    throw new TypeError(`intay: ロケール ${String(name)} は使えません`);
  }
}

const MONTHS = Array.from({ length: 12 }, (_, month) => Date.UTC(2026, month, 1));
/** 2026-01-04 は日曜。 */
const WEEKDAYS = Array.from({ length: 7 }, (_, day) => Date.UTC(2026, 0, 4 + day));
/** 0 時と 12 時。 */
const HALVES = [0, 12].map((hour) => Date.UTC(2026, 0, 1, hour));

function build(locale: LocaleName): Names {
  const formatter = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options });
  const list = (times: readonly number[], options: Intl.DateTimeFormatOptions) => {
    const f = formatter(options);
    return times.map((time) => f.format(time));
  };

  const weekdays = list(WEEKDAYS, { weekday: "long" });
  const weekdaysShort = list(WEEKDAYS, { weekday: "short" });
  const hour = formatter({ hour: "numeric", hour12: true });
  return {
    months: list(MONTHS, { month: "long" }),
    monthsShort: list(MONTHS, { month: "short" }),
    weekdays,
    weekdaysShort,
    weekdaysMin: weekdays.map((long, day) =>
      RULES[locale].weekdayMin({ long, short: weekdaysShort[day] ?? long }),
    ),
    meridiem: HALVES.map(
      (time) => hour.formatToParts(time).find((part) => part.type === "dayPeriod")?.value ?? "",
    ),
  };
}

const cache = new Map<LocaleName, Names>();

/** ロケールの名前の表。 */
export function namesOf(locale: LocaleName): Names {
  let names = cache.get(locale);
  if (names === undefined) {
    names = build(locale);
    cache.set(locale, names);
  }
  return names;
}

/** ロケールの相対時間の文字列表。 */
export function relativeTimeOf(locale: LocaleName): RelativeTime {
  return RULES[locale].relativeTime;
}
