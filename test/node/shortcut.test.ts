import { afterEach, describe, expect, test, vi } from "vitest";
import intay, { type Intay } from "../../src/index.js";

// Temporal の操作を減らす近道（BHV-12）。結果が、近道を通らない手順と同じことを確かめる

const MS = Date.UTC(2026, 11, 4, 6, 7, 9, 123);
const HOUR = 3_600_000;
const MAX = 8.64e15;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("日時のオブジェクトを、要るときに作る", () => {
  test("エポックミリ秒だけで決まる操作は、Temporal の日時を作らない", () => {
    const made = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");
    const d = intay(MS);
    const later = intay(new Date(MS + HOUR));

    expect(d.isValid()).toBe(true);
    expect(d.valueOf()).toBe(MS);
    expect(d.unix()).toBe(Math.floor(MS / 1000));
    expect(d.toDate().getTime()).toBe(MS);
    expect(d.toISOString()).toBe("2026-12-04T06:07:09.123Z");
    expect(d.toJSON()).toBe("2026-12-04T06:07:09.123Z");
    expect(d.isBefore(later)).toBe(true);
    expect(d.isSame(MS)).toBe(true);
    expect(d.isAfter(new Date(MS - 1))).toBe(true);
    expect(later.diff(d, "minute")).toBe(60);
    expect(later.diff(MS)).toBe(HOUR);
    expect(d.add(90, "minute").valueOf()).toBe(MS + 1.5 * HOUR);
    expect(d.subtract(1, "hour").clone().locale("en").valueOf()).toBe(MS - HOUR);
    expect(intay().isValid()).toBe(true);

    expect(made).not.toHaveBeenCalled();
  });

  test("Temporal の手順を通るときは、欄を読むときに 1 度だけ作って、控える", () => {
    // 表せる範囲の端の近くは、整数の計算（BHV-13）を通らない
    const d = intay(MAX - HOUR);
    const made = vi.spyOn(Temporal.Instant, "fromEpochMilliseconds");

    d.year();
    d.month();
    d.day();
    d.format("YYYY-MM-DD HH:mm:ss");
    d.isSame(d, "day");

    expect(made).toHaveBeenCalledTimes(1);
  });

  test("あとから作っても、文字列から作った日時と同じ", () => {
    const fromNumber = intay(MS);
    const fromText = intay(intay(MS).format("YYYY-MM-DDTHH:mm:ss.SSS"));
    expect(fromText.valueOf()).toBe(MS);
    expect(fromNumber.format("YYYY-MM-DDTHH:mm:ss.SSSZ dddd")).toBe(
      fromText.format("YYYY-MM-DDTHH:mm:ss.SSSZ dddd"),
    );
    expect(fromNumber.clone().hour()).toBe(fromText.hour());
    expect(fromNumber.locale("en").format("MMMM")).toBe("December");
  });

  test("表せる範囲の端", () => {
    expect(intay(MAX).valueOf()).toBe(MAX);
    expect(intay(-MAX).valueOf()).toBe(-MAX);
    expect(intay(MAX).add(1, "millisecond").isValid()).toBe(false);
    expect(intay(-MAX).subtract(1, "second").isValid()).toBe(false);
    expect(intay(MAX).subtract(1, "hour").valueOf()).toBe(MAX - HOUR);
    expect(intay(MAX).diff(-MAX, "hour")).toBe((2 * MAX) / HOUR);
  });

  test("-0 は返さない", () => {
    expect(Object.is(intay(-0.5).valueOf(), 0)).toBe(true);
    expect(Object.is(intay(-0).valueOf(), 0)).toBe(true);
    expect(Object.is(intay(1).subtract(1, "millisecond").valueOf(), 0)).toBe(true);
  });

  test("不正な日時と、数でない量", () => {
    const invalid = intay(Number.NaN);
    expect(invalid.add(1, "hour").isValid()).toBe(false);
    expect(invalid.diff(MS, "hour")).toBeNaN();
    expect(intay(MS).diff(invalid, "second")).toBeNaN();
    expect(intay(MS).isSame(invalid)).toBe(false);
    expect(intay(MS).add(Number.NaN, "hour").isValid()).toBe(false);
    expect(intay(MS).add(Infinity, "minute").isValid()).toBe(false);
    expect(invalid.toJSON()).toBeNull();
    expect(() => invalid.toISOString()).toThrow(RangeError);
  });
});

