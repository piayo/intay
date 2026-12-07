import { afterEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay, { createIntay, Duration, type DurationParts } from "../../src/index.js";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const AS = [
  "asMilliseconds",
  "asSeconds",
  "asMinutes",
  "asHours",
  "asDays",
  "asWeeks",
  "asMonths",
  "asYears",
] as const;
const PARTS = [
  "years",
  "months",
  "weeks",
  "days",
  "hours",
  "minutes",
  "seconds",
  "milliseconds",
] as const;

/** 部分を、年・月・週・日・時・分・秒・ミリ秒の順に並べる。 */
const partsOf = (d: Record<(typeof PARTS)[number], () => number>): number[] =>
  PARTS.map((name) => d[name]());

describe("期間の生成", () => {
  test("数値はミリ秒", () => {
    const d = intay.duration(5_400_000);
    expect(d).toBeInstanceOf(Duration);
    expect(d.asMilliseconds()).toBe(5_400_000);
    expect(d.asMinutes()).toBe(90);
  });

  test("単位を付けると、その単位の数", () => {
    expect(intay.duration(90, "minutes").asMilliseconds()).toBe(90 * MINUTE);
    expect(intay.duration(1.5, "hours").asMilliseconds()).toBe(90 * MINUTE);
    expect(intay.duration(2, "weeks").asDays()).toBe(14);
    expect(intay.duration(1, "day").asHours()).toBe(24);
    expect(intay.duration(-90, "minutes").asMilliseconds()).toBe(-90 * MINUTE);
  });

  test("単位は add と同じ名前を受ける。date と D は day と同じ", () => {
    for (const unit of ["minute", "minutes", "m"] as const) {
      expect(intay.duration(90, unit).asMilliseconds(), unit).toBe(90 * MINUTE);
    }
    for (const unit of ["day", "days", "d", "date", "dates", "D"] as const) {
      expect(intay.duration(1, unit).asMilliseconds(), unit).toBe(DAY);
    }
    expect(intay.duration(1, "y").asDays()).toBe(365);
    expect(intay.duration(1, "M").asDays()).toBe(365 / 12);
    expect(intay.duration(1, "w").asDays()).toBe(7);
    expect(intay.duration(1, "h").asMinutes()).toBe(60);
    expect(intay.duration(1, "s").asMilliseconds()).toBe(1000);
    expect(intay.duration(1, "ms").asMilliseconds()).toBe(1);
  });

  test("オブジェクトは、欄ごとの数を足す", () => {
    expect(intay.duration({ hours: 1, minutes: 30 }).asMinutes()).toBe(90);
    expect(intay.duration({ minutes: 90 }).asHours()).toBe(1.5);
    expect(intay.duration({ weeks: 2, days: 3 }).asDays()).toBe(17);
    expect(intay.duration({ years: 1, months: 1 }).asMonths()).toBe(13);
    expect(intay.duration({ seconds: 1, milliseconds: 500 }).asMilliseconds()).toBe(1500);
    expect(intay.duration({ hours: -1, minutes: -30 }).asMinutes()).toBe(-90);
    expect(intay.duration({}).asMilliseconds()).toBe(0);
  });

  test("引数がなければ長さ 0", () => {
    expect(intay.duration().asMilliseconds()).toBe(0);
    expect(intay.duration(undefined).toISOString()).toBe("P0D");
  });

  test("createIntay() で作った関数も duration を持つ", () => {
    expect(createIntay({ locale: "ja" }).duration(90, "minutes").asHours()).toBe(1.5);
  });

  test("一覧にない単位は TypeError", () => {
    const loose = intay.duration as unknown as (input: unknown, unit: string) => Duration;
    for (const unit of ["foo", "MINUTES", "quarter", ""]) {
      expect(() => loose(1, unit), unit).toThrow(TypeError);
    }
  });

  test("オブジェクトのキーは複数形の 8 つだけ。ほかは TypeError", () => {
    const loose = intay.duration as unknown as (input: unknown) => Duration;
    for (const key of ["minute", "m", "foo", "date", "dates", "quarters", "Minutes"]) {
      expect(() => loose({ [key]: 1 }), key).toThrow(TypeError);
    }
    expect(() => loose({ hours: 1, hour: 1 })).toThrow(TypeError);
    for (const key of PARTS) expect(loose({ [key]: 1 }).asMilliseconds(), key).toBeGreaterThan(0);
  });

  test("正の数と負の数を混ぜたオブジェクトは TypeError", () => {
    expect(() => intay.duration({ hours: 1, minutes: -30 })).toThrow(TypeError);
    expect(() => intay.duration({ days: -1, milliseconds: 1 })).toThrow(TypeError);
    expect(intay.duration({ hours: 0, minutes: -30 }).asMinutes()).toBe(-30);
    expect(intay.duration({ hours: 1, minutes: 0 }).asMinutes()).toBe(60);
  });

  test("数値でもオブジェクトでもない入力は TypeError", () => {
    const loose = intay.duration as unknown as (input: unknown) => Duration;
    for (const input of ["PT1H30M", "90", "", null, true, [1, 2], new Date(0), 10n]) {
      expect(() => loose(input), String(input)).toThrow(TypeError);
    }
    expect(() => loose(intay.duration(1))).toThrow(TypeError);
    expect(() => loose(intay())).toThrow(TypeError);
  });

  test("数に直せる値は、数として読む", () => {
    const loose = intay.duration as unknown as (input: unknown, unit?: string) => Duration;
    expect(loose("90", "minutes").asMinutes()).toBe(90);
    expect(loose({ hours: "2" }).asHours()).toBe(2);
    expect(loose({ hours: "2" }).hours()).toBe(2);
    // undefined の欄は、書いていないものとして扱う
    expect(loose({ hours: undefined, minutes: 5 }).asMinutes()).toBe(5);
  });
});

describe("as*", () => {
  test("期間全体を、その単位で表す", () => {
    const d = intay.duration(90, "minutes");
    expect(d.asMilliseconds()).toBe(5_400_000);
    expect(d.asSeconds()).toBe(5400);
    expect(d.asMinutes()).toBe(90);
    expect(d.asHours()).toBe(1.5);
    expect(d.asDays()).toBe(0.0625);
    expect(d.asWeeks()).toBe(0.0625 / 7);
    expect(intay.duration(36, "hours").asDays()).toBe(1.5);
  });

  test("1 年は 365 日、1 か月はその 12 分の 1", () => {
    expect(intay.duration(1, "year").asDays()).toBe(365);
    expect(intay.duration(1, "year").asMonths()).toBe(12);
    expect(intay.duration(1, "month").asDays()).toBe(365 / 12);
    expect(intay.duration(1, "month").asHours()).toBe(730);
    expect(intay.duration(365, "days").asYears()).toBe(1);
    expect(intay.duration(73, "days").asMonths()).toBe(2.4);
    expect(intay.duration({ years: 1, months: 6 }).asYears()).toBe(1.5);
  });
});

describe("部分", () => {
  test("数値から作ると、全体の長さを大きい単位から割る", () => {
    expect(partsOf(intay.duration(90, "minutes"))).toEqual([0, 0, 0, 0, 1, 30, 0, 0]);
    expect(partsOf(intay.duration(5_400_000))).toEqual([0, 0, 0, 0, 1, 30, 0, 0]);
    expect(partsOf(intay.duration(1500))).toEqual([0, 0, 0, 0, 0, 0, 1, 500]);
    expect(partsOf(intay.duration(1, "year"))).toEqual([1, 0, 52, 0, 0, 0, 0, 0]);
    expect(partsOf(intay.duration(12, "months"))).toEqual([1, 0, 52, 0, 0, 0, 0, 0]);
    expect(partsOf(intay.duration(25, "hours"))).toEqual([0, 0, 0, 1, 1, 0, 0, 0]);
  });

  test("1 か月は 30 日と 10 時間なので、日数から作ると時間の端数が出る", () => {
    expect(partsOf(intay.duration(45, "days"))).toEqual([0, 1, 6, 14, 14, 0, 0, 0]);
    expect(partsOf(intay.duration(400, "days"))).toEqual([1, 1, 57, 4, 14, 0, 0, 0]);
    expect(partsOf(intay.duration(1, "month"))).toEqual([0, 1, 4, 0, 0, 0, 0, 0]);
  });

  test("負の長さは、どの部分も 0 か負", () => {
    expect(partsOf(intay.duration(-90, "minutes"))).toEqual([0, 0, 0, 0, -1, -30, 0, 0]);
    expect(partsOf(intay.duration(-100_000_000))).toEqual([0, 0, 0, -1, -3, -46, -40, 0]);
    expect(partsOf(intay.duration(-1500))).toEqual([0, 0, 0, 0, 0, 0, -1, -500]);
  });

  test("オブジェクトから作ると、書いた欄をそのまま持つ", () => {
    expect(partsOf(intay.duration({ minutes: 90 }))).toEqual([0, 0, 0, 0, 0, 90, 0, 0]);
    expect(partsOf(intay.duration({ hours: 1, minutes: 30 }))).toEqual([0, 0, 0, 0, 1, 30, 0, 0]);
    expect(partsOf(intay.duration({ hours: 1.5 }))).toEqual([0, 0, 0, 0, 1.5, 0, 0, 0]);
    expect(partsOf(intay.duration({ months: 1, days: 45 }))).toEqual([0, 1, 10, 45, 0, 0, 0, 0]);
    expect(partsOf(intay.duration({ years: 1 }))).toEqual([1, 0, 52, 0, 0, 0, 0, 0]);
  });

  test("weeks() と milliseconds() は、全体の長さから求める", () => {
    expect(intay.duration({ days: 20 }).weeks()).toBe(2);
    expect(intay.duration({ days: 20 }).days()).toBe(20);
    expect(intay.duration({ weeks: 2 }).weeks()).toBe(2);
    expect(intay.duration({ weeks: 2 }).days()).toBe(0);
    expect(intay.duration(20, "days").weeks()).toBe(2);
    expect(intay.duration(-20, "days").weeks()).toBe(-2);
    expect(intay.duration({ seconds: 1, milliseconds: 1500 }).milliseconds()).toBe(500);
    expect(intay.duration({ seconds: 1, milliseconds: 1500 }).seconds()).toBe(1);
    expect(intay.duration(1234.5).milliseconds()).toBe(234.5);
  });

  test("-0 は返さない", () => {
    for (const d of [
      intay.duration(-1),
      intay.duration(-0),
      intay.duration({ hours: -0 }),
      intay.duration(-1, "hour"),
    ]) {
      for (const value of partsOf(d)) expect(Object.is(value, -0)).toBe(false);
    }
  });
});

describe("toISOString", () => {
  test.each([
    [intay.duration(90, "minutes"), "PT1H30M"],
    [intay.duration({ minutes: 90 }), "PT90M"],
    [intay.duration(1, "day"), "P1D"],
    [intay.duration(25, "hours"), "P1DT1H"],
    [intay.duration(1, "year"), "P1Y"],
    [intay.duration(45, "days"), "P1M14DT14H"],
    [
      intay.duration({ years: 1, months: 2, days: 3, hours: 4, minutes: 5, seconds: 6 }),
      "P1Y2M3DT4H5M6S",
    ],
    [intay.duration(1500), "PT1.5S"],
    [intay.duration(1), "PT0.001S"],
    [intay.duration(1234.5678), "PT1.235S"],
    [intay.duration({ seconds: 1, milliseconds: 1500 }), "PT2.5S"],
    [intay.duration({ hours: 1.5 }), "PT1.5H"],
    [intay.duration(0), "P0D"],
    [intay.duration(), "P0D"],
    [intay.duration({}), "P0D"],
    [intay.duration(0.0001), "P0D"],
  ] as const)("%#: %s", (d, expected) => {
    expect(d.toISOString()).toBe(expected);
  });

  test("週は日に直す", () => {
    expect(intay.duration(2, "weeks").toISOString()).toBe("P14D");
    expect(intay.duration({ weeks: 2 }).toISOString()).toBe("P14D");
    expect(intay.duration({ weeks: 2, days: 3 }).toISOString()).toBe("P17D");
  });

  test("負の長さは、先頭に - を付ける", () => {
    expect(intay.duration(-90, "minutes").toISOString()).toBe("-PT1H30M");
    expect(intay.duration({ minutes: -90 }).toISOString()).toBe("-PT90M");
    expect(intay.duration({ days: -1, hours: -2 }).toISOString()).toBe("-P1DT2H");
    expect(intay.duration(-1500).toISOString()).toBe("-PT1.5S");
    expect(intay.duration(-0.0001).toISOString()).toBe("P0D");
  });
});

describe("不正な期間", () => {
  const loose = intay.duration as unknown as (input: unknown, unit?: string) => Duration;
  const INVALID = [
    intay.duration(Number.NaN),
    intay.duration(Number.POSITIVE_INFINITY),
    intay.duration(Number.NEGATIVE_INFINITY),
    intay.duration(Number.NaN, "minutes"),
    intay.duration(Number.MAX_VALUE, "years"),
    intay.duration({ hours: Number.NaN }),
    intay.duration({ hours: 1, minutes: Number.POSITIVE_INFINITY }),
    loose("abc", "minutes"),
    loose({ hours: "abc" }),
    loose(undefined, "minutes"),
    intay.duration(intay(null).diff("2026-12-04")),
  ];

  test("as* と部分は NaN", () => {
    for (const d of INVALID) {
      for (const name of AS) expect(d[name](), name).toBeNaN();
      for (const name of PARTS) expect(d[name](), name).toBeNaN();
    }
  });

  test("toISOString は RangeError", () => {
    for (const d of INVALID) expect(() => d.toISOString()).toThrow(RangeError);
  });

  test("一覧にない単位は、数が不正でも TypeError", () => {
    expect(() => loose(Number.NaN, "foo")).toThrow(TypeError);
  });
});

describe("期間は不変", () => {
  test("作るのに使ったオブジェクトを変えても、期間は変わらない", () => {
    const input: DurationParts = { hours: 1, minutes: 30 };
    const d = intay.duration(input);
    input.hours = 5;
    expect(d.hours()).toBe(1);
    expect(d.asMinutes()).toBe(90);
  });

  test("部分を公開する欄はない", () => {
    expect(Object.keys(intay.duration(90, "minutes"))).toEqual([]);
  });
});

/** Day.js と比べる長さ（ミリ秒）。0・負・端数・月と年の境を含む。 */
const LENGTHS = [
  0,
  -0,
  1,
  999,
  1000,
  1500,
  1234.5678,
  59_999,
  90 * SECOND,
  90 * MINUTE,
  24 * HOUR - 1,
  DAY,
  25 * HOUR,
  7 * DAY,
  20 * DAY,
  30 * DAY,
  30 * DAY + 10 * HOUR,
  31 * DAY,
  45 * DAY,
  365 * DAY - 1,
  365 * DAY,
  400 * DAY,
  1000 * DAY + 12_345_678,
  37_065_906_789,
];

const UNIT_NAMES = [
  "years",
  "months",
  "weeks",
  "days",
  "hours",
  "minutes",
  "seconds",
  "milliseconds",
  "year",
  "month",
  "week",
  "day",
  "hour",
  "minute",
  "second",
  "millisecond",
  "y",
  "M",
  "w",
  "d",
  "h",
  "m",
  "s",
  "ms",
] as const;

const OBJECTS: readonly DurationParts[] = [
  {},
  { hours: 1, minutes: 30 },
  { minutes: 90 },
  { minutes: -90 },
  { hours: -1, minutes: -30 },
  { weeks: 2 },
  { weeks: 2, days: 3 },
  { days: 20 },
  { months: 1, days: 45 },
  { years: 1 },
  { years: 1, months: 2, weeks: 3, days: 4, hours: 5, minutes: 6, seconds: 7, milliseconds: 8 },
  { years: -1, months: -2, weeks: -3, days: -4, hours: -5, minutes: -6, seconds: -7 },
  { hours: 1.5 },
  { days: 0.5, hours: 0.25 },
  { seconds: 1, milliseconds: 1500 },
  { seconds: 59, milliseconds: 999 },
  { milliseconds: 0.4 },
  { hours: 0, minutes: 0 },
  { months: 18 },
  { hours: 100, minutes: 100, seconds: 100 },
];

describe("Day.js と同じ結果", () => {
  type Both = readonly [mine: Duration, theirs: ReturnType<typeof dayjs.duration>, label: string];

  function cases(): Both[] {
    const all: Both[] = [];
    for (const ms of LENGTHS) {
      for (const sign of [1, -1]) {
        const value = sign * ms;
        all.push([intay.duration(value), dayjs.duration(value), `${value} ms`]);
      }
    }
    for (const unit of UNIT_NAMES) {
      for (const n of [0, 1, -1, 1.5, 2, 12, 45, 90, 400, -1000.25]) {
        all.push([intay.duration(n, unit), dayjs.duration(n, unit), `${n} ${unit}`]);
      }
    }
    for (const object of OBJECTS) {
      all.push([intay.duration(object), dayjs.duration(object), JSON.stringify(object)]);
    }
    return all;
  }

  test("as*・部分・toISOString", () => {
    for (const [mine, theirs, label] of cases()) {
      for (const name of AS) expect(mine[name](), `${label} ${name}`).toBe(theirs[name]());
      for (const name of PARTS) expect(mine[name](), `${label} ${name}`).toBe(theirs[name]());
      expect(mine.toISOString(), label).toBe(theirs.toISOString());
    }
  });
});

describe("humanize", () => {
  const ja = createIntay({ locale: "ja" });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("長さを言い表す。既定では前・後を付けない", () => {
    expect(ja.duration(90, "minutes").humanize()).toBe("2時間");
    expect(ja.duration(-90, "minutes").humanize()).toBe("2時間");
    expect(ja.duration(3, "days").humanize()).toBe("3日");
    expect(intay.duration(90, "minutes").humanize()).toBe("2 hours");
    expect(intay.duration(1, "hour").humanize()).toBe("an hour");
    expect(intay.duration({ hours: 1, minutes: 30 }).humanize()).toBe("2 hours");
  });

  test("withSuffix が真なら、正の長さは後、0 と負の長さは前", () => {
    expect(ja.duration(90, "minutes").humanize(true)).toBe("2時間後");
    expect(ja.duration(-90, "minutes").humanize(true)).toBe("2時間前");
    expect(ja.duration(0).humanize(true)).toBe("数秒前");
    expect(ja.duration(1).humanize(true)).toBe("数秒後");
    expect(intay.duration(90, "minutes").humanize(true)).toBe("in 2 hours");
    expect(intay.duration(-90, "minutes").humanize(true)).toBe("2 hours ago");
    expect(ja.duration(90, "minutes").humanize(false)).toBe("2時間");
    const loose = ja.duration(90, "minutes") as unknown as { humanize(suffix: unknown): string };
    expect(loose.humanize(1)).toBe("2時間後");
    expect(loose.humanize(0)).toBe("2時間");
    expect(loose.humanize(null)).toBe("2時間");
  });

  test.each([
    [0, "数秒"],
    [44.5 * SECOND - 1, "数秒"],
    [44.5 * SECOND, "1分"],
    [90 * SECOND - 1, "1分"],
    [90 * SECOND, "2分"],
    [44.5 * MINUTE - 1, "44分"],
    [44.5 * MINUTE, "1時間"],
    [90 * MINUTE - 1, "1時間"],
    [90 * MINUTE, "2時間"],
    [21.5 * HOUR - 1, "21時間"],
    [21.5 * HOUR, "1日"],
    [36 * HOUR - 1, "1日"],
    [36 * HOUR, "2日"],
    [25.5 * DAY - 1, "25日"],
    [25.5 * DAY, "1ヶ月"],
    [45.5 * DAY - 1, "1ヶ月"],
    // 45.5 日は 1.4959 か月。1.5 か月（45.625 日）から 2ヶ月
    [45.5 * DAY, "1ヶ月"],
    [45.625 * DAY - 1, "1ヶ月"],
    [45.625 * DAY, "2ヶ月"],
    [46 * DAY, "2ヶ月"],
    [319 * DAY, "10ヶ月"],
    [320 * DAY, "1年"],
    [547 * DAY, "1年"],
    [548 * DAY, "2年"],
    [3650 * DAY, "10年"],
  ] as const)("%d ミリ秒", (ms, expected) => {
    expect(ja.duration(ms).humanize()).toBe(expected);
    expect(ja.duration(-ms).humanize()).toBe(expected);
  });

  test("月と年は固定長で数える", () => {
    expect(ja.duration(1, "month").humanize()).toBe("1ヶ月");
    expect(ja.duration(10, "months").humanize()).toBe("10ヶ月");
    expect(ja.duration(11, "months").humanize()).toBe("1年");
    expect(ja.duration(17, "months").humanize()).toBe("1年");
    expect(ja.duration(18, "months").humanize()).toBe("2年");
    expect(ja.duration(1, "year").humanize()).toBe("1年");
    expect(ja.duration({ years: 2, months: 6 }).humanize()).toBe("3年");
  });

  test("現在時刻によらず、同じ結果になる（BHV-10）", () => {
    vi.useFakeTimers();
    const results = new Set<string>();
    // 月の長さと夏時間の境が違う日を、1 年ぶん回る
    for (let day = 0; day < 365; day += 3) {
      vi.setSystemTime(new Date(2026, 0, 1 + day, 23, 59, 59, 999));
      results.add(
        [46 * DAY, 319 * DAY, 548 * DAY, 90 * MINUTE, 36 * HOUR, 25.5 * DAY]
          .map((ms) => intay.duration(ms).humanize(true))
          .join(" / "),
      );
    }
    expect([...results]).toEqual([
      "in 2 months / in 10 months / in 2 years / in 2 hours / in 2 days / in a month",
    ]);
  });

  test("作った関数のロケールで言い表す", () => {
    expect(ja.duration(1, "day").humanize()).toBe("1日");
    expect(intay.duration(1, "day").humanize()).toBe("a day");
  });

  test("不正な期間は Invalid Date", () => {
    expect(ja.duration(Number.NaN).humanize()).toBe("Invalid Date");
    expect(ja.duration(Number.NaN).humanize(true)).toBe("Invalid Date");
    expect(intay.duration(Number.POSITIVE_INFINITY).humanize()).toBe("Invalid Date");
  });

  test.each(["ja", "en"] as const)(
    "Day.js と同じ結果（%s）: 月と年の境から離れた長さ",
    (locale) => {
      // Day.js は「今 + 期間」を今から見て言い表す。時計を止め、夏時間の境が前後 45 日にない日で比べる
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 6, 17, 12, 0, 0, 0));
      dayjs.locale(locale);
      const mine = createIntay({ locale });
      const lengths = [
        0,
        1,
        44 * SECOND,
        44.5 * SECOND,
        89.5 * SECOND,
        90 * SECOND,
        44 * MINUTE,
        44.5 * MINUTE,
        90 * MINUTE - 1,
        90 * MINUTE,
        21 * HOUR,
        21.5 * HOUR,
        36 * HOUR - 1,
        36 * HOUR,
        3 * DAY,
        25 * DAY,
        25.5 * DAY - 1,
        25.5 * DAY,
        30 * DAY,
        45 * DAY,
        60 * DAY,
        100 * DAY,
        210 * DAY,
        300 * DAY,
        400 * DAY,
        700 * DAY,
        1000 * DAY,
        4000 * DAY,
      ];
      for (const length of lengths) {
        for (const ms of [length, -length]) {
          for (const withSuffix of [false, true]) {
            expect(mine.duration(ms).humanize(withSuffix), `${ms} ${withSuffix}`).toBe(
              dayjs.duration(ms).humanize(withSuffix),
            );
          }
        }
      }
    },
  );
});

