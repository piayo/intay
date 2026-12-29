/**
 * ロケールごとの名前と文字列。
 *
 * - 月名・曜日・午前午後は `Intl.DateTimeFormat` から作る（BHV-5）。Intl にない規則だけを、
 *   ロケールごとのファイルに置く。作った表は、ロケールごとに 1 度だけ作って持つ
 * - 相対時間の文字列表は、ロケールごとのファイルに持つ（BHV-1）
 * - 最初から入っているのは `en` だけ。`ja` は `./ja.js` を読み込むと使える（API-7）
 * - ほかのロケールは、`createIntay()` の `locales` で関数ごとに足す（API-5）
 */
import type { LocaleName, LocaleRules, RelativeTimeRules } from "../types.js";
import * as en from "./en.js";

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

/** 関数に足したロケールの規則。足していなければ `undefined`（API-5）。 */
export type Locales = Readonly<Record<string, LocaleRules>>;

/** 使えるロケールの規則。`ja` は、`./ja.js` を読み込むと入る（API-7）。 */
const RULES: Record<string, LocaleRules> = { en };

/** 用意してあるロケールを使えるようにする。`./ja.js` だけが呼ぶ。利用者には出さない（API-7）。 */
export function register(name: LocaleName, rules: LocaleRules): void {
  RULES[name] = rules;
}

/** 用意してあるロケールの名前か。読み込んでいなくても真にする。 */
const isProvided = (name: string): boolean => name === "ja" || Object.hasOwn(RULES, name);

const RELATIVE_TIME_KEYS = Object.keys(en.relativeTime) as (keyof RelativeTimeRules)[];

/** ロケールの規則。用意してあるものを先に見る（上書きは受けない）。 */
const rulesOf = (locale: string, locales: Locales | undefined): LocaleRules =>
  (Object.hasOwn(RULES, locale) ? RULES[locale] : (locales as Locales)[locale]) as LocaleRules;

/** 使えるロケールの名前かを確かめる。ほかは `TypeError`。 */
export function assertLocale(name: unknown, locales?: Locales): asserts name is string {
  if (
    typeof name !== "string" ||
    !(Object.hasOwn(RULES, name) || (locales !== undefined && Object.hasOwn(locales, name)))
  ) {
    if (name === "ja") {
      throw new TypeError(
        'intay: ロケール ja を使うには、先に import "@piayo/intay/locale/ja" で読み込みます',
      );
    }
    throw new TypeError(`intay: ロケール ${String(name)} は使えません`);
  }
}

/** Intl が、その言語のデータを持っているか。名前の形の誤りも偽にする。 */
function isSupported(name: string): boolean {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(name).length > 0;
  } catch {
    return false;
  }
}

/**
 * 足すロケールを確かめて、写しを作る（API-5）。1 つもなければ `undefined`。誤りは `TypeError`。
 *
 * 写しは凍結しない。インスタンスが持つので、Proxy で深く包まれても読めるようにする（API-3）。
 */
export function readLocales(input: unknown): Locales | undefined {
  if (input === undefined) return undefined;
  if (typeof input !== "object" || input === null) {
    throw new TypeError("intay: locales には、ロケールの名前と規則のオブジェクトを渡します");
  }
  const locales: Record<string, LocaleRules> = {};
  for (const [name, value] of Object.entries(input)) {
    // `ja` は、読み込んだかどうかで結果を変えない
    if (isProvided(name)) {
      throw new TypeError(`intay: 用意してあるロケール ${name} は上書きできません`);
    }
    // 黙って実行環境の言語で出さない
    if (!isSupported(name)) {
      throw new TypeError(`intay: ロケール ${name} の月や曜日の名前が、この環境にありません`);
    }
    const { weekdayMin, relativeTime } = (value ?? {}) as Partial<LocaleRules>;
    if (typeof weekdayMin !== "function") {
      throw new TypeError(`intay: ロケール ${name} の規則に weekdayMin がありません`);
    }
    for (const key of RELATIVE_TIME_KEYS) {
      if (!["string", "function"].includes(typeof relativeTime?.[key])) {
        throw new TypeError(`intay: ロケール ${name} の規則に relativeTime.${key} がありません`);
      }
    }
    locales[name] = { weekdayMin, relativeTime: { ...(relativeTime as RelativeTimeRules) } };
  }
  return Object.keys(locales).length > 0 ? locales : undefined;
}

const MONTHS = Array.from({ length: 12 }, (_, month) => Date.UTC(2026, month, 1));
/** 2026-01-04 は日曜。 */
const WEEKDAYS = Array.from({ length: 7 }, (_, day) => Date.UTC(2026, 0, 4 + day));
/** 0 時と 12 時。 */
const HALVES = [0, 12].map((hour) => Date.UTC(2026, 0, 1, hour));

function build(locale: string, rules: LocaleRules): Names {
  const formatter = (options: Intl.DateTimeFormatOptions) =>
    // 既定の暦が西暦でないロケール（`th`・`fa` など）でも、西暦の月の名前にする
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", calendar: "gregory", ...options });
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
      rules.weekdayMin({ long, short: weekdaysShort[day] ?? long }),
    ),
    meridiem: HALVES.map(
      (time) => hour.formatToParts(time).find((part) => part.type === "dayPeriod")?.value ?? "",
    ),
  };
}

/** 名前の表の控え。キーは規則のオブジェクト。関数ごとに規則が違っても混ざらない。 */
const cache = new WeakMap<LocaleRules, Names>();

/** ロケールの名前の表。 */
export function namesOf(locale: string, locales?: Locales): Names {
  const rules = rulesOf(locale, locales);
  let names = cache.get(rules);
  if (names === undefined) {
    names = build(locale, rules);
    cache.set(rules, names);
  }
  return names;
}

/** ロケールの相対時間の表。 */
export function relativeTimeOf(locale: string, locales?: Locales): RelativeTimeRules {
  return rulesOf(locale, locales).relativeTime;
}