describe("toISOString を Date で作る", () => {
  test("Temporal の Instant をミリ秒まで出した形と同じ", () => {
    const values = [
      0,
      -1,
      MS,
      MAX,
      -MAX,
      new Date("0000-01-01T00:00:00Z").getTime(),
      new Date("0000-01-01T00:00:00Z").getTime() - 1,
      new Date("9999-12-31T23:59:59.999Z").getTime(),
      new Date("9999-12-31T23:59:59.999Z").getTime() + 1,
    ];
    for (const ms of values) {
      const expected = Temporal.Instant.fromEpochMilliseconds(ms).toString({
        smallestUnit: "millisecond",
      });
      expect(intay(ms).toISOString(), String(ms)).toBe(expected);
    }
  });
});

describe("日・月・年の比較を、日付の整数で行う", () => {
  const inputs = [
    "2026-12-04T10:00",
    "2026-12-04T23:59:59.999",
    "2026-12-05T00:00",
    "2026-11-30T12:00",
    "2026-12-31T23:59:59.999",
    "2027-01-01T00:00",
    "2024-02-29T12:00",
    "1970-01-01T00:00",
    "1969-12-31T23:59:59",
    "0099-03-01T00:00",
    Date.UTC(-100, 5, 15),
    Date.UTC(20000, 0, 1),
    MAX,
  ];
  const UNITS = ["day", "date", "month", "year"] as const;

  test("両方を startOf してから比べるのと同じ", () => {
    for (const unit of UNITS) {
      for (const left of inputs) {
        for (const right of inputs) {
          const a = intay(left);
          const b = intay(right);
          const order = Math.sign(a.startOf(unit).valueOf() - b.startOf(unit).valueOf());
          const label = `${String(left)} / ${String(right)} / ${unit}`;
          expect(a.isBefore(b, unit), label).toBe(order < 0);
          expect(a.isSame(b, unit), label).toBe(order === 0);
          expect(a.isAfter(b, unit), label).toBe(order > 0);
          expect(a.isSameOrBefore(b, unit), label).toBe(order <= 0);
          expect(a.isSameOrAfter(b, unit), label).toBe(order >= 0);
        }
      }
    }
  });

  test("相手がインスタンスでなくても同じ", () => {
    const a = intay("2026-12-04T10:00");
    for (const unit of UNITS) {
      for (const input of inputs) {
        const b = intay(input);
        const expected = a.isBefore(b, unit);
        expect(a.isBefore(b.valueOf(), unit), `${String(input)} / ${unit}`).toBe(expected);
        expect(a.isBefore(b.toDate(), unit), `${String(input)} / ${unit}`).toBe(expected);
      }
    }
  });

  test("欄を読む前でも、読んだあとでも同じ", () => {
    const a = intay(MS);
    const b = intay(MS + 24 * HOUR);
    const before = [a.isSame(b, "day"), a.isSame(b, "month"), a.isBefore(b, "day")];
    a.format();
    b.year();
    expect([a.isSame(b, "day"), a.isSame(b, "month"), a.isBefore(b, "day")]).toEqual(before);
    expect(before).toEqual([false, true, true]);
  });
});

