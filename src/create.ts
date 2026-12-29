import { createDuration, Duration, type DurationParts } from "./duration.js";
import { toValue } from "./input.js";
import { Intay, withZone, type IntayInput, type Settings } from "./instance.js";
import { assertLocale, readLocales } from "./locale/index.js";
import { parse } from "./parse.js";
import type { IntayOptions, LocaleName, OpUnitType } from "./types.js";
import { UTC, zoneId } from "./zone.js";

/** `intay.tz`。タイムゾーンを指定して日時を作る（BHV-15）。 */
export interface IntayTimezone<L extends string = never> {
  /**
   * 指定したタイムゾーンの日時を作る。オフセットのない文字列は、そのタイムゾーンの時計の時刻として読む。
   *
   * タイムゾーンを省くと、`setDefault()` で決めたもの。なければローカルのタイムゾーン。
   */
  (input?: IntayInput, timezone?: string): Intay<L>;
  /** 書式を指定して読む。 */
  (input: IntayInput, format: string, timezone: string): Intay<L>;
  /** 実行環境のタイムゾーンの名前。 */
  guess(): string;
  /** タイムゾーンを省いたときの既定を、この関数について決める。省くと、決めていない状態に戻す。 */
  setDefault(timezone?: string): void;
}

/** `createIntay()` が返す関数。Day.js と同じインターフェースを持つ。`L` は、足したロケールの名前。 */
export interface IntayStatic<L extends string = never> {
  /**
   * インスタンスを作る。
   *
   * 書式を渡すと、その書式で文字列を読む（BHV-6）。`strict` が `true` なら、
   * 読んだ日時を同じ書式で出し直した文字列が、入力と一致するときだけ正しい日時にする。
   */
  (input?: IntayInput, format?: string, strict?: boolean): Intay<L>;
  /** この関数の既定のロケールを返す。 */
  locale(): LocaleName | L;
  /**
   * この関数の既定のロケールを変えて、その名前を返す（API-4）。対応していない名前は `TypeError`。
   *
   * 変えたあとに作るインスタンスと期間に効く。すでに作ったものは変わらない。
   */
  locale(name: LocaleName | L): LocaleName | L;
  /**
   * 期間を作る（BHV-10）。
   *
   * - 数値: ミリ秒。単位を付けると、その単位の数
   * - オブジェクト: 欄ごとの数（`{ hours: 1, minutes: 30 }`）
   * - なし: 長さ 0
   */
  duration(input?: number | DurationParts, unit?: OpUnitType): Duration<L>;
  /** UTC の日時を作る。オフセットのない文字列は、UTC の時刻として読む（BHV-15）。 */
  utc(input?: IntayInput, format?: string, strict?: boolean): Intay<L>;
  /** タイムゾーンを指定して日時を作る。 */
  readonly tz: IntayTimezone<L>;
  /** エポック秒から日時を作る。小数も渡せる。ミリ秒より下は切り捨てる。 */
  unix(seconds: number): Intay<L>;
  /** Intay のインスタンスなら true。不正な日時でも true。 */
  isIntay(value: unknown): value is Intay<L>;
  /** 期間なら true。 */
  isDuration(value: unknown): value is Duration<L>;
}

// import と createIntay() では投げない。利用側が先に環境を確かめて、案内を出せるようにする（PLT-1）
function requireTemporal(): void {
  if (typeof Temporal === "undefined") {
    throw new Error(
      "intay: Temporal がない環境では動きません。Chrome 144・Firefox 139・Safari 27.3・Node.js 26 以降が必要です",
    );
  }
}

/**
 * 既定のロケールを決めた関数を作る。既定のロケールは関数ごとに持ち、関数どうしでは共有しない（API-4）。
 *
 * ```ts
 * import "@piayo/intay/locale/ja";
 * const intay = createIntay({ locale: "ja" });
 * intay().locale(); // "ja"
 * ```
 *
 * `locales` で、`ja` と `en` のほかのロケールを足せる（API-5）。
 */
