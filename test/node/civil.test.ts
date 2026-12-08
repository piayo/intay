import { afterEach, describe, expect, test, vi } from "vitest";
import intay, { type Intay } from "../../src/index.js";

// 暦の計算を整数で行う近道（BHV-13）が、Temporal の手順と同じ結果になることを確かめる。
//
// 比べる相手は、Proxy に包んだインスタンス。Proxy は近道を通らず、いつも Temporal の手順を通る（API-3）。

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MAX = 8.64e15;
const ZONE = Temporal.Now.timeZoneId();

afterEach(() => {
  vi.restoreAllMocks();
});

/** いつも Temporal の手順を通るインスタンス。 */
const viaTemporal = (ms: number): Intay => new Proxy(intay(ms), {});

/** 1900 年から 2100 年までの、オフセットの切り替えの時点。多いときは、均等に 60 個を選ぶ。 */
const transitions = ((): number[] => {
  const all: number[] = [];
  let zdt = Temporal.Instant.fromEpochMilliseconds(Date.UTC(1900, 0, 1)).toZonedDateTimeISO(ZONE);
  for (;;) {
    const next = zdt.getTimeZoneTransition("next");
    if (next === null || next.epochMilliseconds > Date.UTC(2100, 0, 1)) break;
    all.push(next.epochMilliseconds);
    zdt = next;
  }
  const step = Math.max(1, Math.floor(all.length / 60));
  return all.filter((_, index) => index % step === 0);
})();

/** 切り替えの前後の時点。切り替えのちょうどの時点と、その前後 1 ミリ秒を先に置く。 */
const around = (transition: number): number[] => [
  transition,
  transition - 1,
  transition + 1,
  ...Array.from({ length: 101 }, (_, index) => transition + (index - 50) * HOUR + 1_234_567),
];

const FULL = "YYYY-MM-DDTHH:mm:ss.SSSZ d";
const BOUNDARY_UNITS = ["year", "month", "week", "day", "hour", "minute", "second"] as const;

/** 欄と書式。 */
const read = (d: Intay): string =>
  [
    d.format(FULL),
    d.year(),
    d.month(),
    d.date(),
    d.day(),
    d.hour(),
    d.minute(),
    d.second(),
    d.millisecond(),
  ].join("|");

/** 日以上の加算と、単位の最初・最後の時点。 */
const operate = (d: Intay): number[] => [
  d.add(1, "day").valueOf(),
  d.add(-1, "day").valueOf(),
  d.add(40, "day").valueOf(),
  d.add(1, "week").valueOf(),
  d.add(1, "month").valueOf(),
  d.add(-1, "month").valueOf(),
  d.add(7, "month").valueOf(),
  d.add(1, "year").valueOf(),
  d.subtract(4, "year").valueOf(),
  ...BOUNDARY_UNITS.map((unit) => d.startOf(unit).valueOf()),
  ...BOUNDARY_UNITS.map((unit) => d.endOf(unit).valueOf()),
];

describe("エポックミリ秒から、欄を整数で計算する", () => {
  test("切り替えの前後でも、Temporal の手順と同じ", () => {
    for (const transition of transitions) {
      for (const ms of around(transition)) {
        expect(read(intay(ms)), String(ms)).toBe(read(viaTemporal(ms)));
      }
    }
  });

  test("紀元前から 1 万年より先まで、Temporal の手順と同じ", () => {
    const start = Date.UTC(-5000, 0, 1);
    const end = Date.UTC(15000, 0, 1);
    // 997 日と少しずつ進める。月末・うるう日・年の変わり目を、ずれながら通る
    for (let ms = start; ms < end; ms += 997 * DAY + 3_723_004) {
      expect(read(intay(ms)), String(ms)).toBe(read(viaTemporal(ms)));
    }
  });

  test("うるう年の 2 月と、年の変わり目", () => {
    for (const year of [1600, 1900, 2000, 2023, 2024, 2100, -4, 0, 1]) {
      for (const [month, day] of [
        [1, 28],
        [1, 29],
        [2, 1],
        [11, 31],
        [0, 1],
      ] as const) {
        const date = new Date(0);
        date.setUTCFullYear(year, month, day);
        for (const ms of [date.getTime(), date.getTime() + 12 * HOUR, date.getTime() + DAY - 1]) {
          expect(read(intay(ms)), String(ms)).toBe(read(viaTemporal(ms)));
          expect(operate(intay(ms)), String(ms)).toEqual(operate(viaTemporal(ms)));
        }
      }
    }
  });
});