describe("期間の as・get・valueOf・toJSON", () => {
  const d = intay.duration(90, "minutes");

  test("as(unit) は as* と同じ", () => {
    expect(d.as("hours")).toBe(1.5);
    expect(d.as("hour")).toBe(1.5);
    expect(d.as("h")).toBe(1.5);
    expect(d.as("minutes")).toBe(90);
    expect(d.as("ms")).toBe(5_400_000);
    expect(d.as("days")).toBe(d.asDays());
    expect(d.as("D")).toBe(d.asDays());
    expect(d.as("weeks")).toBe(d.asWeeks());
    expect(d.as("M")).toBe(d.asMonths());
    expect(d.as("y")).toBe(d.asYears());
    expect(d.as("s")).toBe(5400);
  });

  test("get(unit) は部分の取得と同じ", () => {
    expect(d.get("hours")).toBe(1);
    expect(d.get("h")).toBe(1);
    expect(d.get("minutes")).toBe(30);
    expect(d.get("m")).toBe(30);
    expect(intay.duration(1500).get("milliseconds")).toBe(500);
    expect(intay.duration(1500).get("s")).toBe(1);
    expect(intay.duration(20, "days").get("weeks")).toBe(2);
    expect(intay.duration(20, "days").get("days")).toBe(20);
    expect(intay.duration(20, "days").get("date")).toBe(20);
    expect(intay.duration(400, "days").get("y")).toBe(1);
    expect(intay.duration(400, "days").get("M")).toBe(1);
  });

  test("一覧にない単位は TypeError", () => {
    const loose = d as unknown as { as(unit: string): number; get(unit: string): number };
    for (const unit of ["foo", "HOURS", "quarter", ""]) {
      expect(() => loose.as(unit), unit).toThrow(TypeError);
      expect(() => loose.get(unit), unit).toThrow(TypeError);
    }
  });

  test("valueOf はミリ秒の長さ。数として使える", () => {
    expect(d.valueOf()).toBe(5_400_000);
    expect(+d + 1).toBe(5_400_001);
    expect(intay.duration(2, "hours") > d).toBe(true);
    expect(intay.duration(d.valueOf()).toISOString()).toBe("PT1H30M");
  });

  test("toJSON は toISOString と同じ", () => {
    expect(d.toJSON()).toBe("PT1H30M");
    expect(JSON.stringify({ d })).toBe('{"d":"PT1H30M"}');
    expect(intay.duration(0).toJSON()).toBe("P0D");
  });

  test("不正な期間", () => {
    const invalid = intay.duration(Number.NaN);
    expect(invalid.as("hours")).toBeNaN();
    expect(invalid.get("hours")).toBeNaN();
    expect(invalid.get("weeks")).toBeNaN();
    expect(invalid.get("ms")).toBeNaN();
    expect(invalid.valueOf()).toBeNaN();
    expect(invalid.toJSON()).toBeNull();
    expect(JSON.stringify([invalid])).toBe("[null]");
  });
});

