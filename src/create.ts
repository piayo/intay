import { toZoned } from "./input.js";
import { Intay } from "./instance.js";
import { assertLocale } from "./locale/index.js";
import type { IntayOptions, LocaleName } from "./types.js";

/**
 * `createIntay()` が返す関数に渡せる入力。
 *
 * - なし・`undefined`: 現在時刻
 * - `null`: 不正な日時
 * - 文字列: オフセットがなければローカル時刻、あればその時点（BHV-3）
 * - 数値: エポックミリ秒
 */
export type IntayInput = string | number | Date | Intay | null | undefined;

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
  assertLocale(locale);
  const intay = (...args: [input?: IntayInput]): Intay => {
    if (args.length > 1) {
      // 書式を指定した解析は Phase 3 で対応する。黙って書式を無視しないよう、はっきり失敗させる
      throw new TypeError("intay: 書式を指定した解析にはまだ対応していません");
    }
    const [input] = args;
    // インスタンスは、日時もロケールもそのまま写す
    return input instanceof Intay ? input.clone() : new Intay(toZoned(input), locale);
  };
  return Object.assign(intay, { locale: (): LocaleName => locale });
}
