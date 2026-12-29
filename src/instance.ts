import {
  addDays,
  addMonths,
  civilAt,
  endOfUnit,
  epochFromFields,
  offsetMinutesOf as civilOffsetMinutesOf,
  remember,
  shift,
  startOfUnit,
  type Civil,
  type Clock,
} from "./civil.js";
import { addendsOf, Duration } from "./duration.js";
import { DEFAULT_TEMPLATE, format, INVALID_DATE, offsetMinutesOf, UTC_TEMPLATE } from "./format.js";
import { fromEpochMilliseconds, orInvalid, toValue, toZoned, validMs } from "./input.js";
import { assertLocale, type Locales } from "./locale/index.js";
import { relativeTime, type RelativeUnit } from "./relative.js";
import type { LocaleName, OpUnitType, QUnitType, UnitType } from "./types.js";
import { MILLISECONDS, normalizeUnit, type NormalizedUnit } from "./units.js";
import { offsetName, offsetZone, UTC, zoneId } from "./zone.js";

/** `get`・`set` で扱う欄。週はない。 */
type Field = Exclude<NormalizedUnit, "week">;

function fieldOf(unit: UnitType): Field {
  const field = normalizeUnit(unit);
  if (field === "week") throw new TypeError("intay: 単位 week は get・set では使えません");
  return field;
}

function getField(zdt: Clock, field: Field): number {
  switch (field) {
    case "month":
      return zdt.month - 1;
    case "date":
      return zdt.day;
    case "day":
      return zdt.dayOfWeek % 7;
    default:
      return zdt[field];
  }
}

/**
 * ローカルの日時を、`zdt` と同じタイムゾーンの日時にする（BHV-4）。
 *
 * 同じ日の中で時刻だけが変わるときは、今のオフセットがその時刻でも有効なら、それを保つ
 * （重複する時刻の 2 回目にいれば、2 回目のまま）。日が変わるときは、`add` と同じ規則で決める。
 */
function resolve(
  zdt: Temporal.ZonedDateTime,
  plain: Temporal.PlainDateTime,
): Temporal.ZonedDateTime {
  if (!plain.toPlainDate().equals(zdt.toPlainDate())) return plain.toZonedDateTime(zdt.timeZoneId);
  const { hour, minute, second, millisecond } = plain;
  return zdt.with({ hour, minute, second, millisecond });
}

/**
 * 欄を `value` にする（BHV-4）。
 *
 * - 範囲外の値は繰り上げ・繰り下げる
 * - 月と年を変えたときは、日を月末に丸める
 * - 小数は切り捨てる
 */
function setField(
  zdt: Temporal.ZonedDateTime,
  field: Field,
  value: number,
): Temporal.ZonedDateTime {
  const plain = zdt.toPlainDateTime();
  const integer = Math.trunc(value);
  switch (field) {
    case "year":
      return resolve(zdt, plain.with({ year: integer }));
    case "month":
      return resolve(zdt, plain.add({ months: integer - (plain.month - 1) }));
    case "date":
      return resolve(zdt, plain.add({ days: integer - plain.day }));
    case "day": {
      // 曜日は、日に直してから切り捨てる
      const day = Math.trunc(plain.day + value - (plain.dayOfWeek % 7));
      return resolve(zdt, plain.add({ days: day - plain.day }));
    }
    case "hour":
      return resolve(zdt, plain.add({ hours: integer - plain.hour }));
    case "minute":
      return resolve(zdt, plain.add({ minutes: integer - plain.minute }));
    case "second":
      return resolve(zdt, plain.add({ seconds: integer - plain.second }));
    case "millisecond":
      return resolve(zdt, plain.add({ milliseconds: integer - plain.millisecond }));
  }
}

/**
 * 欄を `value` にする。整数の計算で済まなければ `undefined`（BHV-13）。規則は `setField()` と同じ。
 */
function setCivil(civil: Civil, field: Field, value: number): number | undefined {
  const integer = Math.trunc(value);
  switch (field) {
    case "year":
      return addMonths(civil, (integer - civil.year) * 12);
    case "month":
      return addMonths(civil, integer - (civil.month - 1));
    case "date":
      return addDays(civil, integer - civil.day);
    case "day":
      // 曜日は、日に直してから切り捨てる
      return addDays(civil, Math.trunc(civil.day + value - (civil.dayOfWeek % 7)) - civil.day);
    default:
      return shift(civil, (integer - civil[field]) * MILLISECONDS[field]);
  }
}

/**
 * 量を足す（BHV-4）。
 *
 * - 年と月: 暦で足す。小数は 0 の方向へ切り捨てる
 * - 週と日: 暦で足す。夏時間の日も 1 日は 1 日。小数は四捨五入する
 * - 時以下: 経過時間で足す。ミリ秒より下は切り捨てる
 */
function add(
  zdt: Temporal.ZonedDateTime,
  amount: number,
  unit: NormalizedUnit,
): Temporal.ZonedDateTime {
  switch (unit) {
    case "year":
      return zdt.add({ years: Math.trunc(amount) });
    case "month":
      return zdt.add({ months: Math.trunc(amount) });
    case "week":
      return zdt.add({ days: Math.round(amount * 7) });
    case "day":
    case "date":
      return zdt.add({ days: Math.round(amount) });
    default:
      return fromEpochMilliseconds(
        Math.trunc(zdt.epochMilliseconds + amount * MILLISECONDS[unit]),
        zdt.timeZoneId,
      );
  }
}

