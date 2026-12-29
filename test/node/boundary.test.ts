import { describe, expect, test } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay from "../../src/index.js";

const FULL = "YYYY-MM-DD HH:mm:ss.SSS Z";
const WALL = "YYYY-MM-DD HH:mm:ss.SSS";
const base = intay("2026-12-04 15:07:09.123");
const UNITS = [
  "year",
  "month",
  "week",
  "day",
  "date",
  "hour",
  "minute",
  "second",
  "millisecond",
] as const;

describe("startOf", () => {
  test.each([
    ["year", "2026-01-01 00:00:00.000"],
    ["month", "2026-12-01 00:00:00.000"],
    ["week", "2026-11-29 00:00:00.000"],
    ["day", "2026-12-04 00:00:00.000"],
    ["date", "2026-12-04 00:00:00.000"],
    ["hour", "2026-12-04 15:00:00.000"],
    ["minute", "2026-12-04 15:07:00.000"],
    ["second", "2026-12-04 15:07:09.000"],
    ["millisecond", "2026-12-04 15:07:09.123"],
  ] as const)("%s", (unit, expected) => {
    expect(base.startOf(unit).format(WALL)).toBe(expected);
  });

  test("週は日曜から始まる", () => {
    expect(intay("2026-12-06 12:00").startOf("week").format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(intay("2026-12-05 12:00").startOf("week").format("YYYY-MM-DD")).toBe("2026-11-29");
    expect(intay("2027-01-01").startOf("week").format("YYYY-MM-DD")).toBe("2026-12-27");
  });

  test("複数形と短縮形も受ける", () => {
    expect(base.startOf("days").format(WALL)).toBe("2026-12-04 00:00:00.000");
    expect(base.startOf("M").format(WALL)).toBe("2026-12-01 00:00:00.000");
    expect(base.startOf("D").format(WALL)).toBe("2026-12-04 00:00:00.000");
    expect(base.startOf("y").format(WALL)).toBe("2026-01-01 00:00:00.000");
    expect(base.startOf("h").format(WALL)).toBe("2026-12-04 15:00:00.000");
  });
});

describe("endOf", () => {
  test.each([
    ["year", "2026-12-31 23:59:59.999"],
    ["month", "2026-12-31 23:59:59.999"],
    ["week", "2026-12-05 23:59:59.999"],
    ["day", "2026-12-04 23:59:59.999"],
    ["date", "2026-12-04 23:59:59.999"],
    ["hour", "2026-12-04 15:59:59.999"],
    ["minute", "2026-12-04 15:07:59.999"],
    ["second", "2026-12-04 15:07:09.999"],
    ["millisecond", "2026-12-04 15:07:09.123"],
  ] as const)("%s", (unit, expected) => {
    expect(base.endOf(unit).format(WALL)).toBe(expected);
  });

  test("月末はその月の日数に従う", () => {
    expect(intay("2024-02-10").endOf("month").format(WALL)).toBe("2024-02-29 23:59:59.999");
    expect(intay("2026-02-10").endOf("month").format(WALL)).toBe("2026-02-28 23:59:59.999");
    expect(intay("2026-04-10").endOf("month").format(WALL)).toBe("2026-04-30 23:59:59.999");
  });

  test("週の終わりは土曜", () => {
    expect(intay("2026-12-05 12:00").endOf("week").format("YYYY-MM-DD")).toBe("2026-12-05");
    expect(intay("2026-12-06 12:00").endOf("week").format("YYYY-MM-DD")).toBe("2026-12-12");
    expect(intay("2026-12-31").endOf("week").format("YYYY-MM-DD")).toBe("2027-01-02");
  });
});

describe("startOf・endOf の性質", () => {
  const TEXTS = [
    "2026-12-04 15:07:09.123",
    "2026-01-01 00:00:00.000",
    "2026-12-31 23:59:59.999",
    "2024-02-29 12:00",
    "2026-03-08 03:30",
    "2026-11-01 01:30",
  ];

  test("元は変えない", () => {
    base.startOf("year");
    base.endOf("year");
    expect(base.format(WALL)).toBe("2026-12-04 15:07:09.123");
  });

  test("startOf ≤ 元 ≤ endOf。2 度かけても変わらない", () => {
    for (const text of TEXTS) {
      const d = intay(text);
      for (const unit of UNITS) {
        const start = d.startOf(unit);
        const end = d.endOf(unit);
        expect(start.valueOf(), `${text} ${unit}`).toBeLessThanOrEqual(d.valueOf());
        expect(end.valueOf(), `${text} ${unit}`).toBeGreaterThanOrEqual(d.valueOf());
        expect(start.startOf(unit).valueOf(), `${text} ${unit}`).toBe(start.valueOf());
        expect(end.endOf(unit).valueOf(), `${text} ${unit}`).toBe(end.valueOf());
        expect(end.startOf(unit).valueOf(), `${text} ${unit}`).toBe(start.valueOf());
        expect(start.endOf(unit).valueOf(), `${text} ${unit}`).toBe(end.valueOf());
      }
    }
  });

  test("endOf の 1 ミリ秒あとは、次の単位の startOf", () => {
    for (const text of TEXTS) {
      for (const unit of UNITS) {
        const next = intay(text).endOf(unit).add(1, "millisecond");
        expect(next.startOf(unit).valueOf(), `${text} ${unit}`).toBe(next.valueOf());
      }
    }
  });

  test("Day.js と同じ結果", () => {
    for (const text of TEXTS) {
      for (const unit of UNITS) {
        expect(intay(text).startOf(unit).format(FULL), `${text} startOf ${unit}`).toBe(
          dayjs(text).startOf(unit).format(FULL),
        );
        expect(intay(text).endOf(unit).format(FULL), `${text} endOf ${unit}`).toBe(
          dayjs(text).endOf(unit).format(FULL),
        );
      }
    }
  });

  test("不正な日時は不正なまま", () => {
    expect(intay(null).startOf("day").isValid()).toBe(false);
    expect(intay(null).endOf("month").isValid()).toBe(false);
  });

  test("一覧にない単位は TypeError", () => {
    const loose = base as unknown as {
      startOf(unit?: string): unknown;
      endOf(unit?: string): unknown;
    };
    expect(() => loose.startOf("foo")).toThrow(TypeError);
    expect(() => loose.endOf("Month")).toThrow(TypeError);
    expect(() => loose.startOf()).toThrow(TypeError);
    expect(() => (intay(null) as unknown as typeof loose).startOf("foo")).toThrow(TypeError);
  });
});

describe("startOf の 2 番目の引数", () => {
  const loose = (d: unknown) =>
    d as { startOf(unit: string, start?: unknown): { valueOf(): number } };

  test("偽の値は TypeError。黙って最初の時点を返さない", () => {
    for (const value of [false, null, 0, ""]) {
      expect(() => loose(base).startOf("month", value), String(value)).toThrow(TypeError);
    }
    expect(() => loose(intay(null)).startOf("month", false)).toThrow(TypeError);
  });

  test("true と undefined は、省いたときと同じ", () => {
    for (const value of [true, undefined]) {
      expect(loose(base).startOf("month", value).valueOf()).toBe(base.startOf("month").valueOf());
    }
  });
});

describe("startOf・endOf: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("23 時間の日と 25 時間の日", () => {
    const spring = intay("2026-03-08 12:00");
    expect(spring.startOf("day").format(FULL)).toBe("2026-03-08 00:00:00.000 -05:00");
    expect(spring.endOf("day").format(FULL)).toBe("2026-03-08 23:59:59.999 -04:00");
    expect(spring.endOf("day").valueOf() - spring.startOf("day").valueOf()).toBe(
      23 * 3_600_000 - 1,
    );
    const fall = intay("2026-11-01 12:00");
    expect(fall.endOf("day").valueOf() - fall.startOf("day").valueOf()).toBe(25 * 3_600_000 - 1);
  });

  test.runIf(newYork)("重複する時刻では、今のオフセットを保つ（BHV-4）", () => {
    const first = intay("2026-11-01T05:30:00Z");
    const second = intay("2026-11-01T06:30:00Z");
    expect(first.startOf("hour").format(FULL)).toBe("2026-11-01 01:00:00.000 -04:00");
    expect(first.endOf("hour").format(FULL)).toBe("2026-11-01 01:59:59.999 -04:00");
    expect(second.startOf("hour").format(FULL)).toBe("2026-11-01 01:00:00.000 -05:00");
    expect(second.endOf("hour").format(FULL)).toBe("2026-11-01 01:59:59.999 -05:00");
    expect(second.startOf("minute").format(FULL)).toBe("2026-11-01 01:30:00.000 -05:00");
    expect(second.startOf("day").format(FULL)).toBe("2026-11-01 00:00:00.000 -04:00");
    expect(second.endOf("day").format(FULL)).toBe("2026-11-01 23:59:59.999 -05:00");
  });
});

