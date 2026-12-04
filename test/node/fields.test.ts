import { describe, expect, test } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay from "../../src/index.js";

const FULL = "YYYY-MM-DD HH:mm:ss.SSS Z";
const base = intay("2026-12-04 15:07:09.123");
const invalid = intay(null);

describe("取得", () => {
  test("各欄を返す。月は 0 始まり、曜日は日曜が 0", () => {
    expect(base.year()).toBe(2026);
    expect(base.month()).toBe(11);
    expect(base.date()).toBe(4);
    expect(base.day()).toBe(5);
    expect(base.hour()).toBe(15);
    expect(base.minute()).toBe(7);
    expect(base.second()).toBe(9);
    expect(base.millisecond()).toBe(123);
    expect(intay("2026-12-06").day()).toBe(0);
  });

  test("daysInMonth はその月の日数", () => {
    expect(intay("2026-02-10").daysInMonth()).toBe(28);
    expect(intay("2024-02-10").daysInMonth()).toBe(29);
    expect(intay("2100-02-10").daysInMonth()).toBe(28);
    expect(intay("2000-02-10").daysInMonth()).toBe(29);
    expect(intay("2026-04-10").daysInMonth()).toBe(30);
  });

  test("get は名前で取得する。D は日、d は曜日", () => {
    expect(base.get("year")).toBe(2026);
    expect(base.get("months")).toBe(11);
    expect(base.get("date")).toBe(4);
    expect(base.get("D")).toBe(4);
    expect(base.get("day")).toBe(5);
    expect(base.get("d")).toBe(5);
    expect(base.get("h")).toBe(15);
    expect(base.get("m")).toBe(7);
    expect(base.get("M")).toBe(11);
    expect(base.get("s")).toBe(9);
    expect(base.get("ms")).toBe(123);
  });

  test("不正な日時は NaN", () => {
    expect(invalid.year()).toBeNaN();
    expect(invalid.month()).toBeNaN();
    expect(invalid.day()).toBeNaN();
    expect(invalid.get("hour")).toBeNaN();
    expect(invalid.daysInMonth()).toBeNaN();
  });
});