describe("日以上の加算と、単位の最初・最後の時点を、整数で計算する", () => {
  test("切り替えの前後でも、Temporal の手順と同じ", () => {
    for (const transition of transitions) {
      for (const ms of around(transition)) {
        expect(operate(intay(ms)), String(ms)).toEqual(operate(viaTemporal(ms)));
      }
    }
  });

  test("月末と、小数の量", () => {
    const d = intay("2026-01-31T10:20:30.123");
    const viaProxy = new Proxy(intay("2026-01-31T10:20:30.123"), {});
    for (const unit of ["day", "week", "month", "year"] as const) {
      for (const amount of [1, -1, 13, -25, 1.5, -1.5, 0.4, 2.6, 0, 1e7, -1e7, 1e17]) {
        const label = `${amount} ${unit}`;
        expect(d.add(amount, unit).valueOf(), label).toBe(viaProxy.add(amount, unit).valueOf());
        expect(d.subtract(amount, unit).valueOf(), label).toBe(
          viaProxy.subtract(amount, unit).valueOf(),
        );
      }
    }
    expect(d.add(1, "month").format("YYYY-MM-DD")).toBe("2026-02-28");
  });

  test("うるう年の 2 月 29 日へ、月と年を足す", () => {
    const cases: [string, number, "month" | "year", string][] = [
      ["2000-01-31", 1, "month", "2000-02-29"],
      ["2024-01-31", 1, "month", "2024-02-29"],
      ["1900-01-31", 1, "month", "1900-02-28"],
      ["2100-01-31", 1, "month", "2100-02-28"],
      ["2023-01-31", 1, "month", "2023-02-28"],
      ["2000-03-31", -1, "month", "2000-02-29"],
      ["2024-02-29", 1, "year", "2025-02-28"],
      ["2024-02-29", 4, "year", "2028-02-29"],
      ["2024-02-29", -24, "year", "2000-02-29"],
      ["2024-02-29", 76, "year", "2100-02-28"],
      ["2024-02-29", -424, "year", "1600-02-29"],
      ["2024-12-31", 2, "month", "2025-02-28"],
      ["2023-12-31", 2, "month", "2024-02-29"],
    ];
    for (const [from, amount, unit, expected] of cases) {
      const label = `${from} + ${amount} ${unit}`;
      const d = intay(`${from}T12:34:56.789`);
      expect(d.add(amount, unit).format("YYYY-MM-DD HH:mm:ss.SSS"), label).toBe(
        `${expected} 12:34:56.789`,
      );
      expect(d.add(amount, unit).valueOf(), label).toBe(
        viaTemporal(d.valueOf()).add(amount, unit).valueOf(),
      );
    }
  });

  test("表せる範囲の端の近くでも、Temporal の手順と同じ", () => {
    for (const ms of [-MAX, -MAX + DAY, -MAX + 200 * DAY, MAX - 200 * DAY, MAX - DAY, MAX]) {
      expect(read(intay(ms)), String(ms)).toBe(read(viaTemporal(ms)));
      expect(operate(intay(ms)), String(ms)).toEqual(operate(viaTemporal(ms)));
    }
    // 端より内側から、端をまたぐ
    for (const ms of [-MAX + 500 * DAY, MAX - 500 * DAY]) {
      for (const amount of [-2, 2]) {
        expect(intay(ms).add(amount, "year").valueOf()).toBe(
          viaTemporal(ms).add(amount, "year").valueOf(),
        );
      }
    }
  });
});

