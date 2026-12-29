import { describe, expect, test } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay, { type DurationParts, type OpUnitType } from "../../src/index.js";
import "../../src/locale/ja.js";

const FULL = "YYYY-MM-DD HH:mm:ss.SSS Z";
const base = intay("2026-12-04 15:07:09.123");

describe("add・subtract", () => {
  test("新しいインスタンスを返し、元は変えない", () => {
    const next = base.add(1, "day");
    expect(next).not.toBe(base);
    expect(base.format("YYYY-MM-DD")).toBe("2026-12-04");
  });

  test("各単位を足す", () => {
    expect(base.add(1, "year").format("YYYY-MM-DD")).toBe("2027-12-04");
    expect(base.add(1, "month").format("YYYY-MM-DD")).toBe("2027-01-04");
    expect(base.add(1, "week").format("YYYY-MM-DD")).toBe("2026-12-11");
    expect(base.add(1, "day").format("YYYY-MM-DD")).toBe("2026-12-05");
    expect(base.add(10, "hour").format("YYYY-MM-DD HH:mm")).toBe("2026-12-05 01:07");
    expect(base.add(1, "minute").format("HH:mm:ss")).toBe("15:08:09");
    expect(base.add(1, "second").format("HH:mm:ss")).toBe("15:07:10");
    expect(base.add(1, "millisecond").format("HH:mm:ss.SSS")).toBe("15:07:09.124");
  });

  test("subtract は逆向きに足す", () => {
    expect(base.subtract(1, "year").format("YYYY-MM-DD")).toBe("2025-12-04");
    expect(base.subtract(90, "minute").format("YYYY-MM-DD HH:mm")).toBe("2026-12-04 13:37");
    expect(base.subtract(-1, "day").format("YYYY-MM-DD")).toBe("2026-12-05");
  });

  test("複数形と短縮形も受ける。D と date は day と同じ（BHV-4）", () => {
    expect(base.add(2, "days").format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(base.add(2, "d").format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(base.add(2, "D").format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(base.add(2, "date").format("YYYY-MM-DD")).toBe("2026-12-06");
    expect(base.add(2, "M").format("YYYY-MM-DD")).toBe("2027-02-04");
    expect(base.add(2, "m").format("HH:mm")).toBe("15:09");
    expect(base.add(2, "w").format("YYYY-MM-DD")).toBe("2026-12-18");
    expect(base.add(2, "y").format("YYYY-MM-DD")).toBe("2028-12-04");
  });

  test("単位を省くとミリ秒", () => {
    expect(base.add(5).valueOf()).toBe(base.valueOf() + 5);
    expect(base.subtract(5).valueOf()).toBe(base.valueOf() - 5);
  });

  test("月末は丸める", () => {
    expect(intay("2026-01-31").add(1, "month").format("YYYY-MM-DD")).toBe("2026-02-28");
    expect(intay("2024-01-31").add(1, "month").format("YYYY-MM-DD")).toBe("2024-02-29");
    expect(intay("2026-03-31").subtract(1, "month").format("YYYY-MM-DD")).toBe("2026-02-28");
    expect(intay("2024-02-29").add(1, "year").format("YYYY-MM-DD")).toBe("2025-02-28");
  });

  test("日と週の小数は四捨五入する", () => {
    expect(base.add(0.5, "day").format("YYYY-MM-DD")).toBe("2026-12-05");
    expect(base.add(1.4, "day").format("YYYY-MM-DD")).toBe("2026-12-05");
    expect(base.add(-0.5, "day").format("YYYY-MM-DD")).toBe("2026-12-04");
    expect(base.add(-1.5, "day").format("YYYY-MM-DD")).toBe("2026-12-03");
    expect(base.add(1.5, "week").format("YYYY-MM-DD")).toBe("2026-12-15");
  });

  test("月と年の小数は 0 の方向へ切り捨てる（BHV-4）", () => {
    expect(base.add(1.9, "month").format("YYYY-MM-DD")).toBe("2027-01-04");
    expect(base.add(-1.9, "month").format("YYYY-MM-DD")).toBe("2026-11-04");
    expect(base.add(0.9, "month").format("YYYY-MM-DD")).toBe("2026-12-04");
    expect(base.add(-0.9, "year").format("YYYY-MM-DD")).toBe("2026-12-04");
    expect(base.add(-1.5, "year").format("YYYY-MM-DD")).toBe("2025-12-04");
  });

  test("時以下の小数はそのまま足し、ミリ秒より下を切り捨てる", () => {
    expect(base.add(1.5, "hour").valueOf()).toBe(base.valueOf() + 5_400_000);
    expect(base.add(0.5, "millisecond").valueOf()).toBe(base.valueOf());
    expect(base.add(1.0005, "second").valueOf()).toBe(base.valueOf() + 1000);
  });

  test("NaN・Infinity・表せない日時は不正な日時", () => {
    expect(base.add(Number.NaN, "day").isValid()).toBe(false);
    expect(base.add(Infinity, "hour").isValid()).toBe(false);
    expect(base.add(1e20, "day").isValid()).toBe(false);
    expect(base.add(1e9, "year").isValid()).toBe(false);
    expect(base.add(1e20, "millisecond").isValid()).toBe(false);
  });

  test("不正な日時は、足しても不正なまま", () => {
    expect(intay(null).add(1, "day").isValid()).toBe(false);
    expect(intay(null).subtract(1, "month").isValid()).toBe(false);
  });

  test("一覧にない単位は TypeError（BHV-4）", () => {
    const loose = base as unknown as { add(value: number, unit: string): unknown };
    for (const unit of ["DAYS", "Month", "Ms", "foo", "quarter", ""]) {
      expect(() => loose.add(1, unit), unit).toThrow(TypeError);
    }
  });
});

describe("add: Day.js と同じ結果", () => {
  const TEXTS = [
    "2026-12-04 15:07:09.123",
    "2026-01-31 00:00",
    "2024-02-29 23:59:59.999",
    "2026-03-07 02:30",
    "2026-03-08 12:00",
    "2026-10-31 01:30",
    "2026-11-01 12:00",
    "2026-12-31 23:59:59",
  ];
  const UNITS = [
    "year",
    "month",
    "week",
    "day",
    "hour",
    "minute",
    "second",
    "millisecond",
  ] as const;
  const INTEGERS = [0, 1, 2, 3, 7, 11, 12, 13, 24, 25, 31, 60, 90, 365, 1000];
  // 月と年の小数は Day.js と違うと決めたので、整数だけで比べる。
  // 標準時ができる前の年はオフセットの出し方が違うので、年は近い範囲だけで比べる
  const amounts = (unit: (typeof UNITS)[number]) =>
    unit === "year"
      ? [0, 1, 2, 3, 4, 10, 50, -1, -2, -3, -4, -10, -50]
      : unit === "month"
        ? [...INTEGERS, ...INTEGERS.map((n) => -n)]
        : [...INTEGERS, ...INTEGERS.map((n) => -n), 0.4, 0.5, 1.5, 2.5, -0.4, -0.5, -1.5, -2.5];

  test.each(TEXTS)("%s", (text) => {
    for (const unit of UNITS) {
      for (const amount of amounts(unit)) {
        expect(intay(text).add(amount, unit).format(FULL), `add(${amount}, ${unit})`).toBe(
          dayjs(text).add(amount, unit).format(FULL),
        );
        expect(
          intay(text).subtract(amount, unit).format(FULL),
          `subtract(${amount}, ${unit})`,
        ).toBe(dayjs(text).subtract(amount, unit).format(FULL));
      }
    }
  });
});

describe("add: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("日は暦で足し、時は経過時間で足す", () => {
    const noon = intay("2026-03-07 12:00");
    expect(noon.add(1, "day").format(FULL)).toBe("2026-03-08 12:00:00.000 -04:00");
    expect(noon.add(24, "hour").format(FULL)).toBe("2026-03-08 13:00:00.000 -04:00");
  });

  test.runIf(newYork)("足した先が存在しない時刻なら、あとの時刻にずれる", () => {
    expect(intay("2026-03-07 02:30").add(1, "day").format(FULL)).toBe(
      "2026-03-08 03:30:00.000 -04:00",
    );
  });

  test.runIf(newYork)("足した先が重複する時刻なら、先の時刻にする", () => {
    expect(intay("2026-11-02 01:30").subtract(1, "day").format(FULL)).toBe(
      "2026-11-01 01:30:00.000 -04:00",
    );
    expect(intay("2026-11-01 01:30").add(1, "hour").format(FULL)).toBe(
      "2026-11-01 01:30:00.000 -05:00",
    );
  });
});