describe("期間の add・subtract", () => {
  const base = intay.duration({ minutes: 90 });

  test("長さを足した新しい期間を返す。元は変えない", () => {
    const next = base.add(30, "minutes");
    expect(next).not.toBe(base);
    expect(next.asMinutes()).toBe(120);
    expect(base.asMinutes()).toBe(90);
    expect(partsOf(base)).toEqual([0, 0, 0, 0, 0, 90, 0, 0]);
  });

  test("結果の部分は、全体の長さから割り出す", () => {
    expect(partsOf(base.add(30, "minutes"))).toEqual([0, 0, 0, 0, 2, 0, 0, 0]);
    expect(partsOf(base.add(0))).toEqual([0, 0, 0, 0, 1, 30, 0, 0]);
    expect(partsOf(base.add())).toEqual([0, 0, 0, 0, 1, 30, 0, 0]);
  });

  test("相手は、ミリ秒・単位付きの数・オブジェクト・期間", () => {
    expect(base.add(60_000).asMinutes()).toBe(91);
    expect(base.add(1, "day").asHours()).toBe(25.5);
    expect(base.add({ hours: 1 }).asMinutes()).toBe(150);
    expect(base.add(intay.duration(1, "day")).asHours()).toBe(25.5);
    expect(base.add(intay.duration({ minutes: 30 })).toISOString()).toBe("PT2H");
    expect(base.add(1, "D").asHours()).toBe(25.5);
  });

  test("subtract は引く。負の長さにもなる", () => {
    expect(base.subtract(30, "minutes").asMinutes()).toBe(60);
    expect(partsOf(base.subtract(100, "minutes"))).toEqual([0, 0, 0, 0, 0, -10, 0, 0]);
    expect(base.subtract(intay.duration(2, "hours")).toISOString()).toBe("-PT30M");
    expect(base.subtract({ minutes: 90 }).toISOString()).toBe("P0D");
    expect(base.subtract(60_000).asMinutes()).toBe(89);
    expect(base.subtract().asMinutes()).toBe(90);
  });

  test("ロケールを引き継ぐ", () => {
    const ja = createIntay({ locale: "ja" });
    expect(ja.duration(1, "hour").add(1, "day").humanize()).toBe("1日");
    expect(ja.duration(1, "hour").add(intay.duration(1, "day")).humanize()).toBe("1日");
    expect(ja.duration(2, "days").subtract(1, "day").locale()).toBe("ja");
  });

  test("生成と同じ入力の規則に従う", () => {
    const loose = base as unknown as {
      add(input: unknown, unit?: string): Duration;
      subtract(input: unknown, unit?: string): Duration;
    };
    expect(() => loose.add(1, "foo")).toThrow(TypeError);
    expect(() => loose.add("PT1H")).toThrow(TypeError);
    expect(() => loose.add(null)).toThrow(TypeError);
    expect(() => loose.add({ minute: 1 })).toThrow(TypeError);
    expect(() => loose.subtract({ hours: 1, minutes: -1 })).toThrow(TypeError);
    expect(loose.add("2", "hours").asMinutes()).toBe(210);
  });

  test("不正な長さが絡むと、不正な期間", () => {
    expect(base.add(Number.NaN).asMilliseconds()).toBeNaN();
    expect(base.add(intay.duration(Number.NaN)).asMilliseconds()).toBeNaN();
    expect(intay.duration(Number.NaN).add(1).asMilliseconds()).toBeNaN();
    expect(base.subtract(Number.POSITIVE_INFINITY).hours()).toBeNaN();
    expect(intay.duration(Number.MAX_VALUE).add(Number.MAX_VALUE).asMilliseconds()).toBeNaN();
  });
});