describe("欄の設定を、整数で計算する", () => {
  const FIELDS = [
    "year",
    "month",
    "date",
    "day",
    "hour",
    "minute",
    "second",
    "millisecond",
  ] as const;
  // 範囲内の値、範囲外の値（繰り上げ・繰り下げ）、小数
  const VALUES = [
    0, 1, 5, 11, 12, 13, 28, 31, 32, 59, 60, 999, 1000, 2024, 2025, -1, -13, 2.7, -2.7,
  ];

  /** どの欄も、どの値にもする。 */
  const setAll = (d: Intay): number[] =>
    FIELDS.flatMap((field) => VALUES.map((value) => d.set(field, value).valueOf()));

  test("切り替えの前後でも、Temporal の手順と同じ", () => {
    for (const transition of transitions) {
      for (const ms of around(transition).filter((_, index) => index % 4 === 0)) {
        expect(setAll(intay(ms)), String(ms)).toEqual(setAll(viaTemporal(ms)));
      }
    }
  });

  test("月末・うるう日・年の変わり目でも、Temporal の手順と同じ", () => {
    for (const text of [
      "2026-01-31T10:20:30.123",
      "2024-02-29T23:59:59.999",
      "2023-12-31T00:00:00.000",
      "2026-03-01T12:00:00.000",
      "0099-07-15T06:07:08.009",
    ]) {
      const ms = intay(text).valueOf();
      expect(setAll(intay(ms)), text).toEqual(setAll(viaTemporal(ms)));
    }
  });

  test("決まった結果", () => {
    const d = intay("2024-02-29T10:20:30.123");
    const FORMAT = "YYYY-MM-DD HH:mm:ss.SSS";
    expect(d.set("year", 2025).format(FORMAT)).toBe("2025-02-28 10:20:30.123");
    expect(d.set("year", 2028).format(FORMAT)).toBe("2028-02-29 10:20:30.123");
    expect(d.set("month", 0).format(FORMAT)).toBe("2024-01-29 10:20:30.123");
    expect(d.set("month", 12).format(FORMAT)).toBe("2025-01-29 10:20:30.123");
    expect(intay("2026-01-31").set("month", 1).format(FORMAT)).toBe("2026-02-28 00:00:00.000");
    expect(d.set("date", 0).format(FORMAT)).toBe("2024-01-31 10:20:30.123");
    expect(d.set("date", 31).format(FORMAT)).toBe("2024-03-02 10:20:30.123");
    // 2024-02-29 は木曜
    expect(d.set("day", 0).format(FORMAT)).toBe("2024-02-25 10:20:30.123");
    expect(d.set("day", 7).format(FORMAT)).toBe("2024-03-03 10:20:30.123");
    expect(d.set("hour", 25).format(FORMAT)).toBe("2024-03-01 01:20:30.123");
    expect(d.set("minute", -1).format(FORMAT)).toBe("2024-02-29 09:59:30.123");
    expect(d.set("second", 61).format(FORMAT)).toBe("2024-02-29 10:21:01.123");
    expect(d.set("millisecond", 1000).format(FORMAT)).toBe("2024-02-29 10:20:31.000");
    expect(d.month(5).date(15).hour(0).format(FORMAT)).toBe("2024-06-15 00:20:30.123");
  });

  test("表せない値と、数でない値", () => {
    const d = intay("2026-12-04T10:20:30");
    for (const field of FIELDS) {
      for (const value of [1e9, -1e9, 1e17, -1e17, Number.NaN, Infinity]) {
        const label = `${field} ${value}`;
        const expected = viaTemporal(d.valueOf()).set(field, value);
        expect(d.set(field, value).isValid(), label).toBe(expected.isValid());
        expect(d.set(field, value).valueOf(), label).toBe(expected.valueOf());
      }
    }
  });
});

