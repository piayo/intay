import { DEFAULT_TEMPLATE, format } from "./format.js";
import type { LocaleName } from "./types.js";

/** 日時のインスタンス。Day.js と同じインターフェースを持ち、不変。 */
export class Intay {
  /** ローカルのタイムゾーンの日時。精度はミリ秒。`null` は不正な日時（BHV-2）。 */
  readonly #zdt: Temporal.ZonedDateTime | null;
  readonly #locale: LocaleName;

  /** @internal 直接 new しない。`createIntay()` が返す関数を使う。 */
  constructor(zdt: Temporal.ZonedDateTime | null, locale: LocaleName) {
    this.#zdt = zdt;
    this.#locale = locale;
  }

  /** 正しい日時なら true。 */
  isValid(): boolean {
    return this.#zdt !== null;
  }

  /** エポックミリ秒。不正な日時なら `NaN`。 */
  valueOf(): number {
    return this.#zdt?.epochMilliseconds ?? Number.NaN;
  }

  /** エポック秒（切り捨て）。不正な日時なら `NaN`。 */
  unix(): number {
    return Math.floor(this.valueOf() / 1000);
  }

  /** `Date` にする。不正な日時なら Invalid Date。 */
  toDate(): Date {
    return new Date(this.valueOf());
  }

  /** UTC の ISO 8601（`2026-12-04T06:07:09.123Z`）。不正な日時なら `RangeError` を投げる。 */
  toISOString(): string {
    if (this.#zdt === null) throw new RangeError("intay: 不正な日時は ISO 8601 にできません");
    return this.#zdt.toInstant().toString({ smallestUnit: "millisecond" });
  }

  /** `toISOString()` と同じ。不正な日時なら `null`。 */
  toJSON(): string | null {
    return this.#zdt === null ? null : this.toISOString();
  }

  /**
   * 書式テンプレートに従って文字列にする。省くと `YYYY-MM-DDTHH:mm:ssZ`。
   * 不正な日時なら `Invalid Date`。
   */
  format(template?: string): string {
    if (this.#zdt === null) return "Invalid Date";
    // 空文字列も、省いたときと同じ書式にする
    return format(this.#zdt, template || DEFAULT_TEMPLATE);
  }

  /** `Date#toUTCString()` と同じ形（`Fri, 04 Dec 2026 06:07:09 GMT`）。不正な日時なら `Invalid Date`。 */
  toString(): string {
    return this.toDate().toUTCString();
  }

  /** 同じ日時・同じロケールの別インスタンス。 */
  clone(): Intay {
    return new Intay(this.#zdt, this.#locale);
  }

  /** このインスタンスのロケールを返す。 */
  locale(): LocaleName;
  /** ロケールだけを変えた新しいインスタンスを返す。 */
  locale(name: LocaleName): Intay;
  locale(name?: LocaleName): LocaleName | Intay {
    return name === undefined ? this.#locale : new Intay(this.#zdt, name);
  }
}