describe("期間の clone・locale", () => {
  const ja = createIntay({ locale: "ja" });

  test("clone は、長さも部分もロケールも同じ別の期間", () => {
    const d = ja.duration({ minutes: 90 });
    const copy = d.clone();
    expect(copy).not.toBe(d);
    expect(copy).toBeInstanceOf(Duration);
    expect(partsOf(copy)).toEqual(partsOf(d));
    expect(copy.minutes()).toBe(90);
    expect(copy.toISOString()).toBe("PT90M");
    expect(copy.locale()).toBe("ja");
  });

  test("locale() はロケールを返す", () => {
    expect(ja.duration(1).locale()).toBe("ja");
    expect(intay.duration(1).locale()).toBe("en");
  });

  test("locale(name) は、ロケールだけを変えた新しい期間を返す", () => {
    const d = ja.duration({ minutes: 90 });
    const english = d.locale("en");
    expect(english).not.toBe(d);
    expect(english.humanize()).toBe("2 hours");
    expect(english.locale()).toBe("en");
    expect(english.minutes()).toBe(90);
    expect(d.humanize()).toBe("2時間");
    expect(d.locale()).toBe("ja");
  });

  test("対応していないロケール名は TypeError", () => {
    const loose = ja.duration(1) as unknown as { locale(name: unknown): unknown };
    for (const name of ["fr", "ja-JP", "JA", "", null, 1]) {
      expect(() => loose.locale(name), String(name)).toThrow(TypeError);
    }
  });
});

