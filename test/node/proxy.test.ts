import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import intay, { createIntay, Duration, Intay } from "../../src/index.js";
import "../../src/locale/ja.js";

// API-3: 状態管理のライブラリやフレームワークは、オブジェクトを Proxy で包んだり、別のオブジェクトへ写したりする。
// どの包み方でも、包む前と同じ結果になることを確かめる。

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;

/** 素通しの Proxy。メソッドの `this` が Proxy になる。 */
const passThrough = <T extends object>(value: T): T => new Proxy(value, {});

/** 深く包む Proxy。読み出した値がオブジェクトなら、それも包む。 */
const deep = <T extends object>(value: T): T =>
  new Proxy(value, {
    get(target, key, receiver) {
      const read: unknown = Reflect.get(target, key, receiver);
      return isObject(read) ? deep(read) : read;
    },
  });

/** 写し。同じプロトタイプの新しいオブジェクトへ、自前のプロパティを書き込めない形で写す。中のオブジェクトも写す。 */
const snapshot = <T extends object>(value: T): T => {
  const copy = Object.create(Object.getPrototypeOf(value) as object) as T;
  for (const key of Reflect.ownKeys(value)) {
    const read: unknown = Reflect.get(value, key);
    Object.defineProperty(copy, key, {
      value: isObject(read) ? snapshot(read) : read,
      enumerable: true,
      configurable: true,
    });
  }
  return copy;
};

/** 写して包む。書き込めるプロパティだけを、新しいオブジェクトへ代入で写してから、深く包む。 */
const copied = <T extends object>(value: T): T => {
  const copy = Object.create(Object.getPrototypeOf(value) as object) as Record<
    PropertyKey,
    unknown
  >;
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor !== undefined && "value" in descriptor && descriptor.writable) {
      const read: unknown = descriptor.value;
      copy[key] = isObject(read) ? copied(read) : read;
    }
  }
  return deep(copy as T);
};

/** 包む前に、中のオブジェクトを Proxy に差し替える。元のオブジェクトを書き換える包み方。 */
const replaced = <T extends object>(value: T): T => {
  for (const key of Reflect.ownKeys(value)) {
    const read: unknown = Reflect.get(value, key);
    if (isObject(read)) Reflect.set(value, key, deep(read));
  }
  return passThrough(value);
};

const WRAPPERS = [
  ["素通しの Proxy", passThrough],
  ["深く包む Proxy", deep],
  ["写し", snapshot],
  ["凍結した写し", <T extends object>(value: T): T => Object.freeze(snapshot(value))],
  ["写して包む", copied],
  ["二重に包む", <T extends object>(value: T): T => passThrough(deep(value))],
  ["中のオブジェクトを差し替えて包む", replaced],
] as const;

/** 結果を、比べられる値にする。 */
const plainOf = (value: unknown): unknown => {
  if (value instanceof Intay) {
    return `Intay ${value.isValid() ? value.format("YYYY-MM-DDTHH:mm:ss.SSSZ") : "invalid"} ${value.locale()}`;
  }
  if (value instanceof Duration) {
    return `Duration ${value.format("Y-M-D H:m:s.SSS")} ${value.valueOf()} ${value.locale()}`;
  }
  if (value instanceof Date) return `Date ${value.getTime()}`;
  return value;
};

const outcome = (fn: () => unknown): unknown => {
  try {
    return plainOf(fn());
  } catch (error) {
    return `throws ${(error as Error).name}`;
  }
};