/** 単位の最初の時点。週は日曜から始まる。 */
function startOf(zdt: Temporal.ZonedDateTime, unit: NormalizedUnit): Temporal.ZonedDateTime {
  const date = zdt.toPlainDate();
  switch (unit) {
    // 日以上は、その日の最初の時点にする。0 時が存在しない日は、存在する最初の時刻になる
    case "year":
      return date.with({ month: 1, day: 1 }).toZonedDateTime(zdt.timeZoneId);
    case "month":
      return date.with({ day: 1 }).toZonedDateTime(zdt.timeZoneId);
    case "week":
      return date.subtract({ days: zdt.dayOfWeek % 7 }).toZonedDateTime(zdt.timeZoneId);
    case "day":
    case "date":
      return zdt.startOfDay();
    // 時以下は、今のオフセットを保ったまま下の欄を 0 にする
    case "hour":
      return zdt.with({ minute: 0, second: 0, millisecond: 0 });
    case "minute":
      return zdt.with({ second: 0, millisecond: 0 });
    case "second":
      return zdt.with({ millisecond: 0 });
    case "millisecond":
      return zdt;
  }
}

/** 単位の最後の時点（ミリ秒の精度）。 */
function endOf(zdt: Temporal.ZonedDateTime, unit: NormalizedUnit): Temporal.ZonedDateTime {
  const first = startOf(zdt, unit).toPlainDate();
  // 日以上は、次の単位の最初の時点から 1 ミリ秒引く
  const before = (next: Temporal.PlainDate) =>
    next.toZonedDateTime(zdt.timeZoneId).subtract({ milliseconds: 1 });
  switch (unit) {
    case "year":
      return before(first.add({ years: 1 }));
    case "month":
      return before(first.add({ months: 1 }));
    case "week":
      return before(first.add({ days: 7 }));
    case "day":
    case "date":
      return before(first.add({ days: 1 }));
    // 時以下は、今のオフセットを保ったまま下の欄を最大にする
    case "hour":
      return zdt.with({ minute: 59, second: 59, millisecond: 999 });
    case "minute":
      return zdt.with({ second: 59, millisecond: 999 });
    case "second":
      return zdt.with({ millisecond: 999 });
    case "millisecond":
      return zdt;
  }
}

/** 時計の時刻を、エポックミリ秒と同じ物差しで数えた値。 */
function wallMilliseconds(zdt: Temporal.ZonedDateTime): number {
  return zdt.epochMilliseconds + zdt.offsetNanoseconds / 1_000_000;
}

/**
 * `a - b` を月で数える（BHV-8）。`add` と対になる: `b` に n か月足して `a` になるなら n。
 *
 * 1. 年と月の欄だけから、暦の月数を出す
 * 2. 片方にその月数を足した日時（月末は丸める）を基準にして、もう片方とのずれを出す
 * 3. ずれを、基準からずれの向きへ 1 か月ぶんの長さで割って、端数にする
 *
 * 足すのは、日の大きいほうにする。月末が丸められて、1/31 と 2/28 の差がちょうど 1 か月になる。
 */
function monthsBetween(a: Temporal.ZonedDateTime, b: Temporal.ZonedDateTime): number {
  if (a.day < b.day) return -monthsBetween(b, a);
  const whole = (b.year - a.year) * 12 + (b.month - a.month);
  const anchor = a.add({ months: whole }).epochMilliseconds;
  const rest = b.epochMilliseconds - anchor;
  const next = a.add({ months: whole + (rest < 0 ? -1 : 1) }).epochMilliseconds;
  return -(whole + rest / Math.abs(next - anchor));
}

/**
 * `a - b` を年か月で、暦で数える。端数も返す（BHV-8）。年は月の 12 分の 1。
 *
 * ほかの単位は、日時のオブジェクトを作らずに数える。週と日は時計の時刻の差で数え、夏時間の日も
 * 1 日は 1 日。時以下は経過時間で数える。
 */
const diff = (
  a: Temporal.ZonedDateTime,
  b: Temporal.ZonedDateTime,
  unit: "year" | "month",
): number => monthsBetween(a, b) / (unit === "year" ? 12 : 1);

/** 比べる相手をインスタンスにする。今の日時は、ここで 1 度だけ読む。 */
const instanceOf = (input: IntayInput): Intay<string> =>
  input instanceof Intay ? input : new Intay(toValue(input), "en");

/** 同じ時点を、タイムゾーン `zone` で読むインスタンス。すでにそうなら、そのまま返す（BHV-15）。 */
const inZone = (instance: Intay<string>, zone: string): Intay<string> =>
  zoneOf(instance) === zone ? instance : new Intay(msOf(instance), "en", zone);

/** 正しい日時の、時計の時刻をエポックミリ秒と同じ物差しで数えた値。整数で計算できれば、それを使う。 */
const wallOf = (instance: Intay<string>): number =>
  civilOf(instance)?.local ?? wallMilliseconds(zonedOf(instance) as Temporal.ZonedDateTime);

/**
 * `from` から見た `to` を、`speaker` のロケールで言い表す（BHV-9）。どちらかが不正なら `Invalid Date`。
 *
 * 日時のオブジェクトは、月と年で数えるときにだけ作る（BHV-12）。数え方は `diff()` と同じ。
 */