describe("期間の toLocaleString", () => {
  const ja = createIntay({ locale: "ja" });
  // 文字列は実行環境の Intl が決める。期待値は、同じ Intl に同じ部分を渡して作る
  const expected = (
    locale: string,
    parts: DurationParts,
    options?: Intl.DurationFormatOptions,
  ): string => new Intl.DurationFormat(locale, options).format(parts);

  test("部分を、期間のロケールで文字列にする", () => {
    const d = ja.duration(90, "minutes");
    expect(d.toLocaleString()).toBe(expected("ja", { hours: 1, minutes: 30 }));
    expect(d.locale("en").toLocaleString()).toBe(expected("en", { hours: 1, minutes: 30 }));
    expect(intay.duration(90, "minutes").toLocaleString()).toBe(
      expected("en", { hours: 1, minutes: 30 }),
    );
    expect(d.toLocaleString()).not.toBe(d.locale("en").toLocaleString({ style: "long" }));
  });

  test("オプションは Intl.DurationFormat にそのまま渡す", () => {
    const d = ja.duration({ hours: 1, minutes: 30, seconds: 5 });
    const parts = { hours: 1, minutes: 30, seconds: 5 };
    const all: Intl.DurationFormatOptions[] = [
      {},
      { style: "long" },
      { style: "short" },
      { style: "narrow" },
      { style: "digital" },
      { style: "long", hours: "narrow" },
      { style: "digital", hoursDisplay: "auto" },
      { secondsDisplay: "always", millisecondsDisplay: "always" },
      { style: "digital", fractionalDigits: 2 },
    ];
    for (const options of all) {
      for (const locale of ["ja", "en"] as const) {
        expect(d.locale(locale).toLocaleString(options), JSON.stringify(options)).toBe(
          expected(locale, parts, options),
        );
      }
    }
    expect(d.toLocaleString({ style: "digital" })).toMatch(/1.30.05/);
  });

  test("オブジェクトから作った期間は、書いた欄のまま出す", () => {
    expect(ja.duration({ minutes: 90 }).toLocaleString()).toBe(expected("ja", { minutes: 90 }));
    expect(ja.duration({ weeks: 2, days: 3 }).toLocaleString()).toBe(
      expected("ja", { weeks: 2, days: 3 }),
    );
    expect(ja.duration({ years: 1, months: 2, milliseconds: 7 }).toLocaleString()).toBe(
      expected("ja", { years: 1, months: 2, milliseconds: 7 }),
    );
  });

  test("数値から作った期間は、割り出した部分を出す（週の欄はない）", () => {
    expect(ja.duration(45, "days").toLocaleString()).toBe(
      expected("ja", { months: 1, days: 14, hours: 14 }),
    );
    expect(ja.duration(2, "weeks").toLocaleString()).toBe(expected("ja", { days: 14 }));
    expect(ja.duration(1500).toLocaleString()).toBe(
      expected("ja", { seconds: 1, milliseconds: 500 }),
    );
  });

  test("小数の欄があるときは、全体の長さから割り出した部分を出す", () => {
    expect(ja.duration({ hours: 1.5 }).toLocaleString()).toBe(
      expected("ja", { hours: 1, minutes: 30 }),
    );
    expect(ja.duration({ minutes: 1, seconds: 6.789 }).toLocaleString()).toBe(
      expected("ja", { minutes: 1, seconds: 6, milliseconds: 789 }),
    );
    expect(ja.duration(1.5, "days").toLocaleString()).toBe(expected("ja", { days: 1, hours: 12 }));
    // ミリ秒より下は切り捨てる
    expect(ja.duration(1234.9).toLocaleString()).toBe(
      expected("ja", { seconds: 1, milliseconds: 234 }),
    );
    expect(ja.duration(-1234.9).toLocaleString()).toBe(
      expected("ja", { seconds: -1, milliseconds: -234 }),
    );
  });

  test("負の長さ", () => {
    expect(ja.duration(-90, "minutes").toLocaleString()).toBe(
      expected("ja", { hours: -1, minutes: -30 }),
    );
    expect(ja.duration({ minutes: -90 }).toLocaleString({ style: "digital" })).toBe(
      expected("ja", { minutes: -90 }, { style: "digital" }),
    );
    expect(ja.duration(-90, "minutes").toLocaleString()).not.toBe(
      ja.duration(90, "minutes").toLocaleString(),
    );
  });

  test("長さ 0 は、Intl.DurationFormat の結果のまま", () => {
    expect(ja.duration(0).toLocaleString()).toBe("");
    expect(ja.duration().toLocaleString()).toBe("");
    expect(ja.duration({}).toLocaleString()).toBe("");
    expect(ja.duration(0).toLocaleString({ style: "digital" })).toBe(
      expected("ja", { seconds: 0 }, { style: "digital" }),
    );
    expect(ja.duration(0).toLocaleString({ secondsDisplay: "always" })).toBe(
      expected("ja", { seconds: 0 }, { secondsDisplay: "always" }),
    );
    expect(ja.duration(0).toLocaleString({ secondsDisplay: "always" })).not.toBe("");
    // 1 ミリ秒に満たない長さは 0 と同じ。負の符号は付かない
    expect(ja.duration(-0.5).toLocaleString({ style: "digital" })).toBe(
      ja.duration(0).toLocaleString({ style: "digital" }),
    );
  });

  test("不正な期間は Invalid Date", () => {
    for (const length of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(ja.duration(length).toLocaleString()).toBe("Invalid Date");
      expect(ja.duration(length).toLocaleString({ style: "digital" })).toBe("Invalid Date");
    }
    expect(ja.duration({ hours: Number.NaN }).toLocaleString()).toBe("Invalid Date");
  });

  test("オブジェクトでない引数は TypeError（ロケールは locale(name) で変える）", () => {
    const loose = ja.duration(90, "minutes") as unknown as {
      toLocaleString(...args: unknown[]): string;
    };
    for (const value of ["en", "ja-JP", "", 1, true, null, ["en"], []]) {
      expect(() => loose.toLocaleString(value), JSON.stringify(value)).toThrow(TypeError);
      expect(() => loose.toLocaleString(value), JSON.stringify(value)).toThrow(/locale\(name\)/);
    }
    expect(() => loose.toLocaleString("en", { style: "long" })).toThrow(TypeError);
    expect(loose.toLocaleString(undefined)).toBe(loose.toLocaleString());
  });

  test("オプションの誤りは、Intl.DurationFormat の例外のまま。不正な期間でも知らせる", () => {
    const bad = { style: "foo" } as unknown as Intl.DurationFormatOptions;
    expect(() => ja.duration(1).toLocaleString(bad)).toThrow(RangeError);
    expect(() => ja.duration(Number.NaN).toLocaleString(bad)).toThrow(RangeError);
    // 誤ったオプションを渡したあとも、正しいオプションは通る
    expect(ja.duration(1000).toLocaleString({ style: "long" })).toBe(
      expected("ja", { seconds: 1 }, { style: "long" }),
    );
  });

  test("Intl.DurationFormat が扱えない大きさの欄は RangeError", () => {
    expect(() => ja.duration({ hours: 1e20 }).toLocaleString()).toThrow(RangeError);
  });

  test("値が違うオプションを取り違えない", () => {
    const d = ja.duration({ seconds: 1, milliseconds: 500 });
    const loose = d as unknown as { toLocaleString(options: unknown): string };
    const zero = loose.toLocaleString({ style: "digital", fractionalDigits: null });
    expect(zero).toBe(
      expected("ja", { seconds: 1, milliseconds: 500 }, { style: "digital", fractionalDigits: 0 }),
    );
    // null は 0 として通る。NaN は通らない。JSON にすると同じ文字列になる組
    expect(() => loose.toLocaleString({ style: "digital", fractionalDigits: Number.NaN })).toThrow(
      RangeError,
    );
    expect(loose.toLocaleString({ style: "digital", fractionalDigits: 3 })).not.toBe(zero);
    expect(loose.toLocaleString({ style: "digital", fractionalDigits: null })).toBe(zero);
  });

  test("オプションを毎回変えても、結果は変わらない（置き場の上限を超える）", () => {
    const d = ja.duration({ hours: 1, minutes: 30, seconds: 5, milliseconds: 678 });
    const parts = { hours: 1, minutes: 30, seconds: 5, milliseconds: 678 };
    const styles = ["long", "short", "narrow", "digital"] as const;
    const fields = ["hours", "minutes", "seconds"] as const;
    const seen = new Set<string>();
    const combinations = new Set<string>();
    for (let round = 0; round < 2; round++) {
      for (const style of styles) {
        for (let digits = 0; digits <= 9; digits++) {
          for (const field of fields) {
            for (const locale of ["ja", "en"] as const) {
              const options = {
                style,
                fractionalDigits: digits,
                [`${field}Display`]: "always",
              } as Intl.DurationFormatOptions;
              const actual = d.locale(locale).toLocaleString(options);
              expect(actual, JSON.stringify(options)).toBe(expected(locale, parts, options));
              seen.add(`${locale} ${actual}`);
              combinations.add(`${locale} ${JSON.stringify(options)}`);
            }
          }
        }
      }
    }
    // 組の数は置き場の上限（50）より多く、出力も 1 通りではない
    expect(combinations.size).toBe(240);
    expect(seen.size).toBeGreaterThan(20);
  });

  test("期間を変えない", () => {
    const d = ja.duration({ hours: 1.5 });
    d.toLocaleString();
    expect(d.hours()).toBe(1.5);
    expect(d.minutes()).toBe(0);
    expect(d.toISOString()).toBe("PT1.5H");
  });
});