describe("add・subtract: 期間を足す", () => {
  const start = intay("2026-01-31 10:00:00.000");
  const WALL = "YYYY-MM-DD HH:mm:ss.SSS";

  test("期間の部分を足す。元は変えない", () => {
    expect(start.add(intay.duration(90, "minutes")).format(WALL)).toBe("2026-01-31 11:30:00.000");
    expect(start.subtract(intay.duration(90, "minutes")).format(WALL)).toBe(
      "2026-01-31 08:30:00.000",
    );
    expect(start.add(intay.duration({ days: 1, hours: 2 })).format(WALL)).toBe(
      "2026-02-01 12:00:00.000",
    );
    expect(start.format(WALL)).toBe("2026-01-31 10:00:00.000");
  });

  test("年・月・日は暦で足す。月末は丸める", () => {
    expect(start.add(intay.duration({ months: 1 })).format(WALL)).toBe("2026-02-28 10:00:00.000");
    expect(start.add(intay.duration({ years: 1, months: 1, days: 1 })).format(WALL)).toBe(
      "2027-03-01 10:00:00.000",
    );
    expect(start.subtract(intay.duration({ months: 2 })).format(WALL)).toBe(
      "2025-11-30 10:00:00.000",
    );
    expect(
      intay("2024-02-29")
        .add(intay.duration({ years: 1 }))
        .format("YYYY-MM-DD"),
    ).toBe("2025-02-28");
  });

  test("数値から作った期間は、割り出した部分を足す", () => {
    // 1 か月（30 日と 10 時間）は、月の部分が 1 になる。暦の 1 か月として足す
    expect(start.add(intay.duration(1, "month")).format(WALL)).toBe("2026-02-28 10:00:00.000");
    // 45 日は、1 か月・14 日・14 時間になる
    expect(start.add(intay.duration(45, "days")).format(WALL)).toBe("2026-03-15 00:00:00.000");
    expect(start.add(intay.duration(2, "weeks")).format(WALL)).toBe("2026-02-14 10:00:00.000");
  });

  test("週の欄は、日に直して足す", () => {
    expect(start.add(intay.duration({ weeks: 2 })).format(WALL)).toBe("2026-02-14 10:00:00.000");
    expect(start.add(intay.duration({ weeks: 1, days: 1 })).format(WALL)).toBe(
      "2026-02-08 10:00:00.000",
    );
    expect(start.subtract(intay.duration({ weeks: 1 })).format(WALL)).toBe(
      "2026-01-24 10:00:00.000",
    );
  });

  test("ミリ秒の欄は、書いた数をそのまま足す", () => {
    expect(start.add(intay.duration({ seconds: 1, milliseconds: 1500 })).format(WALL)).toBe(
      "2026-01-31 10:00:02.500",
    );
  });

  test("小数の欄は、単位ごとの規則で足す（BHV-4）", () => {
    expect(start.add(intay.duration({ hours: 1.5 })).format(WALL)).toBe("2026-01-31 11:30:00.000");
    expect(start.add(intay.duration({ days: 1.5 })).format(WALL)).toBe("2026-02-02 10:00:00.000");
    expect(start.add(intay.duration({ months: 1.5 })).format(WALL)).toBe("2026-02-28 10:00:00.000");
  });

  test("負の期間を足すと引く。引くと足す", () => {
    expect(start.add(intay.duration(-90, "minutes")).format(WALL)).toBe("2026-01-31 08:30:00.000");
    expect(start.subtract(intay.duration(-1, "day")).format(WALL)).toBe("2026-02-01 10:00:00.000");
  });

  test("長さ 0 の期間を足しても変わらない", () => {
    expect(start.add(intay.duration()).valueOf()).toBe(start.valueOf());
    expect(start.subtract(intay.duration({})).valueOf()).toBe(start.valueOf());
  });

  test("期間を渡したときは、単位を見ない", () => {
    const loose = start as unknown as { add(value: unknown, unit: string): typeof start };
    expect(loose.add(intay.duration(1500), "day").format(WALL)).toBe("2026-01-31 10:00:01.500");
    expect(loose.add(intay.duration(1500), "foo").format(WALL)).toBe("2026-01-31 10:00:01.500");
  });

  test("不正な期間を足すと、不正な日時", () => {
    expect(start.add(intay.duration(Number.NaN)).isValid()).toBe(false);
    expect(start.subtract(intay.duration(Number.NaN)).isValid()).toBe(false);
    expect(intay(null).add(intay.duration(1, "day")).isValid()).toBe(false);
  });

  test("表せる範囲を超えると、不正な日時", () => {
    expect(start.add(intay.duration({ years: 300_000 })).isValid()).toBe(false);
  });

  test("ロケールは日時のものを引き継ぐ", () => {
    expect(start.locale("ja").add(intay.duration(1, "day")).locale()).toBe("ja");
  });

  test("Day.js と同じ結果", () => {
    type Input = readonly [input: number | DurationParts, unit?: OpUnitType];
    const durations: readonly Input[] = [
      [5_400_000],
      [-5_400_000],
      [1500],
      [1, "day"],
      [45, "days"],
      [400, "days"],
      [1, "month"],
      [18, "months"],
      [2, "weeks"],
      [1, "year"],
      [-400, "days"],
      [{ years: 1, months: 1, days: 1 }],
      [{ months: 1 }],
      [{ months: -13, days: -1 }],
      [{ days: 1.5 }],
      [{ hours: 1.5, minutes: 0.5 }],
      [{ hours: 30, minutes: 90, seconds: 90, milliseconds: 999 }],
    ];
    // 月末・うるう日・年末年始と、夏時間の境（New_York・Santiago）の前後
    const texts = [
      "2026-01-31 10:00",
      "2024-02-29 12:00",
      "2026-12-31 23:59:59.999",
      "2026-03-07 02:30",
      "2026-10-31 01:30",
      "2026-04-04 23:30",
      "2026-09-05 00:00",
    ];
    for (const text of texts) {
      for (const [input, unit] of durations) {
        const label = `${text} ${JSON.stringify(input)} ${unit}`;
        const theirs = dayjs.duration(input as never, unit as never);
        expect(intay(text).add(intay.duration(input, unit)).format(FULL), label).toBe(
          dayjs(text).add(theirs).format(FULL),
        );
        expect(intay(text).subtract(intay.duration(input, unit)).format(FULL), label).toBe(
          dayjs(text).subtract(theirs).format(FULL),
        );
      }
    }
  });
});
