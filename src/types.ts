/** 用意してあるロケール。`ja` は、`@piayo/intay/locale/ja` を読み込むと使える（API-7）。 */
export type LocaleName = "ja" | "en";

/** 相対時間の言い表しの欄。1 文字は 1 つぶん（`1分`）、2 文字は 2 つ以上（`%d分`）。`s` は数秒。 */
export type RelativeTimeKey = "s" | "m" | "mm" | "h" | "hh" | "d" | "dd" | "M" | "MM" | "y" | "yy";

/**
 * 相対時間の 1 つの欄。文字列なら `%d` を数に置き換える。
 *
 * 数や「前」「後」の有無で形が変わる言語では、関数にする。`count` は、1 つぶんの欄では 1。
 */
export type RelativeTimeText =
  | string
  | ((count: number, withoutSuffix: boolean, key: RelativeTimeKey, isFuture: boolean) => string);

/** 相対時間の表。 */
export interface RelativeTimeRules extends Readonly<Record<RelativeTimeKey, RelativeTimeText>> {
  /** 未来。`%s` を言い表しに置き換える（`%s後`）。 */
  readonly future: string | ((text: string) => string);
  /** 過去（`%s前`）。 */
  readonly past: string | ((text: string) => string);
}

/** ロケールの規則。Intl から作れないものだけを持つ（API-5）。 */
export interface LocaleRules {
  /** いちばん短い曜日名（`dd`）を、長い名前（`dddd`）と短い名前（`ddd`）から作る。 */
  readonly weekdayMin: (names: { readonly long: string; readonly short: string }) => string;
  /** 相対時間の表。 */
  readonly relativeTime: RelativeTimeRules;
}

/** `createIntay()` の設定。`L` は、`locales` で足したロケールの名前。 */
export interface IntayOptions<L extends string = never> {
  /** この関数で作るインスタンスの既定のロケール。 */
  readonly locale: LocaleName | NoInfer<L>;
  /** この関数に足すロケール（API-5）。キーは BCP 47 の言語タグ（`fr`・`pt-BR` など）。 */
  readonly locales?: Readonly<Record<L, LocaleRules>>;
}

/** 単位の正式名。`date` は月の中の日、`day` は曜日（`get`・`set`）または日（`add`・`startOf` など）。 */
export type Unit = "year" | "month" | "date" | "day" | "hour" | "minute" | "second" | "millisecond";

/** `get`・`set` に渡せる単位。複数形と短縮形も受ける。 */
export type UnitType = Unit | `${Unit}s` | "y" | "M" | "D" | "d" | "h" | "m" | "s" | "ms";

/** `add`・`startOf` などに渡せる単位。`UnitType` に週を足したもの。 */
export type OpUnitType = UnitType | "week" | "weeks" | "w";

/** `diff` に渡せる単位。`OpUnitType` に四半期を足したもの。 */
export type QUnitType = OpUnitType | "quarter" | "quarters" | "Q";