function relative(
  from: Intay<string>,
  to: Intay<string>,
  withoutSuffix: boolean | undefined,
  speaker: Intay<string>,
): string {
  const elapsed = msOf(to) - msOf(from);
  if (Number.isNaN(elapsed)) return INVALID_DATE;
  const diffIn = (unit: RelativeUnit): number => {
    if (isClockUnit(unit)) return elapsed / MILLISECONDS[unit];
    // 日・月・年は、speaker のタイムゾーンの時計で数える
    const zone = zoneOf(speaker);
    const last = inZone(to, zone);
    const first = inZone(from, zone);
    if (unit === "day") return (wallOf(last) - wallOf(first)) / 86_400_000;
    const a = zonedOf(last) as Temporal.ZonedDateTime;
    const b = zonedOf(first) as Temporal.ZonedDateTime;
    // 表せる範囲の端では、月の差を数えられないことがある
    return orInvalid(() => diff(a, b, unit)) ?? Number.NaN;
  };
  return (
    relativeTime(diffIn, Boolean(withoutSuffix), localeOf(speaker), localesOf(speaker)) ??
    INVALID_DATE
  );
}

/** `isBetween` の両端の指定。1 文字目が `a`、2 文字目が `b`。`[` `]` は含む、`(` `)` は含まない。 */
const INCLUSIVITIES = ["()", "[]", "[)", "(]"] as const;
type Inclusivity = (typeof INCLUSIVITIES)[number];

/**
 * 生成・比較・`diff` に渡せる入力。
 *
 * - なし・`undefined`: 現在時刻
 * - `null`: 不正な日時
 * - 文字列: オフセットがなければローカル時刻、あればその時点（BHV-3）
 * - 数値: エポックミリ秒
 * - `toDate()` を持つオブジェクト（ほかの日時ライブラリのインスタンスなど）: その時点（BHV-14）
 *
 * 書式を付けたときは、文字列だけを読む。ほかの入力は不正な日時になる（インスタンスは除く）。
 */
export type IntayInput =
  | string
  | number
  | Date
  | Intay<string>
  | { toDate(): Date }
  | null
  | undefined;

/** 作った関数と、変換のメソッドから引き継ぐ設定。書き換えずに、作り直す。 */
export interface Settings {
  /** 関数に足したロケールの規則（API-5）。 */
  readonly locales?: Locales;
  /** `tz()` の引数を省いたときのタイムゾーン。`tz.setDefault()` で決めたもの（API-8）。 */
  readonly defaultZone?: string;
  /** `utc()`・`tz()`・`utcOffset()` で指定したタイムゾーン。なければローカル（BHV-15）。 */
  readonly zone?: string;
}