describe("設定", () => {
  test("新しいインスタンスを返し、元は変えない", () => {
    const next = base.year(2030);
    expect(next).not.toBe(base);
    expect(next.year()).toBe(2030);
    expect(base.year()).toBe(2026);
  });

  test("範囲外の値は繰り上げ・繰り下げる", () => {
    expect(base.month(12).format("YYYY-MM-DD")).toBe("2027-01-04");
    expect(base.month(-1).format("YYYY-MM-DD")).toBe("2025-12-04");
    expect(base.date(0).format("YYYY-MM-DD")).toBe("2026-11-30");
    expect(base.date(32).format("YYYY-MM-DD")).toBe("2027-01-01");
    expect(base.hour(25).format("YYYY-MM-DD HH:mm")).toBe("2026-12-05 01:07");
    expect(base.minute(60).format("HH:mm")).toBe("16:00");
    expect(base.second(-1).format("HH:mm:ss")).toBe("15:06:59");
    expect(base.millisecond(1000).format("HH:mm:ss.SSS")).toBe("15:07:10.000");
  });

  test("月と年を変えると、日は月末に丸まる", () => {
    expect(intay("2026-01-31").month(1).format("YYYY-MM-DD")).toBe("2026-02-28");
    expect(intay("2026-01-31").month(13).format("YYYY-MM-DD")).toBe("2027-02-28");
    expect(intay("2024-02-29").year(2025).format("YYYY-MM-DD")).toBe("2025-02-28");
  });

  test("day は同じ週（日曜から土曜）の曜日にする", () => {
    expect(base.day(0).format("YYYY-MM-DD")).toBe("2026-11-29");
    expect(base.day(6).format("YYYY-MM-DD")).toBe("2026-12-05");
    expect(base.day(7).format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(base.day(-1).format("YYYY-MM-DD")).toBe("2026-11-28");
  });

  test("小数は切り捨てる。NaN と Infinity は不正な日時", () => {
    expect(base.date(1.7).date()).toBe(1);
    expect(base.hour(-0.5).hour()).toBe(0);
    expect(base.month(Number.NaN).isValid()).toBe(false);
    expect(base.year(Infinity).isValid()).toBe(false);
  });

  test("表せない年は不正な日時", () => {
    expect(base.year(300000).isValid()).toBe(false);
    expect(base.year(-300000).isValid()).toBe(false);
  });

  test("set は名前で設定する", () => {
    expect(base.set("month", 0).format("YYYY-MM-DD")).toBe("2026-01-04");
    expect(base.set("D", 1).format("YYYY-MM-DD")).toBe("2026-12-01");
    expect(base.set("d", 0).format("YYYY-MM-DD")).toBe("2026-11-29");
    expect(base.set("hours", 0).format("HH:mm")).toBe("00:07");
  });

  test("不正な日時は、設定しても不正なまま", () => {
    expect(invalid.year(2030).isValid()).toBe(false);
    expect(invalid.set("hour", 1).isValid()).toBe(false);
  });

  test("get・set に週や一覧にない単位を渡すと TypeError", () => {
    const loose = base as unknown as {
      get(unit: string): number;
      set(unit: string, value: number): unknown;
    };
    expect(() => loose.get("week")).toThrow(TypeError);
    expect(() => loose.set("w", 1)).toThrow(TypeError);
    expect(() => loose.get("Month")).toThrow(TypeError);
    expect(() => loose.get("foo")).toThrow(TypeError);
  });
});

describe("設定: Day.js と同じ結果", () => {
  const TEXTS = [
    "2026-12-04 15:07:09.123",
    "2026-01-31 00:00",
    "2024-02-29 23:59:59.999",
    "2026-03-08 01:30",
    "2026-03-31 12:00",
    "2026-11-01 00:30",
    "2026-11-02 01:30",
  ];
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
  const VALUES = [0, 1, 2, 3, 6, 7, 11, 12, 13, 23, 24, 25, 28, 29, 30, 31, 32, 59, 60, 61, 366];
  const SIGNED = [...VALUES, ...VALUES.map((v) => -v), 1.7, -1.7, 999, 1000];
  // 標準時ができる前の年はオフセットの出し方が違うので、近い年だけで比べる
  const YEARS = [1970, 1999, 2000, 2024, 2025, 2027, 2100, 2025.7];

  test.each(TEXTS)("%s", (text) => {
    for (const field of FIELDS) {
      for (const value of field === "year" ? YEARS : SIGNED) {
        expect(intay(text)[field](value).format(FULL), `${field}(${value})`).toBe(
          dayjs(text)[field](value).format(FULL),
        );
      }
    }
  });
});

describe("設定: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("存在しない時刻にすると、あとの時刻にずれる", () => {
    expect(intay("2026-03-08 00:00").hour(2).format(FULL)).toBe("2026-03-08 03:00:00.000 -04:00");
    expect(intay("2026-03-07 02:30").date(8).format(FULL)).toBe("2026-03-08 03:30:00.000 -04:00");
  });

  test.runIf(newYork)("重複する時刻の 2 回目にいれば、2 回目のままにする（BHV-4）", () => {
    const second = intay("2026-11-01T06:30:00Z");
    expect(second.format(FULL)).toBe("2026-11-01 01:30:00.000 -05:00");
    expect(second.minute(0).format(FULL)).toBe("2026-11-01 01:00:00.000 -05:00");
    expect(second.second(30).format(FULL)).toBe("2026-11-01 01:30:30.000 -05:00");
  });

  test.runIf(newYork)("重複する時刻の 1 回目にいれば、1 回目のままにする", () => {
    const first = intay("2026-11-01 01:30");
    expect(first.minute(0).format(FULL)).toBe("2026-11-01 01:00:00.000 -04:00");
  });

  test.runIf(newYork)("同じ日の中で重複する時刻にすると、今のオフセットを保つ（BHV-4）", () => {
    expect(intay("2026-11-01 00:30").hour(1).format(FULL)).toBe("2026-11-01 01:30:00.000 -04:00");
    expect(intay("2026-11-01 12:00").hour(1).format(FULL)).toBe("2026-11-01 01:00:00.000 -05:00");
  });

  test.runIf(newYork)("別の日から重複する時刻にすると、先の時刻にする", () => {
    expect(intay("2026-11-02 01:30").date(1).format(FULL)).toBe("2026-11-01 01:30:00.000 -04:00");
    expect(intay("2027-11-01 01:30").year(2026).format(FULL)).toBe(
      "2026-11-01 01:30:00.000 -04:00",
    );
  });

  test.runIf(newYork)("値を変えない設定は、日時を変えない", () => {
    const second = intay("2026-11-01T06:30:00Z");
    expect(second.date(1).valueOf()).toBe(second.valueOf());
    expect(second.hour(1).valueOf()).toBe(second.valueOf());
    expect(second.year(2026).valueOf()).toBe(second.valueOf());
  });
});