describe("startOf・endOf: 0 時に切り替わる夏時間（America/Santiago）", () => {
  const santiago = Temporal.Now.timeZoneId() === "America/Santiago";

  test.runIf(santiago)("0 時が存在しない日は、存在する最初の時刻から始まる", () => {
    expect(intay("2026-09-06").format(FULL)).toBe("2026-09-06 01:00:00.000 -03:00");
    const noon = intay("2026-09-06 12:00");
    expect(noon.startOf("day").format(FULL)).toBe("2026-09-06 01:00:00.000 -03:00");
    expect(noon.endOf("day").format(FULL)).toBe("2026-09-06 23:59:59.999 -03:00");
    expect(intay("2026-09-05 12:00").endOf("day").format(FULL)).toBe(
      "2026-09-05 23:59:59.999 -04:00",
    );
    expect(intay("2026-09-05").add(1, "day").format(FULL)).toBe("2026-09-06 01:00:00.000 -03:00");
  });

  test.runIf(santiago)("23 時台が 2 回ある日は、2 回目の終わりまでがその日", () => {
    // 2026-04-04 は 24 時に時計が 23 時へ戻る
    const first = intay("2026-04-05T02:30:00Z");
    const second = intay("2026-04-05T03:30:00Z");
    expect(first.format(FULL)).toBe("2026-04-04 23:30:00.000 -03:00");
    expect(second.format(FULL)).toBe("2026-04-04 23:30:00.000 -04:00");
    for (const d of [first, second, intay("2026-04-04 12:00")]) {
      expect(d.startOf("day").format(FULL)).toBe("2026-04-04 00:00:00.000 -03:00");
      expect(d.endOf("day").format(FULL)).toBe("2026-04-04 23:59:59.999 -04:00");
      expect(d.endOf("day").valueOf()).toBeGreaterThanOrEqual(d.valueOf());
    }
    expect(second.endOf("week").format(FULL)).toBe("2026-04-04 23:59:59.999 -04:00");
    expect(second.endOf("hour").format(FULL)).toBe("2026-04-04 23:59:59.999 -04:00");
    expect(first.endOf("hour").format(FULL)).toBe("2026-04-04 23:59:59.999 -03:00");
  });
});