describe("インスタンスのタイムゾーンは 1 つに決まり、途中で変わらない", () => {
  const TOKYO = "Asia/Tokyo";
  const NEW_YORK = "America/New_York";
  const DAY = 24 * HOUR;

  /** 実行中にタイムゾーンが変わったことにする。 */
  const switchTo = (zone: string) => vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue(zone);

  const zonedIn = (ms: number, zone: string): Temporal.ZonedDateTime =>
    Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);

  /** `ms` を `zone` で読んだときの、既定の書式の文字列。 */
  const textIn = (ms: number, zone: string): string =>
    zonedIn(ms, zone).toString({ timeZoneName: "never", smallestUnit: "second" });

  /** タイムゾーンを決める読み方。整数の計算を通るものと、Temporal の手順を通るものがある。 */
  const READS: readonly [string, (d: Intay) => unknown][] = [
    ["year", (d) => d.year()],
    ["format", (d) => d.format()],
    ["isSame day", (d) => d.isSame(MS, "day")],
    ["diff day", (d) => d.diff(MS, "day")],
    ["diff month", (d) => d.diff(MS, "month")],
    ["daysInMonth", (d) => d.daysInMonth()],
    ["startOf", (d) => d.startOf("day")],
    ["fromNow", (d) => d.fromNow()],
  ];

  test("どの読み方で決まっても、ほかの読み方も同じタイムゾーンで読む", () => {
    const offset = (zone: string) => zonedIn(MS, zone).offsetNanoseconds / 1e6;
    for (const [name, read] of READS) {
      switchTo(TOKYO);
      const d = intay(MS);
      read(d);
      switchTo(NEW_YORK);
      // 切り替えたあとに作った日時は、新しいタイムゾーンで読む
      const other = intay(MS);

      expect(d.format(), name).toBe(textIn(MS, TOKYO));
      expect(d.hour(), name).toBe(zonedIn(MS, TOKYO).hour);
      expect(d.daysInMonth(), name).toBe(zonedIn(MS, TOKYO).daysInMonth);
      expect(d.startOf("year").format(), name).toBe("2026-01-01T00:00:00+09:00");
      expect(d.endOf("month").format("YYYY-MM-DD HH:mm Z"), name).toBe("2026-12-31 23:59 +09:00");
      // 同じ時点でも、時計の時刻はタイムゾーンの差だけずれる
      expect(d.diff(other, "day", true), name).toBe((offset(TOKYO) - offset(NEW_YORK)) / DAY);
      expect(other.format(), name).toBe(textIn(MS, NEW_YORK));
    }
  });

  test("数値から作って、まだ読んでいない日時は、初めて読むときのタイムゾーンで読む", () => {
    switchTo(TOKYO);
    const fromNumber = intay(MS);
    const fromDate = intay(new Date(MS));
    const added = intay(MS).add(1, "hour");
    switchTo(NEW_YORK);

    expect(fromNumber.format()).toBe(textIn(MS, NEW_YORK));
    expect(fromDate.format()).toBe(textIn(MS, NEW_YORK));
    expect(added.format()).toBe(textIn(MS + HOUR, NEW_YORK));
  });

  test("文字列から作った日時は、生成のときのタイムゾーンで読む", () => {
    const inputs: readonly (readonly [text: string, format?: string])[] = [
      ["2026-12-04T10:20:30Z"],
      ["2026-12-04T10:20:30.123Z"],
      ["2026-12-04T10:20:30+09:00"],
      ["2026-12-04T10:20:30.123-05:00"],
      ["20261204T102030+0900"],
      ["2026-12-04T10:20:30"],
      ["2026-12-04 10:20"],
      ["2026-12-04"],
      ["2026/12/4"],
      ["2026-13-01"],
      ["04/12/2026 10:20", "DD/MM/YYYY HH:mm"],
      ["10:20", "HH:mm"],
    ];
    for (const [text, format] of inputs) {
      switchTo(TOKYO);
      const d = intay(text, format);
      switchTo(NEW_YORK);
      expect(d.format(), text).toBe(textIn(d.valueOf(), TOKYO));
      expect(d.hour(), text).toBe(zonedIn(d.valueOf(), TOKYO).hour);
    }
    // オフセットのない文字列は、生成のときのタイムゾーンの時刻として読む
    switchTo(TOKYO);
    const local = intay("2026-12-04T10:20:30");
    const parsed = intay("04/12/2026 10:20", "DD/MM/YYYY HH:mm", true);
    switchTo(NEW_YORK);
    expect(local.format()).toBe("2026-12-04T10:20:30+09:00");
    expect(parsed.format()).toBe("2026-12-04T10:20:00+09:00");
  });

  const DERIVES: readonly [string, (d: Intay) => Intay][] = [
    ["add day", (d) => d.add(1, "day")],
    ["add week", (d) => d.add(2, "week")],
    ["add month", (d) => d.add(1, "month")],
    ["add year", (d) => d.subtract(1, "year")],
    ["add hour", (d) => d.add(1, "hour")],
    ["add millisecond", (d) => d.subtract(1)],
    ["add duration", (d) => d.add(intay.duration({ months: 1, hours: 2 }))],
    ["set month", (d) => d.set("month", 5)],
    ["set hour", (d) => d.hour(3)],
    ["startOf day", (d) => d.startOf("day")],
    ["startOf hour", (d) => d.startOf("hour")],
    ["endOf month", (d) => d.endOf("month")],
    ["clone", (d) => d.clone()],
    ["locale", (d) => d.locale("en")],
    ["intay()", (d) => intay(d)],
    ["続けて", (d) => d.add(1, "hour").startOf("month").clone().add(1, "minute")],
  ];

  /** タイムゾーンが決まった日時の作り方。 */
  const MAKES: readonly [string, () => Intay][] = [
    ["文字列", () => intay("2026-12-04T10:20:30")],
    ["オフセット付きの文字列", () => intay("2026-12-04T10:20:30.000Z")],
    [
      "数値を読んだあと",
      () => {
        const d = intay(MS);
        d.year();
        return d;
      },
    ],
    [
      "数値を Temporal の手順で読んだあと",
      () => {
        const d = intay(MS);
        d.diff(MS, "month");
        return d;
      },
    ],
  ];

  test("決まったタイムゾーンは、そこから作った日時に引き継ぐ", () => {
    for (const [makeName, make] of MAKES) {
      for (const [name, derive] of DERIVES) {
        switchTo(TOKYO);
        const made = derive(make());
        switchTo(NEW_YORK);
        expect(made.format(), `${makeName} / ${name}`).toBe(textIn(made.valueOf(), TOKYO));
      }
    }
  });

  test("切り替えたあとの計算も、インスタンスのタイムゾーンで行う", () => {
    // ニューヨークは、2026-03-08 に夏時間が始まる。この日は 23 時間
    const text = "2026-03-07T12:00:00";
    const start = Temporal.PlainDateTime.from(text).toZonedDateTime(NEW_YORK);
    for (const [name, warm] of [
      ["読む前", () => {}],
      ["読んだあと", (d: Intay) => d.year()],
    ] as const) {
      switchTo(NEW_YORK);
      const d = intay(text);
      warm(d);
      switchTo(TOKYO);

      const nextDay = d.add(1, "day");
      expect(nextDay.valueOf(), name).toBe(start.add({ days: 1 }).epochMilliseconds);
      expect(nextDay.valueOf() - d.valueOf(), name).toBe(23 * HOUR);
      expect(nextDay.format(), name).toBe("2026-03-08T12:00:00-04:00");
      expect(d.endOf("day").valueOf() - d.startOf("day").valueOf(), name).toBe(DAY - 1);
      expect(nextDay.endOf("day").valueOf() - nextDay.startOf("day").valueOf(), name).toBe(
        23 * HOUR - 1,
      );
      expect(d.set("month", 6).format(), name).toBe("2026-07-07T12:00:00-04:00");
      expect(d.add(1, "month").format(), name).toBe("2026-04-07T12:00:00-04:00");
      expect(d.format(), name).toBe("2026-03-07T12:00:00-05:00");
    }
  });

  test("タイムゾーンは、決めるときに 1 度だけ読む。引き継いだ日時では読まない", () => {
    const read = vi.spyOn(Temporal.Now, "timeZoneId");

    // 文字列は、生成のときに読む
    const fromText = intay("2026-12-04T10:20:30");
    expect(read).toHaveBeenCalledTimes(1);
    fromText.format();
    fromText.add(1, "day").startOf("month").set("hour", 3).add(2, "hour").clone().format();
    expect(read).toHaveBeenCalledTimes(1);

    // 数値は、初めて欄を読むときに読む
    read.mockClear();
    const fromNumber = intay(MS);
    fromNumber.add(1, "hour").valueOf();
    expect(read).not.toHaveBeenCalled();
    fromNumber.year();
    fromNumber.format();
    fromNumber.daysInMonth();
    fromNumber.add(1, "day").endOf("year").format();
    expect(read).toHaveBeenCalledTimes(1);
  });
});