export function createIntay<const L extends string = never>(
  options: IntayOptions<L>,
): IntayStatic<L> {
  type Name = LocaleName | L;
  const locales = readLocales(options.locales);
  let locale: Name = options.locale;
  let settings: Settings | undefined = locales && { locales };
  assertLocale(locale, locales);
  function getOrSetLocale(): Name;
  function getOrSetLocale(name: Name): Name;
  function getOrSetLocale(name?: Name, ...rest: unknown[]): Name {
    // 型にない引数（ロケールを登録するオブジェクトなど）を、黙って無視しない
    if (rest.length > 0)
      throw new TypeError(
        "intay: locale にはロケールの名前だけを渡せます。足すときは createIntay の locales を使います",
      );
    if (name !== undefined) {
      assertLocale(name, locales);
      locale = name;
    }
    return locale;
  }
  /** 日時を作る。`zone` は指定したタイムゾーンの名前。`undefined` ならローカル。 */
  const create = (
    input: IntayInput,
    format: string | undefined,
    strict: boolean | undefined,
    zone?: string,
  ): Intay<L> => {
    // 型にない引数（書式の配列、3 番目のロケール名など）を、黙って無視しない
    if (format != null && typeof format !== "string") {
      throw new TypeError("intay: 書式には文字列だけを渡せます");
    }
    if (strict !== undefined && typeof strict !== "boolean") {
      throw new TypeError("intay: 3 番目の引数には真偽値だけを渡せます");
    }
    const own = zone === undefined ? settings : withZone(settings, zone);
    if (input instanceof Intay) {
      // インスタンスは、日時もロケールもそのまま写す。タイムゾーンを指定したときは、時点だけを写す
      return zone === undefined
        ? (input.clone() as Intay<L>)
        : new Intay(input.valueOf(), locale, zone, own);
    }
    // 文字列から作る日時のタイムゾーンは、生成のときに決める。数値・`Date`・今の日時は、
    // 初めて欄を読むときに決める（BHV-12）
    if (format != null) {
      const clock = zone ?? Temporal.Now.timeZoneId();
      const value = parse(input, format, strict === true, clock, locale, locales);
      return new Intay(value, locale, clock, own);
    }
    const clock = zone ?? (typeof input === "string" ? Temporal.Now.timeZoneId() : undefined);
    // エポックミリ秒だけで決まる入力は、日時のオブジェクトを作らない（BHV-12・BHV-13）
    return new Intay(toValue(input, clock), locale, clock, own);
  };
  const intay = (input?: IntayInput, format?: string, strict?: boolean): Intay<L> => {
    requireTemporal();
    return create(input, format, strict);
  };
  const tz = (
    input?: IntayInput,
    formatOrZone?: string,
    timezone?: string,
    ...rest: unknown[]
  ): Intay<L> => {
    requireTemporal();
    if (rest.length > 0) throw new TypeError("intay: tz に渡せる引数は 3 つまでです");
    const [format, name] =
      timezone === undefined ? [undefined, formatOrZone] : [formatOrZone, timezone];
    const zone = zoneId(name ?? settings?.defaultZone ?? Temporal.Now.timeZoneId());
    // インスタンスは、ロケールも引き継ぐ
    if (input instanceof Intay) return input.tz(zone) as Intay<L>;
    return create(input, format, undefined, zone);
  };
  return Object.assign(intay, {
    locale: getOrSetLocale,
    utc: (input?: IntayInput, format?: string, strict?: boolean): Intay<L> => {
      requireTemporal();
      return create(input, format, strict, UTC);
    },
    tz: Object.assign(tz, {
      guess: (): string => {
        requireTemporal();
        return Temporal.Now.timeZoneId();
      },
      setDefault: (timezone?: string): void => {
        requireTemporal();
        settings =
          timezone === undefined
            ? locales && { locales }
            : { ...settings, defaultZone: zoneId(timezone) };
      },
    }),
    unix: (seconds: number): Intay<L> => {
      requireTemporal();
      return create(seconds * 1000, undefined, undefined);
    },
    isIntay: (value: unknown): value is Intay<L> => value instanceof Intay,
    duration: (input?: number | DurationParts, unit?: OpUnitType): Duration<L> =>
      createDuration(input, unit, locale, locales),
    isDuration: (value: unknown): value is Duration<L> => value instanceof Duration,
  });
}
