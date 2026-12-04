import type { LocaleName } from "./types.js";

/**
 * 日時のインスタンス。Day.js と同じインターフェースを持ち、不変。
 *
 * Phase 1 では生成と `isValid()` `valueOf()` `locale()` だけを持つ。残りは Phase 2 以降で足す。
 */
export class Intay {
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

  /** このインスタンスのロケールを返す。 */
  locale(): LocaleName;
  /** ロケールだけを変えた新しいインスタンスを返す。 */
  locale(name: LocaleName): Intay;
  locale(name?: LocaleName): LocaleName | Intay {
    return name === undefined ? this.#locale : new Intay(this.#zdt, name);
  }
}
