import { addendsOf, Duration } from "./duration.js";
import { DEFAULT_TEMPLATE, format, INVALID_DATE } from "./format.js";
import { fromEpochMilliseconds, orInvalid, toZoned } from "./input.js";
import { assertLocale } from "./locale/index.js";
import { relativeTime } from "./relative.js";
import type { LocaleName, OpUnitType, UnitType } from "./types.js";
import { MILLISECONDS, normalizeUnit, type NormalizedUnit } from "./units.js";

/** `get`・`set` で扱う欄。週はない。 */
type Field = Exclude<NormalizedUnit, "week">;

function fieldOf(unit: UnitType): Field {
  const field = normalizeUnit(unit);
  if (field === "week") throw new TypeError("intay: 単位 week は get・set では使えません");
  return field;
}

function getField(zdt: Temporal.ZonedDateTime, field: Field): number {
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
 * `a - b` を単位で数える。端数も返す（BHV-8）。
 *
 * - 年と月: 暦で数える。年は月の 12 分の 1
 * - 週と日: 時計の時刻の差で数える。夏時間の日も 1 日は 1 日
 * - 時以下: 経過時間で数える
 */
function diff(a: Temporal.ZonedDateTime, b: Temporal.ZonedDateTime, unit: NormalizedUnit): number {
  switch (unit) {
    case "year":
      return monthsBetween(a, b) / 12;
    case "month":
      return monthsBetween(a, b);
    case "week":
      return (wallMilliseconds(a) - wallMilliseconds(b)) / 604_800_000;
    case "day":
    case "date":
      return (wallMilliseconds(a) - wallMilliseconds(b)) / 86_400_000;
    default:
      return (a.epochMilliseconds - b.epochMilliseconds) / MILLISECONDS[unit];
  }
}

/** `from` から見た `to` を言い表す（BHV-9）。どちらかが不正なら `Invalid Date`。 */
function relative(
  from: Temporal.ZonedDateTime | null,
  to: Temporal.ZonedDateTime | null,
  locale: LocaleName,
  withoutSuffix: boolean | undefined,
): string {
  if (from === null || to === null) return INVALID_DATE;
  // 表せる範囲の端では、月の差を数えられないことがある
  const diffIn = (unit: NormalizedUnit) => orInvalid(() => diff(to, from, unit)) ?? Number.NaN;
  return relativeTime(diffIn, locale, Boolean(withoutSuffix)) ?? INVALID_DATE;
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
 *
 * 書式を付けたときは、文字列だけを読む。ほかの入力は不正な日時になる（インスタンスは除く）。
 */
export type IntayInput = string | number | Date | Intay | null | undefined;

/**
 * インスタンスの状態。通常のプロパティに、数値と文字列で持つ（API-3）。
 *
 * Proxy に包まれても、別のオブジェクトへ写されても読める。型定義には出さない。
 */
interface State {
  /** エポックミリ秒。不正な日時は `NaN`。 */
  $ms: number;
  /** ロケールの名前。 */
  $L: LocaleName;
}

const stateOf = (instance: Intay): State => instance as unknown as State;

const localeOf = (instance: Intay): LocaleName => stateOf(instance).$L;

/** `$ms` から日時を作り直す。数値でない値と、表せない値は不正な日時。 */
function restore(ms: unknown): Temporal.ZonedDateTime | null {
  if (typeof ms !== "number" || Number.isNaN(ms)) return null;
  return orInvalid(() => fromEpochMilliseconds(ms, Temporal.Now.timeZoneId()));
}

/**
 * インスタンスの日時を読む（API-3）。
 *
 * 本物のインスタンスは、持っている控えを返す。Proxy や写しには控えがないので、`$ms` から作り直す。
 */
let zonedOf: (instance: Intay) => Temporal.ZonedDateTime | null;

/** 比べる相手の日時。インスタンスならその日時、ほかは生成と同じ規則で読む。 */
function zonedOfInput(input: IntayInput): Temporal.ZonedDateTime | null {
  return input instanceof Intay ? zonedOf(input) : toZoned(input);
}

/** 日時を変えた新しいインスタンスを作る。不正な日時はそのまま。表せない日時になったら不正な日時にする。 */
function map(
  self: Intay,
  fn: (zdt: Temporal.ZonedDateTime) => Temporal.ZonedDateTime | null,
): Intay {
  const zdt = zonedOf(self);
  if (zdt === null) return self;
  return new Intay(
    orInvalid(() => fn(zdt)),
    localeOf(self),
  );
}

function getOf(self: Intay, field: Field): number {
  const zdt = zonedOf(self);
  return zdt === null ? Number.NaN : getField(zdt, field);
}

function setOf(self: Intay, field: Field, value: number): Intay {
  // NaN と Infinity は不正な日時にする
  const number = Number(value);
  return map(self, (zdt) => (Number.isFinite(number) ? setField(zdt, field, number) : null));
}

/** 期間の部分を、年から順に足す（`sign` が -1 なら引く）。不正な期間なら不正な日時。 */
function addDuration(self: Intay, duration: Duration, sign: 1 | -1): Intay {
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
 * 単位を付けたときは、両方をその単位で `startOf` してから比べる。
 */
function compare(self: Intay, other: IntayInput, unit: OpUnitType | null | undefined): number {
  // 単位の名前は、不正な日時でも確かめる
  const normalized = unit == null ? "millisecond" : normalizeUnit(unit);
  const a = zonedOf(self);
  const b = zonedOfInput(other);
  if (a === null || b === null) return Number.NaN;
  // 表せる範囲の端では、startOf が範囲の外に出ることがある
  const order = orInvalid(() =>
    Temporal.Instant.compare(
      startOf(a, normalized).toInstant(),
      startOf(b, normalized).toInstant(),
    ),
  );
  return order ?? Number.NaN;
}

/** 日時のインスタンス。Day.js と同じインターフェースを持ち、不変。 */
export class Intay {
  /**
   * ローカルのタイムゾーンの日時。精度はミリ秒。`null` は不正な日時（BHV-2）。
   *
   * `$ms` の控え。本物のインスタンスだけが持つ。メソッドは `zonedOf()` を通して読む（API-3）。
   */
  readonly #zdt: Temporal.ZonedDateTime | null;

  /** @internal 直接 new しない。`createIntay()` が返す関数を使う。 */
  constructor(zdt: Temporal.ZonedDateTime | null, locale: LocaleName) {
    this.#zdt = zdt;
    const state = stateOf(this);
    state.$ms = zdt === null ? Number.NaN : zdt.epochMilliseconds;
    state.$L = locale;
  }

  static {
    zonedOf = (instance) => (#zdt in instance ? instance.#zdt : restore(stateOf(instance).$ms));
  }

  /** 正しい日時なら true。 */
  isValid(): boolean {
    return zonedOf(this) !== null;
  }

  /** エポックミリ秒。不正な日時なら `NaN`。 */
  valueOf(): number {
    return zonedOf(this)?.epochMilliseconds ?? Number.NaN;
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
    const zdt = zonedOf(this);
    if (zdt === null) throw new RangeError("intay: 不正な日時は ISO 8601 にできません");
    return zdt.toInstant().toString({ smallestUnit: "millisecond" });
  }

  /** `toISOString()` と同じ。不正な日時なら `null`。 */
  toJSON(): string | null {
    return zonedOf(this) === null ? null : this.toISOString();
  }

  /** 年。引数を渡すと、年を変えた新しいインスタンスを返す。 */
  year(): number;
  year(value: number): Intay;
  year(value?: number): number | Intay {
    return value === undefined ? getOf(this, "year") : setOf(this, "year", value);
  }

  /** 月。0 始まり（1 月が 0）。 */
  month(): number;
  month(value: number): Intay;
  month(value?: number): number | Intay {
    return value === undefined ? getOf(this, "month") : setOf(this, "month", value);
  }

  /** 日。 */
  date(): number;
  date(value: number): Intay;
  date(value?: number): number | Intay {
    return value === undefined ? getOf(this, "date") : setOf(this, "date", value);
  }

  /** 曜日。日曜が 0。設定すると、同じ週（日曜から土曜）のその曜日になる。 */
  day(): number;
  day(value: number): Intay;
  day(value?: number): number | Intay {
    return value === undefined ? getOf(this, "day") : setOf(this, "day", value);
  }

  /** 時。 */
  hour(): number;
  hour(value: number): Intay;
  hour(value?: number): number | Intay {
    return value === undefined ? getOf(this, "hour") : setOf(this, "hour", value);
  }

  /** 分。 */
  minute(): number;
  minute(value: number): Intay;
  minute(value?: number): number | Intay {
    return value === undefined ? getOf(this, "minute") : setOf(this, "minute", value);
  }

  /** 秒。 */
  second(): number;
  second(value: number): Intay;
  second(value?: number): number | Intay {
    return value === undefined ? getOf(this, "second") : setOf(this, "second", value);
  }

  /** ミリ秒。 */
  millisecond(): number;
  millisecond(value: number): Intay;
  millisecond(value?: number): number | Intay {
    return value === undefined ? getOf(this, "millisecond") : setOf(this, "millisecond", value);
  }

  /** 単位を名前で指定して取得する。`get("month")` は `month()` と同じ。 */
  get(unit: UnitType): number {
    return getOf(this, fieldOf(unit));
  }

  /** 単位を名前で指定して設定する。`set("month", 0)` は `month(0)` と同じ。 */
  set(unit: UnitType, value: number): Intay {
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
  add(value: number | Duration, unit?: OpUnitType): Intay {
    if (value instanceof Duration) return addDuration(this, value, 1);
    const normalized = unit === undefined ? "millisecond" : normalizeUnit(unit);
    const amount = Number(value);
    return map(this, (zdt) => (Number.isFinite(amount) ? add(zdt, amount, normalized) : null));
  }

  /** 量を引いた新しいインスタンスを返す。単位を省くとミリ秒。期間も渡せる。 */
  subtract(value: number | Duration, unit?: OpUnitType): Intay {
    if (value instanceof Duration) return addDuration(this, value, -1);
    return this.add(-Number(value), unit);
  }

  /** 単位の最初の時点を返す。`startOf("day")` はその日の 0 時。 */
  startOf(unit: OpUnitType): Intay {
    const normalized = normalizeUnit(unit);
    return map(this, (zdt) => startOf(zdt, normalized));
  }

  /** 単位の最後の時点を返す。`endOf("day")` はその日の 23:59:59.999。 */
  endOf(unit: OpUnitType): Intay {
    const normalized = normalizeUnit(unit);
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
  diff(other?: IntayInput, unit?: OpUnitType | null, float?: boolean): number {
    // 単位の名前は、不正な日時でも確かめる
    const normalized = unit == null ? "millisecond" : normalizeUnit(unit);
    const self = zonedOf(this);
    const that = zonedOfInput(other);
    if (self === null || that === null) return Number.NaN;
    // 表せる範囲の端では、月を足した日時が範囲の外に出ることがある
    const value = orInvalid(() => diff(self, that, normalized)) ?? Number.NaN;
    const result = float ? value : Math.trunc(value);
    // -0 は返さない
    return result === 0 ? 0 : result;
  }

  /**
   * 書式テンプレートに従って文字列にする。省くと `YYYY-MM-DDTHH:mm:ssZ`。
   * 不正な日時なら `Invalid Date`。
   */
  format(template?: string): string {
    const zdt = zonedOf(this);
    if (zdt === null) return INVALID_DATE;
    // 空文字列も、省いたときと同じ書式にする
    return format(zdt, template || DEFAULT_TEMPLATE, localeOf(this));
  }

  /**
   * 相手から見たこの日時を言い表す（`3日前`・`2時間後`）。相手を省くと現在時刻。
   *
   * `withoutSuffix` が真なら、「前」「後」を付けない（`3日`）。
   * 不正な日時が絡むと `Invalid Date`。
   */
  from(other?: IntayInput, withoutSuffix?: boolean): string {
    return relative(zonedOfInput(other), zonedOf(this), localeOf(this), withoutSuffix);
  }

  /** この日時から見た相手を言い表す。`from` の逆向き。 */
  to(other?: IntayInput, withoutSuffix?: boolean): string {
    return relative(zonedOf(this), zonedOfInput(other), localeOf(this), withoutSuffix);
  }

  /** 現在時刻から見たこの日時を言い表す。`from()` と同じ。 */
  fromNow(withoutSuffix?: boolean): string {
    return this.from(undefined, withoutSuffix);
  }

  /** この日時から見た現在時刻を言い表す。`to()` と同じ。 */
  toNow(withoutSuffix?: boolean): string {
    return this.to(undefined, withoutSuffix);
  }

  /** `Date#toUTCString()` と同じ形（`Fri, 04 Dec 2026 06:07:09 GMT`）。不正な日時なら `Invalid Date`。 */
  toString(): string {
    return this.toDate().toUTCString();
  }

  /** 同じ日時・同じロケールの別インスタンス。 */
  clone(): Intay {
    return new Intay(zonedOf(this), localeOf(this));
  }

  /** このインスタンスのロケールを返す。 */
  locale(): LocaleName;
  /** ロケールだけを変えた新しいインスタンスを返す。対応していない名前は `TypeError`。 */
  locale(name: LocaleName): Intay;
  locale(name?: LocaleName): LocaleName | Intay {
    if (name === undefined) return localeOf(this);
    assertLocale(name);
    return new Intay(zonedOf(this), name);
  }
}
