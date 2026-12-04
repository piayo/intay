/** 対応しているロケール。 */
export type LocaleName = "ja" | "en";

/** `createIntay()` の設定。 */
export interface IntayOptions {
  /** この関数で作るインスタンスの既定のロケール。 */
  readonly locale: LocaleName;
}

/** 単位の正式名。 */
export type Unit = "year" | "month" | "date" | "day" | "hour" | "minute" | "second" | "millisecond";

/** `startOf` などに渡せる単位（Day.js と互換。複数形と短縮形も受ける）。 */
export type OpUnitType =
  | Unit
  | "week"
  | `${Exclude<Unit, "date">}s`
  | "y"
  | "M"
  | "D"
  | "d"
  | "h"
  | "m"
  | "s"
  | "ms"
  | "w";