describe("isDuration", () => {
  test("期間なら true", () => {
    expect(intay.isDuration(intay.duration(1))).toBe(true);
    expect(intay.isDuration(intay.duration(Number.NaN))).toBe(true);
    expect(intay.isDuration(createIntay({ locale: "ja" }).duration(1))).toBe(true);
    expect(createIntay({ locale: "ja" }).isDuration(intay.duration(1))).toBe(true);
  });

  test("ほかは false", () => {
    for (const value of [5_400_000, "PT1H30M", {}, { hours: 1 }, null, undefined, intay()]) {
      expect(intay.isDuration(value)).toBe(false);
    }
  });

  test("型を絞り込む", () => {
    const value: unknown = intay.duration(90, "minutes");
    expect(intay.isDuration(value) ? value.asMinutes() : 0).toBe(90);
  });
});

describe("期間の format", () => {
  const d = intay.duration({ years: 1, months: 2, days: 3, hours: 4, minutes: 5, seconds: 6.789 });
  const long = intay.duration(37_065_906_789);

  test("省くと YYYY-MM-DDTHH:mm:ss", () => {
    expect(long.format()).toBe("0001-02-03T04:05:06");
    expect(intay.duration(90, "minutes").format()).toBe("0000-00-00T01:30:00");
    expect(intay.duration(0).format()).toBe("0000-00-00T00:00:00");
    expect(intay.duration(90, "minutes").format("")).toBe("0000-00-00T01:30:00");
  });

  test("各トークン", () => {
    expect(long.format("Y YY YYYY | M MM | D DD | H HH | m mm | s ss | SSS")).toBe(
      "1 01 0001 | 2 02 | 3 03 | 4 04 | 5 05 | 6 06 | 789",
    );
    expect(d.format("s")).toBe("6.789");
    expect(intay.duration(90, "minutes").format("HH:mm:ss")).toBe("01:30:00");
    expect(intay.duration(90, "minutes").format("H時間m分")).toBe("1時間30分");
    expect(intay.duration(1500).format("s.SSS")).toBe("1.500");
    expect(intay.duration(5).format("SSS")).toBe("005");
    expect(intay.duration(400, "days").format("Y[y] M[m] D[d] H[h]")).toBe("1y 1m 4d 14h");
  });

  test("[...] の中と、トークンでない文字は、そのまま出す", () => {
    expect(long.format("[H]H h T d dd A Z SS S")).toBe("H4 h T d dd A Z SS S");
    expect(long.format("YYYYY MMM DDD HHH")).toBe("00011 022 033 044");
    expect(long.format("[HH:mm] HH:mm")).toBe("HH:mm 04:05");
  });

  test("オブジェクトから作った期間は、書いた欄をそのまま出す。ない欄は 0", () => {
    expect(intay.duration({ minutes: 90 }).format("HH:mm")).toBe("00:90");
    expect(intay.duration({ hours: 1.5 }).format("HH:mm")).toBe("1.5:00");
    expect(intay.duration({ hours: 100 }).format("HH:mm:ss.SSS")).toBe("100:00:00.000");
    expect(intay.duration({ seconds: 1, milliseconds: 1500 }).format("s SSS")).toBe("1 1500");
  });

  test("D は、週を日に直して足す", () => {
    expect(intay.duration({ weeks: 2 }).format("D DD")).toBe("14 14");
    expect(intay.duration({ weeks: 1, days: 2 }).format("D")).toBe("9");
    expect(intay.duration(2, "weeks").format("D")).toBe("14");
  });

  test("負の長さは、各部分に - が付く", () => {
    expect(intay.duration(-90, "minutes").format("HH:mm")).toBe("-1:-30");
    expect(intay.duration(-90, "minutes").format("H:m")).toBe("-1:-30");
    expect(intay.duration(-5, "seconds").format("ss SSS")).toBe("-5 000");
  });

  test("不正な期間は Invalid Date", () => {
    expect(intay.duration(Number.NaN).format()).toBe("Invalid Date");
    expect(intay.duration(Number.NaN).format("HH:mm")).toBe("Invalid Date");
  });
});