describe("文字列から、エポックミリ秒を整数で計算する", () => {
  /** 切り替えの前後の、時計の時刻。存在しない時刻と、重複する時刻を含む。 */
  const wallTimes = (transition: number): Temporal.PlainDateTime[] => {
    const before = Temporal.Instant.fromEpochMilliseconds(transition - 1)
      .toZonedDateTimeISO(ZONE)
      .toPlainDateTime()
      .with({ second: 0, millisecond: 0 });
    return Array.from({ length: 241 }, (_, index) => before.add({ minutes: (index - 120) * 30 }));
  };

  test("切り替えの前後でも、Temporal と同じ時点になる", () => {
    for (const transition of transitions) {
      for (const wall of wallTimes(transition)) {
        const text = wall.toString({ smallestUnit: "second" });
        const expected = wall.toZonedDateTime(ZONE).epochMilliseconds;
        expect(intay(text).valueOf(), text).toBe(expected);
      }
    }
  });

  test("書式を指定した解析も、Temporal と同じ時点になる", () => {
    for (const transition of transitions) {
      for (const wall of wallTimes(transition)) {
        const text = wall.toString({ smallestUnit: "second" }).replace("T", " ");
        const expected = wall.toZonedDateTime(ZONE).epochMilliseconds;
        expect(intay(text, "YYYY-MM-DD HH:mm:ss").valueOf(), text).toBe(expected);
        // 存在しない時刻は、ずらした先の時刻が入力と合わないので、厳密には読めない
        const strict = intay(text, "YYYY-MM-DD HH:mm:ss", true);
        const exists = wall.toZonedDateTime(ZONE).toPlainDateTime().equals(wall);
        expect(strict.isValid(), text).toBe(exists);
        if (exists) expect(strict.valueOf(), text).toBe(expected);
      }
    }
  });

  test("よくある形は、ほかの形で書いた同じ日時と、同じ時点になる", () => {
    // 区切りが / の形は、正規表現で読む
    const cases: [string, string][] = [
      ["2026-12-04", "2026/12/04"],
      ["2026-12-04T10:20", "2026/12/04T10:20"],
      ["2026-12-04 10:20", "2026/12/04 10:20"],
      ["2026-12-04T10:20:30", "2026/12/04T10:20:30"],
      ["2026-12-04 10:20:30", "2026/12/04 10:20:30"],
      ["2026-12-04T10:20:30.123", "2026/12/04T10:20:30.123"],
      ["2026-12-04T10:20:30.007", "2026/12/04T10:20:30.007"],
      ["0099-01-02T03:04:05.060", "0099/01/02T03:04:05.060"],
      ["9999-12-31T23:59:59.999", "9999/12/31T23:59:59.999"],
      // 範囲外の値は、繰り上げる
      ["2026-13-45T25:61:61.999", "2026/13/45T25:61:61.999"],
      ["2026-00-00T00:00:00.000", "2026/00/00T00:00:00.000"],
      ["2026-02-30", "2026/02/30"],
      ["2026-12-04T24:00", "2026/12/04T24:00"],
    ];
    for (const [common, other] of cases) {
      expect(intay(common).isValid(), common).toBe(true);
      expect(intay(common).valueOf(), common).toBe(intay(other).valueOf());
    }
    expect(intay("2026-12-04T10:20:30.123").format(FULL)).toBe(
      viaTemporal(intay("2026/12/04T10:20:30.123").valueOf()).format(FULL),
    );
    expect(intay("2026-12-04 10:20:30.123").millisecond()).toBe(123);
    expect(intay("2026-12-04T10:20:30.007").millisecond()).toBe(7);
    // 分のあとの小数点は、ミリ秒として読む。正規表現に回る
    expect(intay("2026-12-04T10:20.30").format("HH:mm:ss.SSS")).toBe("10:20:00.300");
  });

  test("よくある形に似ていても、数字でない文字があれば読まない", () => {
    for (const text of [
      "2026-1x-04",
      "202x-12-04",
      "2026-12-0x",
      "2026-12-04Tx0:20",
      "2026-12-04T10:2x",
      "2026-12-04T10:20:3x",
      "2026-12-04T10:20:30.1x3",
      "2026-12-04T10:20:30.12x",
      "2026-12-04T10:20:30.x23",
      "2026-12-04X10:20:30",
      "2026-12-04T10-20-30",
      "2026-12-04T10:20:30,123",
      " 026-12-04",
      "+026-12-04",
      "2026-12-04T10:20:30.-12",
    ]) {
      expect(intay(text).isValid(), text).toBe(false);
    }
  });

  test("年がない書式は、今日の日付から補う", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 10, 0, 0));
    expect(intay("08:30", "HH:mm").format("YYYY-MM-DD HH:mm")).toBe("2026-12-04 08:30");
    expect(intay("03-15", "MM-DD").format("YYYY-MM-DD HH:mm")).toBe("2026-03-15 00:00");
    expect(intay("2024 08:30", "YYYY HH:mm").format("YYYY-MM-DD HH:mm")).toBe("2024-01-01 08:30");
    vi.useRealTimers();
  });

  test("同じ書式をくり返し使っても、読み方は変わらない", () => {
    for (let count = 0; count < 3; count += 1) {
      expect(intay("2026/12/04", "YYYY/MM/DD").format("YYYY-MM-DD")).toBe("2026-12-04");
      expect(intay("04.12.2026", "DD.MM.YYYY").format("YYYY-MM-DD")).toBe("2026-12-04");
    }
    // 控える数の上限を超えても、読める
    for (let count = 0; count < 150; count += 1) {
      const template = `[${count}] YYYY-MM-DD`;
      expect(intay(`${count} 2026-12-04`, template).format("YYYY-MM-DD"), template).toBe(
        "2026-12-04",
      );
    }
    expect(() => intay("2026", "YYYY Q")).toThrow(TypeError);
    expect(() => intay("2026", "YYYY Q")).toThrow(TypeError);
  });
});

