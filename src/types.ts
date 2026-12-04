/** 対応しているロケール。 */
export type LocaleName = "ja" | "en";

/** `createIntay()` の設定。 */
export interface IntayOptions {
  /** この関数で作るインスタンスの既定のロケール。 */
  readonly locale: LocaleName;
}

/** 単位の正式名。`date` は月の中の日、`day` は曜日（`get`・`set`）または日（`add`・`startOf` など）。 */
export type Unit = "year" | "month" | "date" | "day" | "hour" | "minute" | "second" | "millisecond";

/** `get`・`set` に渡せる単位。複数形と短縮形も受ける。 */
export type UnitType = Unit | `${Unit}s` | "y" | "M" | "D" | "d" | "h" | "m" | "s" | "ms";

/** `add`・`startOf` などに渡せる単位。`UnitType` に週を足したもの。 */
export type OpUnitType = UnitType | "week" | "weeks" | "w";