describe("Day.js と同じ結果: format・add・subtract・as・get・toJSON", () => {
  const TEMPLATES = [
    undefined,
    "",
    "Y YY YYYY | M MM | D DD | H HH | m mm | s ss | SSS",
    "HH:mm:ss",
    "H時間m分s秒",
    "[H]H h T d dd A Z YYYYY MMM DDD HHH SS S",
    "D[d] H[h]",
  ];
  const NAMES = ["years", "months", "weeks", "days", "hours", "minutes", "seconds", "ms"] as const;
  const AMOUNTS = [0, 1, -1, 1500, 90 * MINUTE, 36 * HOUR, 45 * DAY, 400 * DAY, 1234.5678];

  test("数値から作った期間", () => {
    for (const ms of [...LENGTHS, ...LENGTHS.map((length) => -length)]) {
      const mine = intay.duration(ms);
      const theirs = dayjs.duration(ms);
      for (const template of TEMPLATES) {
        expect(mine.format(template), `${ms} ${template}`).toBe(theirs.format(template));
      }
      for (const name of NAMES) {
        expect(mine.as(name), `${ms} as ${name}`).toBe(theirs.as(name));
        expect(mine.get(name), `${ms} get ${name}`).toBe(theirs.get(name));
      }
      expect(mine.toJSON(), `${ms}`).toBe(theirs.toJSON());
      expect(mine.valueOf(), `${ms}`).toBe(theirs.valueOf());
      for (const amount of AMOUNTS) {
        const label = `${ms} ± ${amount}`;
        expect(partsOf(mine.add(amount)), label).toEqual(partsOf(theirs.add(amount)));
        expect(partsOf(mine.subtract(amount)), label).toEqual(partsOf(theirs.subtract(amount)));
        expect(mine.add(amount, "minutes").toISOString(), label).toBe(
          theirs.add(amount, "minutes").toISOString(),
        );
        expect(mine.subtract(intay.duration(amount)).asMilliseconds(), label).toBe(
          theirs.subtract(dayjs.duration(amount)).asMilliseconds(),
        );
        expect(mine.add({ hours: 1, minutes: 30 }).asMilliseconds(), label).toBe(
          theirs.add({ hours: 1, minutes: 30 }).asMilliseconds(),
        );
      }
    }
  });

  test("オブジェクトから作った期間（すべての欄を書いたもの）", () => {
    // Day.js は、書いていない欄を format で undefined と出す（BHV-10）。すべて書いたものだけを比べる
    const objects: DurationParts[] = [
      { years: 1, months: 2, days: 3, hours: 4, minutes: 5, seconds: 6, milliseconds: 7 },
      { years: 0, months: 0, days: 0, hours: 0, minutes: 90, seconds: 0, milliseconds: 0 },
      { years: 0, months: 14, days: 45, hours: 30, minutes: 0, seconds: 75, milliseconds: 5 },
      { years: -1, months: -2, days: -3, hours: -4, minutes: -5, seconds: -6, milliseconds: -7 },
    ];
    for (const object of objects) {
      const mine = intay.duration(object);
      const theirs = dayjs.duration(object);
      for (const template of TEMPLATES) {
        expect(mine.format(template), `${JSON.stringify(object)} ${template}`).toBe(
          theirs.format(template),
        );
      }
      for (const name of NAMES) expect(mine.get(name), name).toBe(theirs.get(name));
      expect(partsOf(mine.add(1, "day"))).toEqual(partsOf(theirs.add(1, "day")));
    }
  });
});