describe("オフセット付きの文字列から、エポックミリ秒を整数で計算する", () => {
  /** Temporal で読んだ時点。読めなければ `NaN`。 */
  const viaInstant = (text: string): number => {
    try {
      return Temporal.Instant.from(text).epochMilliseconds;
    } catch {
      return Number.NaN;
    }
  };

  const OFFSETS = [
    "Z",
    "+00:00",
    "+09:00",
    "-05:00",
    "+05:45",
    "-03:30",
    "+14:00",
    "-12:00",
    "+23:59",
    "-23:59",
    "-00:01",
  ];

  test("よくある形は、Temporal で読むのと同じ時点になる", () => {
    const stamps = [
      "0000-01-01T00:00:00",
      "0001-03-01T12:34:56",
      "1600-02-29T23:59:59",
      "1900-02-28T23:59:59",
      "1969-12-31T23:59:59",
      "1970-01-01T00:00:00",
      "2000-02-29T00:00:00",
      "2024-02-29T12:00:00",
      "2026-12-04T10:20:30",
      "2100-03-01T00:00:00",
      "9999-12-31T23:59:59",
    ];
    for (const stamp of stamps) {
      for (const fraction of ["", ".000", ".007", ".120", ".999"]) {
        for (const offset of OFFSETS) {
          const text = `${stamp}${fraction}${offset}`;
          const expected = viaInstant(text);
          expect(expected, text).not.toBeNaN();
          expect(intay(text).valueOf(), text).toBe(expected);
        }
      }
    }
    expect(intay("2026-12-04T10:20:30+09:00").toISOString()).toBe("2026-12-04T01:20:30.000Z");
    expect(intay("2026-12-04T01:20:30.123Z").toISOString()).toBe("2026-12-04T01:20:30.123Z");
    expect(Object.is(intay("1970-01-01T00:00:00Z").valueOf(), 0)).toBe(true);
    expect(Object.is(intay("1970-01-01T00:00:00+00:00").valueOf(), 0)).toBe(true);
  });

  test("年月日時分秒を 1 つずつ進めても、Temporal で読むのと同じ時点になる", () => {
    // 1 日と少しずつ進める。toISOString の形と、オフセットを付け替えた形で読む
    for (let ms = Date.UTC(1999, 11, 1); ms < Date.UTC(2001, 2, 5); ms += 86_400_000 + 3_723_004) {
      const iso = new Date(ms).toISOString();
      expect(intay(iso).valueOf(), iso).toBe(ms);
      const shifted = iso.replace("Z", "-03:30");
      expect(intay(shifted).valueOf(), shifted).toBe(viaInstant(shifted));
    }
  });

  test("よくある形に似た文字列も、Temporal で読むのと同じ結果になる", () => {
    for (const text of [
      // 範囲外の値
      "2026-13-04T10:20:30Z",
      "2026-02-30T10:20:30Z",
      "2026-00-10T10:20:30Z",
      "2026-12-00T10:20:30Z",
      "2026-12-04T24:00:00Z",
      "2026-12-04T10:60:00Z",
      "2026-12-04T10:20:60Z",
      "2026-12-04T10:20:30+24:00",
      "2026-12-04T10:20:30+09:60",
      "2026-12-04T10:20:30-00:00",
      // 形が少し違う
      "2026-12-04T10:20:30z",
      "2026-12-04t10:20:30Z",
      "2026-12-04 10:20:30Z",
      "2026-12-04 10:20:30+09:00",
      "2026-12-04T10:20:30+0900",
      "2026-12-04T10:20:30+09",
      "2026-12-04T10:20Z",
      "2026-12-04T10:20:30.1Z",
      "2026-12-04T10:20:30.12Z",
      "2026-12-04T10:20:30.1234Z",
      "2026-12-04T10:20:30.123456789+09:00",
      "2026-12-04T10:20:30,123Z",
      "2026-12-04T10:20:30.123+09:00[Asia/Tokyo]",
      // 数字でない文字
      "2026-12-04T10:20:3xZ",
      "2026-12-04T10:20:30.12xZ",
      "2026-12-04T10:20:30+0x:00",
      "2026-12-04T10:20:30+09:0x",
      "2026-12-04T10:20:30+09-00",
      "2026-12-04T10:20:30 09:00",
      "2026-12-04T10:20:30X",
      "2026-12-04T10:20:30.123X",
      "x026-12-04T10:20:30Z",
    ]) {
      const expected = viaInstant(text);
      const actual = intay(text);
      expect(actual.isValid(), text).toBe(!Number.isNaN(expected));
      if (actual.isValid()) expect(actual.valueOf(), text).toBe(expected);
    }
  });

  test("オフセットなしの変わった形は、今までどおり読む", () => {
    const FORMAT = "YYYY-MM-DD HH:mm:ss.SSS";
    // - は、年のあとと月のあとにだけ置ける
    expect(intay("2026-12:30").format(FORMAT)).toBe("2026-12-01 00:30:00.000");
    expect(intay("2026/1-12:30").format(FORMAT)).toBe("2026-01-12 00:30:00.000");
    expect(intay("20261204").format(FORMAT)).toBe("2026-12-04 00:00:00.000");
    expect(intay("2026-12-04t10:20").format(FORMAT)).toBe("2026-12-04 10:20:00.000");
    expect(intay("2026-12-04T10:20:30.12345").format(FORMAT)).toBe("2026-12-04 10:20:30.123");
    expect(intay("2026-12-04T10:20:30.1").format(FORMAT)).toBe("2026-12-04 10:20:30.100");
    expect(intay("2026-12-04T10:20:30.1234").format(FORMAT)).toBe("2026-12-04 10:20:30.123");
    expect(intay("2026-12-04T10:20:30.123456789").format(FORMAT)).toBe("2026-12-04 10:20:30.123");
    expect(intay("2026-1-2").format(FORMAT)).toBe("2026-01-02 00:00:00.000");
    expect(intay("2026-12-04-10").isValid()).toBe(false);
  });

  test("よくある形は、Temporal を呼ばずに読む", () => {
    const from = vi.spyOn(Temporal.Instant, "from");
    intay("2026-12-04T01:20:30Z");
    intay("2026-12-04T01:20:30.123Z");
    intay("2026-12-04T10:20:30+09:00");
    intay("2026-12-04T10:20:30.123-05:00");
    expect(from).not.toHaveBeenCalled();
    intay("2026-12-04T10:20:30.1234Z");
    expect(from).toHaveBeenCalledTimes(1);
  });
});