const NOW = Date.parse("2026-12-07T03:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("日時のインスタンスを Proxy に包む・写す", () => {
  const ja = createIntay({ locale: "ja" });
  const OTHER = "2026-11-20 08:00:00";

  /** 全メソッドの呼び出し。`other` は、相手に渡すインスタンス（包んだものも渡す）。 */
  const CALLS: Readonly<Record<string, readonly ((d: Intay, other: Intay) => unknown)[]>> = {
    isValid: [(d) => d.isValid()],
    valueOf: [(d: Intay) => d.valueOf(), (d: Intay) => +d],
    unix: [(d) => d.unix()],
    toDate: [(d) => d.toDate()],
    toISOString: [(d) => d.toISOString()],
    toJSON: [(d) => d.toJSON(), (d) => JSON.stringify({ at: d })],
    toString: [(d: Intay) => d.toString(), (d: Intay) => `${String(d)}`],
    year: [(d) => d.year(), (d) => d.year(2030)],
    month: [(d) => d.month(), (d) => d.month(1)],
    date: [(d) => d.date(), (d) => d.date(31)],
    day: [(d) => d.day(), (d) => d.day(0)],
    hour: [(d) => d.hour(), (d) => d.hour(23)],
    minute: [(d) => d.minute(), (d) => d.minute(59)],
    second: [(d) => d.second(), (d) => d.second(59)],
    millisecond: [(d) => d.millisecond(), (d) => d.millisecond(999)],
    get: [(d) => d.get("month"), (d) => d.get("day")],
    set: [(d) => d.set("month", 0), (d) => d.set("hour", Number.NaN)],
    daysInMonth: [(d) => d.daysInMonth()],
    add: [
      (d) => d.add(1, "month"),
      (d) => d.add(36, "hour"),
      (d) => d.add(ja.duration({ months: 1, days: 2, hours: 3 })),
      (d) => d.add(Number.NaN, "day"),
    ],
    subtract: [(d) => d.subtract(1, "year"), (d) => d.subtract(ja.duration(90, "minutes"))],
    startOf: [(d) => d.startOf("month"), (d) => d.startOf("week"), (d) => d.startOf("hour")],
    endOf: [(d) => d.endOf("year"), (d) => d.endOf("day")],
    isBefore: [(d, other) => d.isBefore(other), (d, other) => other.isBefore(d, "month")],
    isAfter: [(d, other) => d.isAfter(other), (d, other) => other.isAfter(d, "day")],
    isSame: [
      (d, other) => d.isSame(other, "year"),
      (d) => d.isSame(d),
      (d, other) => other.isSame(d),
    ],
    isSameOrBefore: [(d, other) => d.isSameOrBefore(other), (d) => d.isSameOrBefore(d)],
    isSameOrAfter: [(d, other) => d.isSameOrAfter(other), (d) => d.isSameOrAfter(d)],
    isBetween: [
      (d, other) => d.isBetween(other, "2027-01-01"),
      (d, other) => other.isBetween(d, d.add(1, "year"), "day", "[]"),
    ],
    diff: [
      (d, other) => d.diff(other),
      (d, other) => d.diff(other, "month", true),
      (d, other) => other.diff(d, "day"),
      (d) => d.diff(),
    ],
    format: [(d) => d.format(), (d) => d.format("YYYY年M月D日(dd) A h:mm:ss.SSS Z")],
    from: [(d, other) => d.from(other), (d, other) => other.from(d, true), (d) => d.from()],
    to: [(d, other) => d.to(other), (d, other) => other.to(d, true)],
    fromNow: [(d) => d.fromNow(), (d) => d.fromNow(true)],
    toNow: [(d) => d.toNow()],
    clone: [(d) => d.clone()],
    locale: [(d) => d.locale(), (d) => d.locale("en"), (d) => d.locale("en").format("MMMM dddd")],
    utc: [(d) => d.utc(), (d) => d.utc(true), (d) => d.utc().format()],
    local: [(d) => d.local(), (d) => d.utc().local()],
    isUTC: [(d) => d.isUTC(), (d) => d.utc().isUTC()],
    utcOffset: [(d) => d.utcOffset(), (d) => d.utcOffset(5.5), (d) => d.utcOffset("-08:00", true)],
    tz: [
      (d) => d.tz(),
      (d) => d.tz("America/New_York"),
      (d) => d.tz("America/New_York", true),
      (d) => d.tz("Nope/Nope"),
    ],
    offsetName: [(d) => d.offsetName(), (d) => d.tz("America/New_York").offsetName("long")],
  };

  // 夏時間の境（ニューヨークの重複する時刻の 1 回目と 2 回目、存在しない時刻の前後）と、表せる範囲の端を含む
  const BASES: readonly (string | number | null)[] = [
    "2026-12-04 15:07:09.123",
    "2024-02-29 23:59:59.999",
    "2026-01-31 00:00:00",
    Date.parse("2026-11-01T05:30:00Z"),
    Date.parse("2026-11-01T06:30:00Z"),
    Date.parse("2026-03-08T06:59:59.999Z"),
    Date.parse("2026-03-08T07:00:00Z"),
    0,
    -1,
    8.64e15,
    -8.64e15,
    null,
    "abc",
  ];

  test("表は、全メソッドを含む", () => {
    const methods = Object.getOwnPropertyNames(Intay.prototype).filter(
      (name) => name !== "constructor",
    );
    expect(Object.keys(CALLS).toSorted()).toEqual(methods.toSorted());
  });

  for (const [label, wrap] of WRAPPERS) {
    test(`${label}: どのメソッドも、包む前と同じ結果`, () => {
      let count = 0;
      // タイムゾーンを指定したものも、包んでも指定が残る
      const zoned = BASES.flatMap((base) => [
        [base, ja(base), ja(OTHER)] as const,
        [base, ja(base).tz("America/New_York"), ja(OTHER)] as const,
        [base, ja(base), ja(OTHER).utc()] as const,
      ]);
      for (const [base, plain, other] of zoned) {
        for (const [name, calls] of Object.entries(CALLS)) {
          for (const [index, call] of calls.entries()) {
            const expected = outcome(() => call(plain, other));
            const where = `${String(base)} ${name}[${index}]`;
            // 自分だけを包む・相手だけを包む・両方を包む
            expect(
              outcome(() => call(wrap(plain), other)),
              where,
            ).toStrictEqual(expected);
            expect(
              outcome(() => call(plain, wrap(other))),
              where,
            ).toStrictEqual(expected);
            expect(
              outcome(() => call(wrap(plain), wrap(other))),
              where,
            ).toStrictEqual(expected);
            count += 3;
          }
        }
      }
      expect(count).toBeGreaterThan(2000);
    });

    test(`${label}: 包んだものは Intay のインスタンスで、生成の入力にもできる`, () => {
      const plain = ja("2026-12-04 15:07:09.123");
      const wrapped = wrap(plain);
      expect(wrapped).toBeInstanceOf(Intay);
      const made = intay(wrapped);
      expect(made.valueOf()).toBe(plain.valueOf());
      expect(made.locale()).toBe("ja");
      expect(intay(wrap(ja(null))).isValid()).toBe(false);
      // 書式を付けても、インスタンスはそのまま写す
      expect(intay(wrapped, "YYYY-MM-DD").valueOf()).toBe(plain.valueOf());
    });

    test(`${label}: メソッドが返すのは、包まれていない新しいインスタンス`, () => {
      const wrapped = wrap(ja("2026-12-04 15:07:09.123"));
      const next = wrapped.add(1, "day").startOf("day").locale("en");
      expect(next).toBeInstanceOf(Intay);
      expect(next.format("YYYY-MM-DD HH:mm dddd")).toBe("2026-12-05 00:00 Saturday");
      // 元は変わらない
      expect(wrapped.format("YYYY-MM-DD HH:mm:ss.SSS")).toBe("2026-12-04 15:07:09.123");
      expect(wrapped.locale()).toBe("ja");
    });

    test(`${label}: メソッドをつなげても、包む前と同じ結果`, () => {
      const plain = ja("2026-01-31 10:00");
      const chain = (d: Intay): string =>
        d.add(1, "month").endOf("month").subtract(1, "day").hour(5).format("YYYY-MM-DD HH:mm:ss");
      expect(chain(wrap(plain))).toBe(chain(plain));
      expect(chain(plain)).toBe("2026-02-27 05:59:59");
    });
  }

  test("例外も、包む前と同じ", () => {
    for (const [, wrap] of WRAPPERS) {
      const wrapped = wrap(ja("2026-12-04")) as unknown as {
        add(value: number, unit: string): unknown;
        locale(name: string): unknown;
        isBetween(a: string, b: string, unit: null, inclusivity: string): unknown;
      };
      expect(() => wrapped.add(1, "foo")).toThrow(TypeError);
      expect(() => wrapped.locale("fr")).toThrow(TypeError);
      expect(() => wrapped.isBetween("2026-01-01", "2027-01-01", null, "xx")).toThrow(TypeError);
      expect(() => wrap(ja(null)).toISOString()).toThrow(RangeError);
    }
  });
});

