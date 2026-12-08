import { createDuration, Duration, type DurationParts } from "./duration.js";
import { toValue } from "./input.js";
import { Intay, type IntayInput } from "./instance.js";
import { assertLocale } from "./locale/index.js";
import { parse } from "./parse.js";
import type { IntayOptions, LocaleName, OpUnitType } from "./types.js";

/** `createIntay()` が返す関数。Day.js と同じインターフェースを持つ。 */
export interface IntayStatic {
  /**
   * インスタンスを作る。
   *
   * 書式を渡すと、その書式で文字列を読む（BHV-6）。`strict` が `true` なら、
   * 読んだ日時を同じ書式で出し直した文字列が、入力と一致するときだけ正しい日時にする。
   */
  (input?: IntayInput, format?: string, strict?: boolean): Intay;
  /** この関数の既定のロケールを返す。 */
  locale(): LocaleName;
  /**
   * この関数の既定のロケールを変えて、その名前を返す（API-4）。対応していない名前は `TypeError`。
   *
   * 変えたあとに作るインスタンスと期間に効く。すでに作ったものは変わらない。
   */
  locale(name: LocaleName): LocaleName;
  /**
   * 期間を作る（BHV-10）。
   *
   * - 数値: ミリ秒。単位を付けると、その単位の数
   * - オブジェクト: 欄ごとの数（`{ hours: 1, minutes: 30 }`）
   * - なし: 長さ 0
   */
  duration(input?: number | DurationParts, unit?: OpUnitType): Duration;
  /** 期間なら true。 */
  isDuration(value: unknown): value is Duration;
}

/**
 * 既定のロケールを決めた関数を作る。既定のロケールは関数ごとに持ち、関数どうしでは共有しない（API-4）。
 *
 * ```ts
 * const intay = createIntay({ locale: "ja" });
 * intay().locale(); // "ja"
 * ```
 */
export function createIntay(options: IntayOptions): IntayStatic {
  let { locale } = options;
  assertLocale(locale);
  function getOrSetLocale(): LocaleName;
  function getOrSetLocale(name: LocaleName): LocaleName;
  function getOrSetLocale(name?: LocaleName, ...rest: unknown[]): LocaleName {
    // 型にない引数（ロケールを登録するオブジェクトなど）を、黙って無視しない
    if (rest.length > 0) throw new TypeError("intay: locale にはロケールの名前だけを渡せます");
    if (name !== undefined) {
      assertLocale(name);
      locale = name;
    }
    return locale;
  }
  const intay = (input?: IntayInput, format?: string, strict?: boolean): Intay => {
    // 型にない引数（書式の配列、3 番目のロケール名など）を、黙って無視しない
    if (format != null && typeof format !== "string") {
      throw new TypeError("intay: 書式には文字列だけを渡せます");
    }
    if (strict !== undefined && typeof strict !== "boolean") {
      throw new TypeError("intay: 3 番目の引数には真偽値だけを渡せます");
    }
    // インスタンスは、日時もロケールもそのまま写す
    if (input instanceof Intay) return input.clone();
    // 文字列から作る日時のタイムゾーンは、生成のときに決める。数値・`Date`・今の日時は、
    // 初めて欄を読むときに決める（BHV-12）
    if (format != null) {
      const zone = Temporal.Now.timeZoneId();
      return new Intay(parse(input, format, strict === true, locale, zone), locale, zone);
    }
    const zone = typeof input === "string" ? Temporal.Now.timeZoneId() : undefined;
    // エポックミリ秒だけで決まる入力は、日時のオブジェクトを作らない（BHV-12・BHV-13）
    return new Intay(toValue(input, zone), locale, zone);
  };
  return Object.assign(intay, {
    locale: getOrSetLocale,
    duration: (input?: number | DurationParts, unit?: OpUnitType): Duration =>
      createDuration(input, unit, locale),
    isDuration: (value: unknown): value is Duration => value instanceof Duration,
  });
}