describe("オフセットが変わらない区間の控え", () => {
  test("控えの上限を超える数の区間を使っても、Temporal の手順と同じ", () => {
    // 1000 年ぶんを、進んだり戻ったりしながら通る。夏時間のある地域では、区間が上限より多くなる
    let seed = 20261208;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const start = Date.UTC(1800, 0, 1);
    const length = Date.UTC(2800, 0, 1) - start;
    for (let count = 0; count < 4000; count += 1) {
      const ms = start + Math.floor(random() * length);
      expect(intay(ms).format(FULL), String(ms)).toBe(viaTemporal(ms).format(FULL));
      if (count % 16 === 0) {
        expect(intay(ms).add(1, "month").valueOf(), String(ms)).toBe(
          viaTemporal(ms).add(1, "month").valueOf(),
        );
      }
    }
  });
});

describe("整数の計算で済むときは、Temporal の日時を作らない", () => {
  test("文字列を読み、足して、単位の端にして、書式にする", () => {
    // 区間を控えさせる
    intay("2026-12-04T10:20:30").format();
    const fromInstant = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");
    const fromPlain = vi.spyOn(Temporal.PlainDateTime.prototype, "toZonedDateTime");

    const d = intay("2026-12-04T10:20:30");
    expect(d.add(1, "month").startOf("day").format("YYYY-MM-DD HH:mm")).toBe("2027-01-04 00:00");
    expect(d.endOf("month").format("YYYY-MM-DD HH:mm:ss.SSS")).toBe("2026-12-31 23:59:59.999");
    expect(d.subtract(3, "day").day()).toBe(2);
    expect(d.isSame("2026-12-04T23:00", "day")).toBe(true);
    expect(d.isBefore(intay("2026-12-05", "YYYY-MM-DD", true), "day")).toBe(true);
    expect(d.hour() + d.minute() + d.second()).toBe(60);

    expect(fromInstant).not.toHaveBeenCalled();
    expect(fromPlain).not.toHaveBeenCalled();
  });

  test("欄を設定する", () => {
    // 行き先の区間も控えさせる
    for (const text of ["2026-12-04", "2026-06-15", "2027-12-04"]) intay(text).format();
    const fromInstant = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");
    const fromPlain = vi.spyOn(Temporal.PlainDateTime.prototype, "toZonedDateTime");

    const d = intay("2026-12-04T10:20:30");
    expect(d.set("month", 5).date(1).hour(0).minute(0).format("YYYY-MM-DD HH:mm:ss")).toBe(
      "2026-06-01 00:00:30",
    );
    expect(d.year(2027).day(0).second(5).millisecond(6).valueOf()).toBe(
      intay("2027-11-28T10:20:05.006").valueOf(),
    );

    expect(fromInstant).not.toHaveBeenCalled();
    expect(fromPlain).not.toHaveBeenCalled();
  });

  test("控えた区間は、行き来しても調べ直さない", () => {
    // 年を前後しながら読む。夏時間のある地域では、どれも別の区間になる
    const instants = [2030, 1990, 2010, 1980, 2020, 2000, 1995, 2025].flatMap((year) => [
      Date.UTC(year, 0, 15),
      Date.UTC(year, 6, 15),
    ]);
    const expected = instants.map((ms) => viaTemporal(ms).format(FULL));
    for (const ms of instants) intay(ms).format();
    const fromInstant = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");

    const actual = instants.toReversed().map((ms) => intay(ms).format(FULL));

    expect(actual).toEqual(expected.toReversed());
    expect(fromInstant).not.toHaveBeenCalled();
  });

  test("Proxy に包んだインスタンスは、Temporal の手順を通る", () => {
    const d = viaTemporal(Date.UTC(2026, 11, 4));
    const fromInstant = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");
    d.add(1, "day").format();
    d.year();
    expect(fromInstant).toHaveBeenCalled();
  });
});