/** 指定したタイムゾーンだけを変えた設定。`undefined` ならローカルに戻す。1 つもなければ `undefined`。 */
export function withZone(
  settings: Settings | undefined,
  zone: string | undefined,
): Settings | undefined {
  if (zone !== undefined) return { ...settings, zone };
  if (settings?.zone === undefined) return settings;
  const { zone: _, ...rest } = settings;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

/**
 * インスタンスの状態。通常のプロパティに、数値と文字列で持つ（API-3）。
 *
 * Proxy に包まれても、別のオブジェクトへ写されても読める。型定義には出さない。
 */
interface State {
  /** エポックミリ秒。不正な日時は `NaN`。 */
  $ms: number;
  /** ロケールの名前。 */
  $L: string;
  /** 引き継ぐ設定。なければ、プロパティも持たない。 */
  $S?: Settings;
}

const stateOf = (instance: Intay<string>): State => instance as unknown as State;

const localeOf = (instance: Intay<string>): string => stateOf(instance).$L;

const settingsOf = (instance: Intay<string>): Settings | undefined => stateOf(instance).$S;

const localesOf = (instance: Intay<string>): Locales | undefined => settingsOf(instance)?.locales;

/** 状態から日時を作り直す。`$ms` が数値でないときと、表せない値のときは不正な日時。 */
function restore(instance: Intay<string>): Temporal.ZonedDateTime | null {
  const ms: unknown = stateOf(instance).$ms;
  if (typeof ms !== "number" || Number.isNaN(ms)) return null;
  return orInvalid(() => fromEpochMilliseconds(ms, zoneOf(instance)));
}

/**
 * インスタンスのタイムゾーンが決まっていれば、その名前。決まっていなければ `undefined`（BHV-12）。
 *
 * Proxy や写しが持つのは、指定したタイムゾーンだけ。
 */
let fixedZoneOf: (instance: Intay<string>) => string | undefined;

/** インスタンスのタイムゾーン。決まっていなければ、今のタイムゾーンに決める。 */
let zoneOf: (instance: Intay<string>) => string;

/**
 * インスタンスの日時を読む（API-3）。
 *
 * 本物のインスタンスは、持っている控えを返す。Proxy や写しには控えがないので、`$ms` から作り直す。
 */
let zonedOf: (instance: Intay<string>) => Temporal.ZonedDateTime | null;

/**
 * インスタンスの欄を読むための、時計の日時。初めて読むときに作って、控える（BHV-12）。
 *
 * `ZonedDateTime` の欄を読むより、`PlainDateTime` の欄を読むほうが速い。
 */
let plainOf: (instance: Intay<string>) => Temporal.PlainDateTime | null;

/**
 * 整数で計算した、インスタンスの時計の日時（BHV-13）。初めて読むときに作って、控える。
 *
 * 整数で計算できないとき、不正な日時、Proxy や写しは `null`。そのときは Temporal の手順に回す。
 */
let civilOf: (instance: Intay<string>) => Civil | null;

/** 欄を読む先。整数で計算できればそれを、できなければ Temporal の `PlainDateTime` を返す。 */
const clockOf = (instance: Intay<string>): Clock | null => civilOf(instance) ?? plainOf(instance);

/**
 * 日付を 1 つの整数に詰めたもの。下位から、日 5 ビット、月 4 ビット、1970 年からの年。
 *
 * 大小が日付の前後と一致する。右に 5 ビットずらすと年月、9 ビットずらすと年だけの比較になる。
 * 表せる年（-271821〜275760）は、32 ビットに収まる。
 */
const dateKey = (date: { year: number; month: number; day: number }): number =>
  ((((date.year - 1970) << 4) + date.month) << 5) + date.day;

/** 表せる範囲の最初の年（紀元前 271821 年）を、日付の整数の年の部分にしたもの。 */
const FIRST_YEAR = -271821 - 1970;

/** 日付の整数で比べられる単位と、ずらすビット数。 */
const KEY_SHIFTS: Partial<Record<NormalizedUnit, number>> = { day: 0, date: 0, month: 5, year: 9 };

/** インスタンスの日付の整数。初めて読むときに作って、控える。不正な日時は `undefined`。 */
let keyOf: (instance: Intay<string>) => number | undefined;

/** 比べる相手を、タイムゾーン `zone` で読んだときの日付の整数。 */
function keyOfInput(input: IntayInput, zone: string): number | undefined {
  if (input instanceof Intay && zoneOf(input) === zone) return keyOf(input);
  const ms = msOfInput(input);
  if (Number.isNaN(ms)) return undefined;
  return dateKey(civilAt(ms, zone) ?? fromEpochMilliseconds(ms, zone));
}

/** インスタンスのエポックミリ秒。日時のオブジェクトを作らない（BHV-12）。不正な日時は `NaN`。 */
let msOf: (instance: Intay<string>) => number;

/** ロケールだけを変えた写しを作る。日時のオブジェクトを作っていなければ、作らないまま写す。 */
let copyOf: <L extends string>(instance: Intay<L>, locale: string) => Intay<L>;

/** 比べる相手のエポックミリ秒。不正な日時は `NaN`。 */
function msOfInput(input: IntayInput): number {
  if (input instanceof Intay) return msOf(input);
  const value = toValue(input);
  return typeof value === "number" ? value : (value?.epochMilliseconds ?? Number.NaN);
}

/** 時以下の単位か。 */
const isClockUnit = (unit: NormalizedUnit): unit is keyof typeof MILLISECONDS =>
  unit in MILLISECONDS;

/** 比べる相手を、タイムゾーン `zone` の日時にする。インスタンスのほかは、生成と同じ規則で読む。 */
function zonedOfInput(input: IntayInput, zone: string): Temporal.ZonedDateTime | null {
  if (!(input instanceof Intay)) return toZoned(input, zone);
  const zdt = zonedOf(input);
  return zdt === null || zoneOf(input) === zone ? zdt : zdt.withTimeZone(zone);
}

/** 整数で計算した結果から、新しいインスタンスを作る。タイムゾーンは、元のインスタンスから引き継ぐ。 */
const derive = <L extends string>(self: Intay<L>, civil: Civil, ms: number): Intay<L> =>
  new Intay(ms, localeOf(self), civil.span.zone, settingsOf(self));

/** 日時を変えた新しいインスタンスを作る。不正な日時はそのまま。表せない日時になったら不正な日時にする。 */
function map<L extends string>(
  self: Intay<L>,
  fn: (zdt: Temporal.ZonedDateTime) => Temporal.ZonedDateTime | null,
): Intay<L> {
  const zdt = zonedOf(self);
  if (zdt === null) return self;
  return new Intay(
    orInvalid(() => fn(zdt)),
    localeOf(self),
    undefined,
    settingsOf(self),
  );
}

/**
 * タイムゾーンを変えた新しいインスタンスを作る（BHV-15）。`zone` が `undefined` ならローカルに戻す。
 *
 * ふつうは同じ時点のまま。`keepLocalTime` が真なら、時計の時刻のほうを保つ。
 */
function move<L extends string>(
  self: Intay<L>,
  zone: string | undefined,
  keepLocalTime?: boolean,
): Intay<L> {
  const settings = withZone(settingsOf(self), zone);
  const clock = keepLocalTime && zone !== undefined ? clockOf(self) : null;
  if (clock === null || zone === undefined) {
    return new Intay(msOf(self), localeOf(self), undefined, settings);
  }
  const value =
    epochFromFields(clock, zone) ??
    orInvalid(() => {
      const zdt = (plainOf(self) as Temporal.PlainDateTime).toZonedDateTime(zone);
      remember(zdt.epochMilliseconds, zone);
      return zdt;
    });
  return new Intay(value, localeOf(self), undefined, settings);
}

function getOf(self: Intay<string>, field: Field): number {
  const clock = clockOf(self);
  return clock === null ? Number.NaN : getField(clock, field);
}

function setOf<L extends string>(self: Intay<L>, field: Field, value: number): Intay<L> {
  // NaN と Infinity は不正な日時にする
  const number = Number(value);
  if (Number.isFinite(number)) {
    const civil = civilOf(self);
    if (civil !== null) {
      const ms = setCivil(civil, field, number);
      if (ms !== undefined) return derive(self, civil, ms);
    }
  }
  return map(self, (zdt) => (Number.isFinite(number) ? setField(zdt, field, number) : null));
}

/** 期間の部分を、年から順に足す（`sign` が -1 なら引く）。不正な期間なら不正な日時。 */
function addDuration<L extends string>(
  self: Intay<L>,
  duration: Duration<string>,
  sign: 1 | -1,
): Intay<L> {
  const addends = addendsOf(duration);
  return map(self, (zdt) => {
    if (addends === null) return null;
    let result = zdt;
    for (const [unit, amount] of addends) {
      if (!Number.isFinite(amount)) return null;
      result = add(result, sign * amount, unit);
    }
    return result;
  });
}

/**
 * 相手と比べる（BHV-7）。前なら負、同じなら 0、後なら正。比べられないときは `NaN`。
 *
 * 単位を付けたときは、両方をその単位で `startOf` してから比べるのと同じ結果にする。
 *
 * - 単位なし: エポックミリ秒どうしを比べる
 * - 日・月・年: 日付の整数どうしを比べる
 * - ほか（週・時・分・秒）: 両方を `startOf` して、エポックミリ秒どうしを比べる
 *
 * 相手は、自分（`self`）のタイムゾーンに直してから比べる（BHV-15）。
 */
function compare(
  self: Intay<string>,
  other: IntayInput,
  unit: OpUnitType | null | undefined,
): number {
  // 単位の名前は、不正な日時でも確かめる
  const normalized = unit == null ? "millisecond" : normalizeUnit(unit);
  if (normalized === "millisecond") return msOf(self) - msOfInput(other);
  const shift = KEY_SHIFTS[normalized];
  if (shift !== undefined) {
    // 日・月・年は、日付の整数どうしを比べる。その単位の最初の時点を作らずに済む
    const keyA = keyOf(self);
    const keyB = keyA === undefined ? undefined : keyOfInput(other, zoneOf(self));
    if (keyA === undefined || keyB === undefined) return Number.NaN;
    // 表せる範囲の最初の年は、単位の最初の時点が範囲の外に出ることがある。下の手順に任せる
    if (keyA >> 9 > FIRST_YEAR && keyB >> 9 > FIRST_YEAR) return (keyA >> shift) - (keyB >> shift);
  }
  const a = zonedOf(self);
  const b = a === null ? null : zonedOfInput(other, zoneOf(self));
  if (a === null || b === null) return Number.NaN;
  // 表せる範囲の端では、startOf が範囲の外に出ることがある
  const order = orInvalid(
    () => startOf(a, normalized).epochMilliseconds - startOf(b, normalized).epochMilliseconds,
  );
  return order ?? Number.NaN;
}

/** 日時のインスタンス。Day.js と同じインターフェースを持ち、不変。`L` は、足したロケールの名前。 */
export class Intay<L extends string = never> {
  /**
   * ローカルのタイムゾーンの日時。精度はミリ秒。`null` は不正な日時（BHV-2）。
   *
   * `$ms` の控え。本物のインスタンスだけが持つ。メソッドは `zonedOf()` を通して読む（API-3）。
   * `undefined` は、まだ作っていないことを表す。初めて要るときに作る（BHV-12）。
   */
  #zdt: Temporal.ZonedDateTime | null | undefined;

  /**
   * この日時を読むタイムゾーン。`undefined` は、まだ決まっていないことを表す（BHV-12）。
   *
   * 文字列からの生成では、生成のときに決まる。ほかは、初めて要るときに、そのときのタイムゾーンに決まる。
   * 1 度決まったら変わらない。`#zdt`・`#plain`・`#civil`・`#key` は、どれもこのタイムゾーンで作る。
   */
  #zone: string | undefined;

  /** `#zdt` の時計の日時。欄を初めて読むときに作る。 */
  #plain: Temporal.PlainDateTime | undefined;

  /** 整数で計算した時計の日時。初めて読むときに作る。計算できなければ `null`。 */
  #civil: Civil | null | undefined;

  /** 日付の整数。初めて読むときに作る。 */
  #key: number | undefined;

  /** エポックミリ秒。不正な日時は `NaN`。`$ms` と同じ値で、外から書き換えられない。 */
  readonly #ms: number;

  /**
   * @internal 直接 new しない。`createIntay()` が返す関数を使う。
   *
   * 数値（表せるエポックミリ秒か `NaN`）を渡すと、日時のオブジェクトは要るときまで作らない。
   * `zone` は、数値を読むタイムゾーン。省くと、初めて要るときに決める。`settings` にタイムゾーンが
   * あれば、それで読む。日時のオブジェクトを渡すなら、同じタイムゾーンのものにする。
   *
   * 日時のオブジェクトは `Temporal.ZonedDateTime` だけを渡す。型定義に Temporal を出すと、
   * 利用側の `lib` に `ESNext.Temporal` が要るので、公開する型は `object` にする（PLT-8）。
   */
  constructor(value: object | number | null, locale: string, zone?: string, settings?: object);
  constructor(
    value: Temporal.ZonedDateTime | number | null,
    locale: string,
    zone?: string,
    settings?: Settings,
  ) {
    if (typeof value === "number") {
      this.#ms = value;
      this.#zdt = Number.isNaN(value) ? null : undefined;
      this.#zone = settings?.zone ?? zone;
    } else {
      this.#ms = value === null ? Number.NaN : value.epochMilliseconds;
      this.#zdt = value;
    }
    const state = stateOf(this);
    state.$ms = this.#ms;
    state.$L = locale;
    if (settings !== undefined) state.$S = settings;
  }

  static {
    fixedZoneOf = (instance) =>
      #zdt in instance
        ? (instance.#zone ??= instance.#zdt?.timeZoneId)
        : settingsOf(instance)?.zone;
    zoneOf = (instance) => {
      const fixed = fixedZoneOf(instance);
      if (fixed !== undefined) return fixed;
      const zone = Temporal.Now.timeZoneId();
      if (#zdt in instance) instance.#zone = zone;
      return zone;
    };
    zonedOf = (instance) => {
      if (!(#zdt in instance)) return restore(instance);
      const zdt = instance.#zdt;
      if (zdt !== undefined) return zdt;
      return (instance.#zdt = fromEpochMilliseconds(instance.#ms, zoneOf(instance)));
    };
    msOf = (instance) =>
      #zdt in instance ? instance.#ms : (restore(instance)?.epochMilliseconds ?? Number.NaN);
    copyOf = (instance, locale) =>
      #zdt in instance && instance.#zdt === undefined
        ? new Intay(instance.#ms, locale, instance.#zone, settingsOf(instance))
        : new Intay(zonedOf(instance), locale, undefined, settingsOf(instance));
    plainOf = (instance) => {
      if (!(#zdt in instance)) return restore(instance)?.toPlainDateTime() ?? null;
      if (instance.#plain !== undefined) return instance.#plain;
      const zdt = zonedOf(instance);
      if (zdt === null) return null;
      return (instance.#plain = zdt.toPlainDateTime());
    };
    civilOf = (instance) => {
      if (!(#zdt in instance)) return null;
      if (instance.#civil !== undefined) return instance.#civil;
      const ms = instance.#ms;
      return (instance.#civil = Number.isNaN(ms) ? null : (civilAt(ms, zoneOf(instance)) ?? null));
    };
    keyOf = (instance) => {
      const clock = clockOf(instance);
      if (clock === null) return undefined;
      if (!(#zdt in instance)) return dateKey(clock);
      return (instance.#key ??= dateKey(clock));
    };
  }

  /** 正しい日時なら true。 */
  isValid(): boolean {
    return !Number.isNaN(msOf(this));
  }

  /** エポックミリ秒。不正な日時なら `NaN`。 */
  valueOf(): number {
    return msOf(this);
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
    const ms = msOf(this);
    if (Number.isNaN(ms)) throw new RangeError("intay: 不正な日時は ISO 8601 にできません");
    // Date の出す形は、Temporal の Instant をミリ秒まで出した形と同じ
    return new Date(ms).toISOString();
  }

  /** `toISOString()` と同じ。不正な日時なら `null`。 */
  toJSON(): string | null {
    return Number.isNaN(msOf(this)) ? null : this.toISOString();
  }

  /** 年。引数を渡すと、年を変えた新しいインスタンスを返す。 */
  year(): number;
  year(value: number): Intay<L>;
  year(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "year") : setOf(this, "year", value);
  }

  /** 月。0 始まり（1 月が 0）。 */
  month(): number;
  month(value: number): Intay<L>;
  month(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "month") : setOf(this, "month", value);
  }

  /** 日。 */
  date(): number;
  date(value: number): Intay<L>;
  date(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "date") : setOf(this, "date", value);
  }

  /** 曜日。日曜が 0。設定すると、同じ週（日曜から土曜）のその曜日になる。 */
  day(): number;
  day(value: number): Intay<L>;
  day(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "day") : setOf(this, "day", value);
  }

  /** 時。 */
  hour(): number;
  hour(value: number): Intay<L>;
  hour(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "hour") : setOf(this, "hour", value);
  }

  /** 分。 */
  minute(): number;
  minute(value: number): Intay<L>;
  minute(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "minute") : setOf(this, "minute", value);
  }

  /** 秒。 */
  second(): number;
  second(value: number): Intay<L>;
  second(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "second") : setOf(this, "second", value);
  }

  /** ミリ秒。 */
  millisecond(): number;
  millisecond(value: number): Intay<L>;
  millisecond(value?: number): number | Intay<L> {
    return value === undefined ? getOf(this, "millisecond") : setOf(this, "millisecond", value);
  }

  /** 単位を名前で指定して取得する。`get("month")` は `month()` と同じ。 */
  get(unit: UnitType): number {
    return getOf(this, fieldOf(unit));
  }

  /** 単位を名前で指定して設定する。`set("month", 0)` は `month(0)` と同じ。 */
  set(unit: UnitType, value: number): Intay<L> {
    return setOf(this, fieldOf(unit), value);
  }

  /** その月の日数。不正な日時なら `NaN`。 */
  daysInMonth(): number {
    return zonedOf(this)?.daysInMonth ?? Number.NaN;
  }

  /**
   * 量を足した新しいインスタンスを返す。単位を省くとミリ秒。
   *
   * 期間を渡すと、その部分を年・月・日・時・分・秒・ミリ秒の順に足す。
   */
  add(value: number | Duration<string>, unit?: OpUnitType): Intay<L> {
    if (value instanceof Duration) return addDuration(this, value, 1);
    const normalized = unit === undefined ? "millisecond" : normalizeUnit(unit);
    const amount = Number(value);
    if (isClockUnit(normalized)) {
      // 時以下は、エポックミリ秒に足すだけ
      const ms = msOf(this);
      if (Number.isNaN(ms)) return this;
      // タイムゾーンが決まっていれば、引き継ぐ
      return new Intay(
        validMs(Math.trunc(ms + amount * MILLISECONDS[normalized])),
        localeOf(this),
        fixedZoneOf(this),
        settingsOf(this),
      );
    }
    const civil = Number.isFinite(amount) ? civilOf(this) : null;
    if (civil !== null) {
      // 日以上も、整数の計算で済めば、日時のオブジェクトを作らない（BHV-13）。丸め方は add() と同じ
      const ms =
        normalized === "year" || normalized === "month"
          ? addMonths(civil, Math.trunc(amount) * (normalized === "year" ? 12 : 1))
          : addDays(civil, Math.round(normalized === "week" ? amount * 7 : amount));
      if (ms !== undefined) return derive(this, civil, ms);
    }
    return map(this, (zdt) => (Number.isFinite(amount) ? add(zdt, amount, normalized) : null));
  }

  /** 量を引いた新しいインスタンスを返す。単位を省くとミリ秒。期間も渡せる。 */
  subtract(value: number | Duration<string>, unit?: OpUnitType): Intay<L> {
    if (value instanceof Duration) return addDuration(this, value, -1);
    return this.add(-Number(value), unit);
  }

  /** 単位の最初の時点を返す。`startOf("day")` はその日の 0 時。 */
  startOf(unit: OpUnitType): Intay<L>;
  startOf(unit: OpUnitType, start?: unknown): Intay<L> {
    // 偽の値を endOf の意味で渡すコードに、黙って違う結果を返さない（BHV-4）
    if (start !== undefined && !start) {
      throw new TypeError("intay: startOf の 2 番目の引数は使えません。endOf を使います");
    }
    const normalized = normalizeUnit(unit);
    if (normalized !== "millisecond") {
      const civil = civilOf(this);
      if (civil !== null) {
        const ms = startOfUnit(civil, normalized);
        if (ms !== undefined) return derive(this, civil, ms);
      }
    }
    return map(this, (zdt) => startOf(zdt, normalized));
  }

  /** 単位の最後の時点を返す。`endOf("day")` はその日の 23:59:59.999。 */
  endOf(unit: OpUnitType): Intay<L> {
    const normalized = normalizeUnit(unit);
    if (normalized !== "millisecond") {
      const civil = civilOf(this);
      if (civil !== null) {
        const ms = endOfUnit(civil, normalized);
        if (ms !== undefined) return derive(this, civil, ms);
      }
    }
    return map(this, (zdt) => endOf(zdt, normalized));
  }

  /** 相手より前なら true。単位を付けると、その単位で比べる。相手を省くと現在時刻と比べる。 */
  isBefore(other?: IntayInput, unit?: OpUnitType | null): boolean {
    return compare(this, other, unit) < 0;
  }

  /** 相手より後なら true。 */
  isAfter(other?: IntayInput, unit?: OpUnitType | null): boolean {
    return compare(this, other, unit) > 0;
  }

  /** 相手と同じなら true。 */
  isSame(other?: IntayInput, unit?: OpUnitType | null): boolean {
    return compare(this, other, unit) === 0;
  }

  /** 相手と同じか、相手より前なら true。 */
  isSameOrBefore(other?: IntayInput, unit?: OpUnitType | null): boolean {
    return compare(this, other, unit) <= 0;
  }

  /** 相手と同じか、相手より後なら true。 */
  isSameOrAfter(other?: IntayInput, unit?: OpUnitType | null): boolean {
    return compare(this, other, unit) >= 0;
  }

  /**
   * `a` と `b` の間にあれば true。`a` と `b` はどちらが先でもよい。
   *
   * `inclusivity` の 1 文字目は `a`、2 文字目は `b` と同じときの扱い。`[` `]` なら含み、
   * `(` `)` なら含まない。省くと `"()"`。
   */
  isBetween(
    a: IntayInput,
    b: IntayInput,
    unit?: OpUnitType | null,
    inclusivity?: Inclusivity | null,
  ): boolean {
    if (inclusivity != null && !INCLUSIVITIES.includes(inclusivity)) {
      throw new TypeError(`intay: 両端の指定 ${String(inclusivity)} は使えません`);
    }
    const [open, close] = inclusivity ?? "()";
    const toA = compare(this, a, unit);
    const toB = compare(this, b, unit);
    // NaN（不正な日時）は、どの条件も満たさない
    return (toA !== 0 || open === "[") && (toB !== 0 || close === "]") && toA * toB <= 0;
  }

  /**
   * 相手との差（`this - other`）を、単位で数える。単位を省くとミリ秒。相手を省くと現在時刻。
   *
   * 0 の方向へ切り捨てた整数を返す。`float` が真なら、端数も返す。
   * 不正な日時が絡むと `NaN`。
   */
  diff(other?: IntayInput, unit?: QUnitType | null, float?: boolean): number {
    // 四半期を受けるのは diff だけ。月の差の 3 分の 1 で数える（BHV-8）
    const isQuarter = unit === "quarter" || unit === "quarters" || unit === "Q";
    // 単位の名前は、不正な日時でも確かめる
    const normalized = unit == null ? "millisecond" : isQuarter ? "month" : normalizeUnit(unit);
    let value: number;
    if (isClockUnit(normalized)) {
      // 時以下は、エポックミリ秒の差を割るだけ。不正な日時が絡むと NaN になる
      value = (msOf(this) - msOfInput(other)) / MILLISECONDS[normalized];
    } else if (normalized === "week" || normalized === "day" || normalized === "date") {
      // 時計の時刻の差で数える。整数で計算できれば、日時のオブジェクトを作らない（BHV-13）
      const that = instanceOf(other);
      value =
        this.isValid() && that.isValid()
          ? (wallOf(this) - wallOf(inZone(that, zoneOf(this)))) /
            (normalized === "week" ? 604_800_000 : 86_400_000)
          : Number.NaN;
    } else {
      const self = zonedOf(this);
      const that = self === null ? null : zonedOfInput(other, zoneOf(this));
      if (self === null || that === null) return Number.NaN;
      // 表せる範囲の端では、月を足した日時が範囲の外に出ることがある
      value = orInvalid(() => diff(self, that, normalized)) ?? Number.NaN;
      if (isQuarter) value /= 3;
    }
    const result = float ? value : Math.trunc(value);
    // -0 は返さない
    return result === 0 ? 0 : result;
  }

  /**
   * 書式テンプレートに従って文字列にする。省くと `YYYY-MM-DDTHH:mm:ssZ`（UTC の日時なら末尾が `Z`）。
   * 不正な日時なら `Invalid Date`。
   */
  format(template?: string): string {
    // 空文字列も、省いたときと同じ書式にする
    const pattern = template || (this.isUTC() ? UTC_TEMPLATE : DEFAULT_TEMPLATE);
    const civil = civilOf(this);
    if (civil !== null) {
      const minutes = civilOffsetMinutesOf(civil);
      return format(civil, minutes, pattern, localeOf(this), localesOf(this));
    }
    const zdt = zonedOf(this);
    const plain = plainOf(this);
    if (zdt === null || plain === null) return INVALID_DATE;
    return format(plain, offsetMinutesOf(zdt), pattern, localeOf(this), localesOf(this));
  }

  /**
   * 相手から見たこの日時を言い表す（`3日前`・`2時間後`）。相手を省くと現在時刻。
   *
   * `withoutSuffix` が真なら、「前」「後」を付けない（`3日`）。
   * 不正な日時が絡むと `Invalid Date`。
   */
  from(other?: IntayInput, withoutSuffix?: boolean): string {
    return relative(instanceOf(other), this, withoutSuffix, this);
  }

  /** この日時から見た相手を言い表す。`from` の逆向き。 */
  to(other?: IntayInput, withoutSuffix?: boolean): string {
    return relative(this, instanceOf(other), withoutSuffix, this);
  }

  /** 現在時刻から見たこの日時を言い表す。`from()` と同じ。 */
  fromNow(withoutSuffix?: boolean): string {
    return this.from(undefined, withoutSuffix);
  }

  /** この日時から見た現在時刻を言い表す。`to()` と同じ。 */
  toNow(withoutSuffix?: boolean): string {
    return this.to(undefined, withoutSuffix);
  }

  /**
   * 同じ時点の、UTC の日時にする（BHV-15）。`keepLocalTime` が真なら、時計の時刻を保って UTC と読み替える。
   */
  utc(keepLocalTime?: boolean): Intay<L> {
    return move(this, UTC, keepLocalTime);
  }

  /** 同じ時点の、ローカルのタイムゾーンの日時にする。 */
  local(): Intay<L> {
    return move(this, undefined);
  }

  /** UTC の日時（`utc()` などで UTC にしたもの）なら true。ローカルのタイムゾーンが UTC なだけなら false。 */
  isUTC(): boolean {
    return settingsOf(this)?.zone === UTC;
  }

  /** UTC とのオフセット（分）。UTC より進んでいれば正。不正な日時なら `NaN`。 */
  utcOffset(): number;
  /**
   * 同じ時点の、オフセットを固定した日時にする。`keepLocalTime` が真なら、時計の時刻を保つ。
   *
   * 数値は分。-16〜16 は時間として読む。文字列は `"+09:00"` の形。使えないオフセットは `RangeError`。
   */
  utcOffset(offset: number | string, keepLocalTime?: boolean): Intay<L>;
  utcOffset(offset?: number | string, keepLocalTime?: boolean): number | Intay<L> {
    if (offset !== undefined) return move(this, offsetZone(offset), keepLocalTime);
    const civil = civilOf(this);
    if (civil !== null) return civilOffsetMinutesOf(civil);
    const zdt = zonedOf(this);
    return zdt === null ? Number.NaN : offsetMinutesOf(zdt);
  }

  /**
   * 同じ時点の、指定したタイムゾーンの日時にする。`keepLocalTime` が真なら、時計の時刻を保つ。
   *
   * 省くと、作った関数の `tz.setDefault()` で決めたもの。なければローカルのタイムゾーンの名前。
   * 使えない名前は `RangeError`。
   */
  tz(timezone?: string, keepLocalTime?: boolean): Intay<L> {
    const zone = timezone ?? settingsOf(this)?.defaultZone ?? Temporal.Now.timeZoneId();
    return move(this, zoneId(zone), keepLocalTime);
  }

  /** タイムゾーンの英語の名前（`EST`、`"long"` なら `Eastern Standard Time`）。不正な日時なら `undefined`。 */
  offsetName(type: "short" | "long" = "short"): string | undefined {
    return this.isValid() ? offsetName(msOf(this), zoneOf(this), type) : undefined;
  }

  /** `Date#toUTCString()` と同じ形（`Fri, 04 Dec 2026 06:07:09 GMT`）。不正な日時なら `Invalid Date`。 */
  toString(): string {
    return this.toDate().toUTCString();
  }

  /** 同じ日時・同じロケールの別インスタンス。 */
  clone(): Intay<L> {
    return copyOf(this, localeOf(this));
  }

  /** このインスタンスのロケールを返す。 */
  locale(): LocaleName | L;
  /** ロケールだけを変えた新しいインスタンスを返す。対応していない名前は `TypeError`。 */
  locale(name: LocaleName | L): Intay<L>;
  locale(name?: LocaleName | L): LocaleName | L | Intay<L> {
    if (name === undefined) return localeOf(this) as LocaleName | L;
    assertLocale(name, localesOf(this));
    return copyOf(this, name);
  }
}
