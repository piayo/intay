import { Intay } from "./instance.js";
import type { IntayOptions, LocaleName } from "./types.js";

/** `createIntay()` が受け付ける入力。Phase 1 では「なし」と `null` だけ。 */
export type IntayInput = undefined | null;

/** `createIntay()` が返す関数。Day.js と同じインターフェースを持つ。 */
export interface IntayStatic {
  (input?: IntayInput): Intay;
  /** この関数の既定のロケール。設定はできない（API-1）。 */
  locale(): LocaleName;
}

/**
 * 既定のロケールを決めた関数を作る。モジュール単位の状態は持たない（API-1）。
 *
 * ```ts
 * const intay = createIntay({ locale: "ja" });
 * intay().locale(); // "ja"
 * ```
 */
export function createIntay(options: IntayOptions): IntayStatic {
  const { locale } = options;
  const intay = (...args: [input?: IntayInput]): Intay => {
    const [input] = args;
    if (args.length > 1 || (input !== undefined && input !== null)) {
      // Phase 2 で対応する入力。黙って現在時刻を返さないよう、はっきり失敗させる
      throw new TypeError("intay: この入力にはまだ対応していません");
    }
    return new Intay(input === null ? null : Temporal.Now.zonedDateTimeISO(), locale);
  };
  return Object.assign(intay, { locale: (): LocaleName => locale });
}