describe("日時のインスタンスの状態", () => {
  test("状態は、数値と文字列の 2 つのプロパティ", () => {
    const d = createIntay({ locale: "ja" })("2026-12-04T06:07:09.123Z");
    expect(Object.keys(d)).toEqual(["$ms", "$L"]);
    expect(Object.entries(d)).toEqual([
      ["$ms", Date.parse("2026-12-04T06:07:09.123Z")],
      ["$L", "ja"],
    ]);
    expect(Object.entries(intay(null))).toEqual([
      ["$ms", Number.NaN],
      ["$L", "en"],
    ]);
  });

  test("プロパティは写せる（書き込めて、列挙できる）", () => {
    for (const key of ["$ms", "$L"]) {
      expect(Object.getOwnPropertyDescriptor(intay(0), key)).toMatchObject({
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  });

  test("状態のプロパティは、型には出ない", () => {
    const d = intay(0);
    // @ts-expect-error 型定義には出さない（API-3）
    expect(d.$ms).toBe(0);
    // @ts-expect-error 型定義には出さない（API-3）
    expect(d.$L).toBe("en");
  });

  test("同じ日時・同じロケールなら toEqual で等しく、違えば等しくない", () => {
    const ja = createIntay({ locale: "ja" });
    expect(ja("2026-12-04")).toEqual(ja("2026-12-04 00:00:00.000"));
    expect(ja("2026-12-04")).toEqual(ja("2026-12-03").add(1, "day"));
    expect(ja("2026-12-04")).not.toEqual(ja("2026-12-05"));
    expect(ja("2026-12-04")).not.toEqual(ja("2026-12-04").locale("en"));
    expect(ja(null)).toEqual(ja("abc"));
    expect(ja(null)).not.toEqual(ja(0));
  });

  test("状態のないオブジェクトは、不正な日時として扱う", () => {
    const empty = Object.create(Intay.prototype) as Intay;
    expect(empty.isValid()).toBe(false);
    expect(empty.valueOf()).toBe(Number.NaN);
    expect(intay(0).isSame(empty)).toBe(false);
    const broken = Object.assign(Object.create(Intay.prototype) as Intay, { $ms: "0", $L: "ja" });
    expect(broken.isValid()).toBe(false);
    const huge = Object.assign(Object.create(Intay.prototype) as Intay, { $ms: 1e20, $L: "ja" });
    expect(huge.isValid()).toBe(false);
    const fraction = Object.assign(Object.create(Intay.prototype) as Intay, { $ms: 0.5, $L: "ja" });
    expect(fraction.isValid()).toBe(false);
  });
});

describe("期間を Proxy に包む・写す", () => {
  const ja = createIntay({ locale: "ja" });

  /** 全メソッドの呼び出し。`other` は、相手に渡す期間（包んだものも渡す）。 */
  const CALLS: Readonly<Record<string, readonly ((d: Duration, other: Duration) => unknown)[]>> = {
    asMilliseconds: [(d) => d.asMilliseconds()],
    asSeconds: [(d) => d.asSeconds()],
    asMinutes: [(d) => d.asMinutes()],
    asHours: [(d) => d.asHours()],
    asDays: [(d) => d.asDays()],
    asWeeks: [(d) => d.asWeeks()],
    asMonths: [(d) => d.asMonths()],
    asYears: [(d) => d.asYears()],
    milliseconds: [(d) => d.milliseconds()],
    seconds: [(d) => d.seconds()],
    minutes: [(d) => d.minutes()],
    hours: [(d) => d.hours()],
    days: [(d) => d.days()],
    weeks: [(d) => d.weeks()],
    months: [(d) => d.months()],
    years: [(d) => d.years()],
    as: [(d) => d.as("hours"), (d) => d.as("week")],
    get: [(d) => d.get("minutes"), (d) => d.get("ms"), (d) => d.get("week")],
    valueOf: [(d: Duration) => d.valueOf(), (d: Duration) => +d],
    add: [
      (d, other) => d.add(other),
      (d, other) => other.add(d),
      (d) => d.add(30, "minutes"),
      (d) => d.add({ days: 1 }),
    ],
    subtract: [(d, other) => d.subtract(other), (d, other) => other.subtract(d)],
    clone: [(d) => d.clone(), (d) => d.clone().minutes()],
    locale: [(d) => d.locale(), (d) => d.locale("en"), (d) => d.locale("en").humanize()],
    format: [(d) => d.format(), (d) => d.format("Y年M月D日 HH:mm:ss.SSS [D]")],
    toLocaleString: [
      (d: Duration) => d.toLocaleString(),
      (d: Duration) => d.toLocaleString({ style: "digital" }),
      (d: Duration) => d.locale("en").toLocaleString({ style: "long" }),
    ],
    humanize: [(d) => d.humanize(), (d) => d.humanize(true)],
    toISOString: [(d) => d.toISOString()],
    toJSON: [(d) => d.toJSON(), (d) => JSON.stringify({ length: d })],
  };

  const BASES: readonly (() => Duration)[] = [
    () => ja.duration(90, "minutes"),
    () => ja.duration({ minutes: 90 }),
    () => ja.duration({ hours: 1.5 }),
    () => ja.duration({ weeks: 2, days: 3 }),
    () =>
      ja.duration({
        years: 1,
        months: 2,
        weeks: 3,
        days: 4,
        hours: 5,
        minutes: 6,
        seconds: 7,
        milliseconds: 8,
      }),
    () => ja.duration(45, "days"),
    () => ja.duration(-90, "minutes"),
    () => ja.duration({ seconds: -1, milliseconds: -1500 }),
    () => ja.duration(1234.5),
    () => ja.duration(0),
    () => ja.duration(),
    () => ja.duration({}),
    () => ja.duration(Number.NaN),
    () => ja.duration({ hours: Number.POSITIVE_INFINITY }),
  ];

  test("表は、全メソッドを含む", () => {
    const methods = Object.getOwnPropertyNames(Duration.prototype).filter(
      (name) => name !== "constructor",
    );
    expect(Object.keys(CALLS).toSorted()).toEqual(methods.toSorted());
  });

  for (const [label, wrap] of WRAPPERS) {
    test(`${label}: どのメソッドも、包む前と同じ結果`, () => {
      let count = 0;
      for (const [at, make] of BASES.entries()) {
        for (const [name, calls] of Object.entries(CALLS)) {
          for (const [index, call] of calls.entries()) {
            const expected = outcome(() => call(make(), ja.duration({ hours: 2, minutes: 15 })));
            const where = `${at} ${name}[${index}]`;
            const other = (): Duration => ja.duration({ hours: 2, minutes: 15 });
            // 自分だけを包む・相手だけを包む・両方を包む
            expect(
              outcome(() => call(wrap(make()), other())),
              where,
            ).toStrictEqual(expected);
            expect(
              outcome(() => call(make(), wrap(other()))),
              where,
            ).toStrictEqual(expected);
            expect(
              outcome(() => call(wrap(make()), wrap(other()))),
              where,
            ).toStrictEqual(expected);
            count += 3;
          }
        }
      }
      expect(count).toBeGreaterThan(1500);
    });

    test(`${label}: 包んだものは期間で、日時に足せる`, () => {
      const wrapped = wrap(ja.duration({ months: 1, weeks: 1, hours: 3 }));
      expect(wrapped).toBeInstanceOf(Duration);
      expect(intay.isDuration(wrapped)).toBe(true);
      const date = ja("2026-01-31 10:00");
      expect(date.add(wrapped).format("YYYY-MM-DD HH:mm")).toBe("2026-03-07 13:00");
      expect(date.subtract(wrapped).format("YYYY-MM-DD HH:mm")).toBe("2025-12-24 07:00");
      // 日時も包む
      expect(wrap(date).add(wrapped).format("YYYY-MM-DD HH:mm")).toBe("2026-03-07 13:00");
      expect(date.add(wrap(ja.duration(Number.NaN))).isValid()).toBe(false);
    });

    test(`${label}: メソッドが返すのは、包まれていない新しい期間`, () => {
      const wrapped = wrap(ja.duration({ minutes: 90 }));
      const next = wrapped.add(30, "minutes").locale("en");
      expect(next).toBeInstanceOf(Duration);
      expect(next.toISOString()).toBe("PT2H");
      expect(next.humanize()).toBe("2 hours");
      // 元は変わらない
      expect(wrapped.toISOString()).toBe("PT90M");
      expect(wrapped.locale()).toBe("ja");
    });
  }

  test("例外も、包む前と同じ", () => {
    for (const [, wrap] of WRAPPERS) {
      const wrapped = wrap(ja.duration(90, "minutes")) as unknown as {
        as(unit: string): unknown;
        add(input: unknown): unknown;
        locale(name: string): unknown;
        toLocaleString(options: unknown): unknown;
      };
      expect(() => wrapped.as("foo")).toThrow(TypeError);
      expect(() => wrapped.add("PT1H")).toThrow(TypeError);
      expect(() => wrapped.locale("fr")).toThrow(TypeError);
      expect(() => wrapped.toLocaleString("en")).toThrow(TypeError);
      expect(() => wrap(ja.duration(Number.NaN)).toISOString()).toThrow(RangeError);
    }
  });
});

describe("期間の状態", () => {
  const stateOf = (d: Duration) => d as unknown as { $ms: number; $d: Record<string, number> };

  test("状態は、長さ・部分・ロケールの 3 つのプロパティ", () => {
    const d = createIntay({ locale: "ja" }).duration({ hours: 1, minutes: 30 });
    expect(Object.keys(d)).toEqual(["$ms", "$d", "$L"]);
    expect(Object.entries(d)).toEqual([
      ["$ms", 5_400_000],
      [
        "$d",
        {
          years: 0,
          months: 0,
          weeks: 0,
          days: 0,
          hours: 1,
          minutes: 30,
          seconds: 0,
          milliseconds: 0,
        },
      ],
      ["$L", "ja"],
    ]);
  });

  test("プロパティは写せる（書き込めて、列挙できる）", () => {
    const d = intay.duration(1);
    for (const target of [d, stateOf(d).$d]) {
      for (const key of Object.keys(target)) {
        expect(Object.getOwnPropertyDescriptor(target, key), key).toMatchObject({
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
    }
  });

  test("状態のプロパティは、型には出ない", () => {
    const d = intay.duration(1);
    // @ts-expect-error 型定義には出さない（API-3）
    expect(d.$ms).toBe(1);
    // @ts-expect-error 型定義には出さない（API-3）
    expect(d.$L).toBe("en");
    // @ts-expect-error 型定義には出さない（API-3）
    expect(d.$d).toBeTypeOf("object");
  });

  test("部分のオブジェクトは、期間ごとに別のもの", () => {
    const d = intay.duration({ minutes: 90 });
    const parts = stateOf(d).$d;
    expect(stateOf(d.clone()).$d).not.toBe(parts);
    expect(stateOf(d.locale("ja")).$d).not.toBe(parts);
    expect(stateOf(intay.duration()).$d).not.toBe(stateOf(intay.duration()).$d);
    // 包む側が部分を書き換えても、ほかの期間には響かない
    const zero = intay.duration();
    stateOf(zero).$d.hours = 5;
    const copy = d.clone();
    stateOf(copy).$d.minutes = 1;
    expect(intay.duration().hours()).toBe(0);
    expect(intay.duration().toISOString()).toBe("P0D");
    expect(d.minutes()).toBe(90);
  });

  test("作るのに使ったオブジェクトとも共有しない", () => {
    const input = { hours: 1 };
    const d = intay.duration(input);
    expect(stateOf(d).$d).not.toBe(input);
    input.hours = 9;
    expect(d.hours()).toBe(1);
  });

  test("同じ長さ・同じ部分・同じロケールなら toEqual で等しく、違えば等しくない", () => {
    expect(intay.duration(90, "minutes")).toEqual(intay.duration({ hours: 1, minutes: 30 }));
    expect(intay.duration(90, "minutes")).toEqual(intay.duration(5_400_000));
    expect(intay.duration(90, "minutes")).not.toEqual(intay.duration(91, "minutes"));
    // 長さが同じでも、部分が違えば等しくない
    expect(intay.duration(90, "minutes")).not.toEqual(intay.duration({ minutes: 90 }));
    expect(intay.duration(90, "minutes")).not.toEqual(intay.duration(90, "minutes").locale("ja"));
  });

  test("状態のないオブジェクトは、不正な期間として扱う", () => {
    const empty = Object.create(Duration.prototype) as Duration;
    expect(empty.asMilliseconds()).toBe(Number.NaN);
    expect(empty.hours()).toBe(Number.NaN);
    expect(empty.toJSON()).toBe(null);
    expect(intay(0).add(empty).isValid()).toBe(false);
  });
});
