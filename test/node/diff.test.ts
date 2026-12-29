import { afterEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay from "../../src/index.js";
import "../../src/locale/ja.js";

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

afterEach(() => {
  vi.useRealTimers();
});

describe("diff", () => {
  test("this - other を、単位で数える", () => {
    const a = intay("2026-12-04 10:00");
    expect(a.diff("2024-12-04 10:00", "year")).toBe(2);
    expect(a.diff("2026-10-04 10:00", "month")).toBe(2);
    expect(a.diff("2026-11-20 10:00", "week")).toBe(2);
    expect(a.diff("2026-12-02 10:00", "day")).toBe(2);
    expect(a.diff("2026-12-04 08:00", "hour")).toBe(2);
    expect(a.diff("2026-12-04 09:58", "minute")).toBe(2);
    expect(a.diff("2026-12-04 09:59:58", "second")).toBe(2);
    expect(a.diff("2026-12-04 09:59:59.998", "millisecond")).toBe(2);
  });

  test("相手のほうが後なら負", () => {
    expect(intay("2026-12-01").diff("2026-12-04", "day")).toBe(-3);
    expect(intay("2026-01-04").diff("2026-12-04", "month")).toBe(-11);
    expect(intay("2024-12-04").diff("2026-12-04", "year")).toBe(-2);
    expect(intay("2026-12-04 08:00").diff("2026-12-04 10:00", "hour")).toBe(-2);
  });

  test("単位を省くか null を渡すと、ミリ秒", () => {
    const a = intay("2026-12-04 10:00:01");
    expect(a.diff("2026-12-04 10:00:00")).toBe(1000);
    expect(a.diff("2026-12-04 10:00:00", undefined)).toBe(1000);
    expect(a.diff("2026-12-04 10:00:00", null)).toBe(1000);
    expect(a.diff("2026-12-04 10:00:02", null, true)).toBe(-1000);
  });

  test("0 の方向へ切り捨てる", () => {
    expect(intay("2026-12-04 10:00").diff("2026-12-03 11:00", "day")).toBe(0);
    expect(intay("2026-12-03 11:00").diff("2026-12-04 10:00", "day")).toBe(0);
    expect(intay("2026-12-04 10:00").diff("2026-12-02 11:00", "day")).toBe(1);
    expect(intay("2026-12-02 11:00").diff("2026-12-04 10:00", "day")).toBe(-1);
    expect(intay("2026-12-04 10:00").diff("2026-12-04 08:30", "hour")).toBe(1);
    expect(intay("2026-12-04 08:30").diff("2026-12-04 10:00", "hour")).toBe(-1);
    expect(intay("2026-12-04").diff("2026-11-05", "month")).toBe(0);
    expect(intay("2026-11-05").diff("2026-12-04", "month")).toBe(0);
    expect(intay("2026-12-04").diff("2025-12-05", "year")).toBe(0);
  });

  test("float が真なら、端数も返す", () => {
    const a = intay("2026-12-04 10:00");
    expect(a.diff("2026-12-03 11:00", "day", true)).toBe(23 / 24);
    expect(a.diff("2026-12-05 09:00", "day", true)).toBe(-23 / 24);
    expect(a.diff("2026-12-04 08:30", "hour", true)).toBe(1.5);
    expect(a.diff("2026-11-21 10:00", "week", true)).toBe(13 / 7);
    expect(a.diff("2026-12-03 11:00", "day", false)).toBe(0);
    const loose = a as unknown as { diff(other: string, unit: string, float: unknown): number };
    expect(loose.diff("2026-12-04 08:30", "hour", 1)).toBe(1.5);
    expect(loose.diff("2026-12-04 08:30", "hour", "yes")).toBe(1.5);
    expect(loose.diff("2026-12-04 08:30", "hour", 0)).toBe(1);
    expect(loose.diff("2026-12-04 08:30", "hour", null)).toBe(1);
  });

  test("-0 は返さない", () => {
    const a = intay("2026-12-04 10:00");
    for (const unit of UNITS) {
      for (const float of [false, true]) {
        expect(Object.is(a.diff(a, unit, float), 0), `${unit} ${float}`).toBe(true);
        expect(Object.is(a.diff(a.add(1, "ms"), unit), 0), unit).toBe(unit !== "millisecond");
      }
    }
    expect(Object.is(intay("2026-11-05").diff("2026-12-04", "month"), 0)).toBe(true);
    expect(Object.is(intay("2026-12-03 11:00").diff("2026-12-04 10:00", "day"), 0)).toBe(true);
  });

  test("複数形と短縮形も受ける。date と D は day と同じ", () => {
    const a = intay("2026-12-04");
    for (const unit of ["day", "days", "d", "date", "dates", "D"] as const) {
      expect(a.diff("2026-12-01", unit), unit).toBe(3);
    }
    expect(a.diff("2026-10-04", "M")).toBe(2);
    expect(a.diff("2026-12-03 23:58", "m")).toBe(2);
    expect(a.diff("2024-12-04", "y")).toBe(2);
    expect(a.diff("2026-11-20", "w")).toBe(2);
    expect(a.diff("2026-12-03 22:00", "h")).toBe(2);
    expect(a.diff("2026-12-03 23:59:58", "s")).toBe(2);
    expect(a.diff("2026-12-03 23:59:59.998", "ms")).toBe(2);
  });

  test("一覧にない単位は TypeError。不正な日時でも同じ", () => {
    const loose = intay("2026-12-04") as unknown as {
      diff(other: unknown, unit: string): number;
    };
    for (const unit of ["foo", "DAYS", "Quarter", "q", "QUARTERS", ""]) {
      expect(() => loose.diff("2026-12-01", unit), unit).toThrow(TypeError);
      expect(() => loose.diff(null, unit), unit).toThrow(TypeError);
      expect(() => (intay(null) as unknown as typeof loose).diff("2026-12-01", unit)).toThrow(
        TypeError,
      );
    }
  });

  test("元は変えない", () => {
    const a = intay("2026-12-04 10:00");
    const b = intay("2026-10-31 12:00");
    a.diff(b, "month", true);
    expect(a.format("YYYY-MM-DD HH:mm")).toBe("2026-12-04 10:00");
    expect(b.format("YYYY-MM-DD HH:mm")).toBe("2026-10-31 12:00");
  });
});

describe("diff: 月と年", () => {
  test("月末どうしは、ちょうどの月数になる", () => {
    expect(intay("2026-03-31").diff("2026-02-28", "month", true)).toBe(1);
    expect(intay("2026-02-28").diff("2026-01-31", "month", true)).toBe(1);
    expect(intay("2026-01-31").diff("2026-02-28", "month", true)).toBe(-1);
    expect(intay("2026-02-28").diff("2026-03-31", "month", true)).toBe(-1);
    expect(intay("2024-02-29").diff("2024-01-31", "month", true)).toBe(1);
    expect(intay("2027-04-30").diff("2024-01-31", "month", true)).toBe(39);
    expect(intay("2025-02-28").diff("2024-01-29", "month", true)).toBe(13);
  });

  test("月末の丸めで届く日より後は、1 か月を超える", () => {
    // 1/31 に 1 か月足すと 2/28。3/1 はその 1 日後
    expect(intay("2026-03-01").diff("2026-01-31", "month")).toBe(1);
    // 5/31 に 1 か月足すと 6/30。7/1 はその 1 日後。6/30 から 7/31 までは 31 日
    expect(intay("2026-07-01").diff("2026-05-31", "month", true)).toBe(1 + 1 / 31);
    // 2/28 から見ると、3/30 は 1 か月と 2 日
    expect(intay("2026-03-30").diff("2026-02-28", "month")).toBe(1);
    expect(intay("2026-03-27").diff("2026-02-28", "month")).toBe(0);
  });

  test("端数は、その月の長さで割る", () => {
    // 10/20 に 1 か月足すと 11/20。12/4 はその 14 日後。11/20 から 12/20 までは 30 日
    expect(intay("2026-12-04").diff("2026-10-20", "month", true)).toBe(1 + 14 / 30);
    // 11/4 12:00 から 12/4 12:00 までは 30 日。12 時間足りない
    expect(intay("2026-12-04 00:00").diff("2026-11-04 12:00", "month", true)).toBe(1 - 0.5 / 30);
  });

  test("年は、月の 12 分の 1", () => {
    expect(intay("2026-12-04").diff("2024-12-04", "year", true)).toBe(2);
    expect(intay("2026-12-04").diff("2024-12-05", "year")).toBe(1);
    expect(intay("2026-06-04").diff("2024-12-04", "year", true)).toBe(1.5);
    expect(intay("2025-02-28").diff("2024-02-29", "year", true)).toBe(1);
    expect(intay("2028-02-29").diff("2024-02-29", "year")).toBe(4);
    expect(intay("2026-12-04").diff("2024-02-29", "year", true)).toBe(
      intay("2026-12-04").diff("2024-02-29", "month", true) / 12,
    );
  });

  test("四半期は、月の 3 分の 1", () => {
    const a = intay("2026-12-04");
    for (const unit of ["quarter", "quarters", "Q"] as const) {
      expect(a.diff("2026-06-04", unit), unit).toBe(2);
      expect(a.diff("2026-06-05", unit), unit).toBe(1);
      expect(intay("2026-06-04").diff(a, unit), unit).toBe(-2);
      expect(a.diff("2026-10-04", unit, true), unit).toBe(2 / 3);
      expect(Object.is(intay("2026-10-04").diff(a, unit), 0), unit).toBe(true);
      expect(intay(null).diff(a, unit), unit).toBeNaN();
      expect(a.diff(null, unit), unit).toBeNaN();
    }
  });

  test("四半期の差は、参照実装と一致する", () => {
    const texts = [
      "2024-02-29",
      "2025-12-31",
      "2026-01-31 23:59",
      "2026-05-30",
      "2026-12-04 15:07",
    ];
    for (const x of texts) {
      for (const y of texts) {
        for (const float of [false, true]) {
          const expected = dayjs(x).diff(dayjs(y), "quarter", float);
          expect(intay(x).diff(y, "quarter", float), `${x} ${y} ${float}`).toBe(
            expected === 0 ? 0 : expected,
          );
        }
      }
    }
  });

  test("add と対になる: 月か年を足した日時との差は、足した数になる", () => {
    const STARTS = [
      "2024-01-29 12:00",
      "2024-01-31 12:00",
      "2024-02-29 12:00",
      "2025-12-31 12:00",
      "2026-03-31 12:00",
      "2026-05-30 12:00",
      "2026-12-04 12:00",
    ];
    for (const text of STARTS) {
      const start = intay(text);
      for (let n = -30; n <= 30; n++) {
        expect(start.add(n, "month").diff(start, "month", true), `${text} ${n} か月`).toBe(n);
        expect(start.diff(start.add(n, "month"), "month", true), `${text} ${n} か月`).toBe(
          n === 0 ? 0 : -n,
        );
        expect(start.add(n, "year").diff(start, "year", true), `${text} ${n} 年`).toBe(n);
        expect(start.add(n, "year").diff(start, "month"), `${text} ${n} 年`).toBe(n * 12);
      }
    }
  });
});

describe("diff: 週・日・時以下", () => {
  test("add と対になる", () => {
    const start = intay("2026-12-04 12:00");
    for (const unit of ["week", "day", "hour", "minute", "second", "millisecond"] as const) {
      for (const n of [-400, -31, -1, 0, 1, 2, 30, 365, 1000]) {
        expect(start.add(n, unit).diff(start, unit, true), `${n} ${unit}`).toBe(n);
        expect(start.diff(start.add(n, unit), unit), `${n} ${unit}`).toBe(n === 0 ? 0 : -n);
      }
    }
  });

  test("週は日の 7 分の 1", () => {
    expect(intay("2026-12-04").diff("2026-11-04", "week")).toBe(4);
    expect(intay("2026-12-04").diff("2026-11-04", "week", true)).toBe(30 / 7);
    expect(intay("2026-12-04").diff("2026-11-28", "week")).toBe(0);
  });

  test("年末年始とうるう日をまたぐ", () => {
    expect(intay("2027-01-01").diff("2026-12-31", "day")).toBe(1);
    expect(intay("2027-01-01 00:00").diff("2026-12-31 23:59:59", "second")).toBe(1);
    expect(intay("2024-03-01").diff("2024-02-28", "day")).toBe(2);
    expect(intay("2026-03-01").diff("2026-02-28", "day")).toBe(1);
    expect(intay("2025-01-01").diff("2024-01-01", "day")).toBe(366);
  });
});

describe("diff: 比べる相手", () => {
  test("生成と同じ入力を受ける", () => {
    const a = intay("2026-12-04");
    const b = intay("2026-12-01");
    expect(a.diff(b, "day")).toBe(3);
    expect(a.diff("2026-12-01", "day")).toBe(3);
    expect(a.diff(b.valueOf(), "day")).toBe(3);
    expect(a.diff(b.toDate(), "day")).toBe(3);
    expect(a.diff(b.locale("ja"), "day")).toBe(3);
    expect(a.diff("2026-12-01T00:00:00Z")).toBe(a.valueOf() - Date.UTC(2026, 11, 1));
  });

  test("省くと現在時刻との差", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 15, 7, 9, 123));
    expect(intay("2026-12-04 15:07:10.123").diff()).toBe(1000);
    expect(intay("2026-12-01 15:07:09.123").diff(undefined, "day")).toBe(-3);
    expect(intay().diff()).toBe(0);
  });
});

describe("diff: 不正な日時", () => {
  const invalid = intay(null);
  const valid = intay("2026-12-04");

  test("どちらかが不正なら NaN", () => {
    for (const unit of [undefined, null, ...UNITS]) {
      for (const float of [undefined, false, true]) {
        expect(invalid.diff(valid, unit, float), `${unit}`).toBeNaN();
        expect(valid.diff(invalid, unit, float), `${unit}`).toBeNaN();
        expect(valid.diff(null, unit, float), `${unit}`).toBeNaN();
        expect(valid.diff("abc", unit, float), `${unit}`).toBeNaN();
        expect(valid.diff(Number.NaN, unit, float), `${unit}`).toBeNaN();
        expect(invalid.diff(invalid, unit, float), `${unit}`).toBeNaN();
        expect(invalid.diff(undefined, unit, float), `${unit}`).toBeNaN();
      }
    }
  });

  test("型にない入力は、不正な日時として扱う", () => {
    const loose = valid as unknown as { diff(other: unknown, unit?: string): number };
    expect(loose.diff([2026, 11, 1], "day")).toBeNaN();
    expect(loose.diff({}, "month")).toBeNaN();
    expect(loose.diff(true)).toBeNaN();
  });

  test("表せる範囲の端で、月を足した日時が範囲の外に出るときも NaN", () => {
    const last = intay(8.64e15);
    const first = intay(-8.64e15);
    expect(last.isValid()).toBe(true);
    expect(last.diff(first)).toBe(2 * 8.64e15);
    expect(last.diff(first, "hour")).toBe(4_800_000_000);
    expect(last.diff(last, "month")).toBeNaN();
    expect(last.diff(first, "year")).toBeNaN();
  });
});

/** 比べる日時。月末・うるう日と、3 つのタイムゾーンの夏時間の境を含む。 */
function points(): number[] {
  const two = (n: number) => String(n).padStart(2, "0");
  const texts: string[] = [];
  for (const year of [2024, 2025, 2026, 2027]) {
    for (let month = 1; month <= 12; month++) {
      const days = intay(`${year}-${two(month)}-01`).daysInMonth();
      for (const day of [1, 4, 15, 28, 29, 30, 31]) {
        if (day > days) continue;
        for (const time of ["00:00", "10:30", "23:59"]) {
          texts.push(`${year}-${two(month)}-${two(day)} ${time}`);
        }
      }
    }
  }
  // New_York は 3/8 と 11/1、Santiago は 4/5 と 9/6 が境
  for (const date of ["03-07", "03-08", "03-09", "11-01", "11-02", "04-04", "04-05", "09-06"]) {
    for (const hour of [0, 1, 2, 3, 12, 23]) texts.push(`2026-${date} ${two(hour)}:30`);
  }
  const all = new Set<number>();
  for (const text of texts) {
    const ms = intay(text).valueOf();
    // 重複する時刻の 2 回目も入るように、1 時間後も足す
    for (const shift of [0, 123, 3_600_000]) all.add(ms + shift);
  }
  return [...all];
}

/** 重複する時刻の 2 回目にいるか。 */
function isRepeated(ms: number): boolean {
  const timeZone = Temporal.Now.timeZoneId();
  const plain = Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(timeZone)
    .toPlainDateTime();
  return plain.toZonedDateTime(timeZone, { disambiguation: "earlier" }).epochMilliseconds !== ms;
}

describe("Day.js と同じ結果", () => {
  const all = points();
  /** 1 つの点に組み合わせる相手の数。 */
  const PARTNERS = 6;

  // 5 万件を超えて比べる。CI のランナーでは既定の上限の 5 秒を超える（手元で約 1.3 秒、CI で 5〜8 秒）
  test("月末と夏時間の境を含む日時の組", () => {
    let seed = 11;
    const random = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) & 0x7fff_ffff;
      return all[seed % all.length] ?? 0;
    };
    let compared = 0;
    all.forEach((a, index) => {
      const partners = [a, all[(index + 1) % all.length] ?? 0];
      while (partners.length < PARTNERS) partners.push(random());
      for (const b of partners) {
        const [x, y] = [intay(a), intay(b)];
        const [dx, dy] = [dayjs(a), dayjs(b)];
        const repeated = isRepeated(a) || isRepeated(b);
        for (const unit of [undefined, ...UNITS]) {
          // Day.js は、date をミリ秒として数える（BHV-8）
          const theirs = unit === "date" ? "day" : unit;
          const label = `${x.format()} - ${y.format()} ${unit}`;
          expect(x.diff(y, unit), label).toBe(dx.diff(dy, theirs));
          // 重複する時刻の 2 回目は、月と年の端数が違う（BHV-8）。別のテストで確かめる
          if (repeated && (unit === "month" || unit === "year")) continue;
          expect(x.diff(y, unit, true), `${label} 小数`).toBe(dx.diff(dy, theirs, true));
          compared++;
        }
      }
    });
    expect(compared).toBeGreaterThan(50_000);
  }, 30_000);
});

describe("diff: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("23 時間の日と 25 時間の日: 日は 1、時は経過時間", () => {
    // 2026-03-08 は 23 時間、2026-11-01 は 25 時間
    expect(intay("2026-03-09").diff("2026-03-08", "hour")).toBe(23);
    expect(intay("2026-03-09").diff("2026-03-08", "day")).toBe(1);
    expect(intay("2026-03-09").diff("2026-03-08", "day", true)).toBe(1);
    expect(intay("2026-11-02").diff("2026-11-01", "hour")).toBe(25);
    expect(intay("2026-11-02").diff("2026-11-01", "day", true)).toBe(1);
    expect(intay("2026-03-15").diff("2026-03-01", "week", true)).toBe(2);
    expect(intay("2026-03-15").diff("2026-03-01", "hour")).toBe(14 * 24 - 1);
    expect(intay("2026-03-08 12:00").diff("2026-03-07 12:00", "day", true)).toBe(1);
    expect(intay("2026-03-08 12:00").diff("2026-03-07 12:00", "hour")).toBe(23);
  });

  test.runIf(newYork)("夏時間をまたいでも、同じ日・同じ時刻ならちょうどの月数", () => {
    expect(intay("2026-04-01 12:00").diff("2026-03-01 12:00", "month", true)).toBe(1);
    expect(intay("2026-12-01 12:00").diff("2026-10-01 12:00", "month", true)).toBe(2);
    expect(intay("2026-07-04 12:00").diff("2026-01-04 12:00", "year", true)).toBe(0.5);
  });

  test.runIf(newYork)("月の端数は、経過時間で数える", () => {
    // 2/28 から 3/31 までは、夏時間が始まるので 31 日より 1 時間短い
    expect(intay("2026-03-01").diff("2026-01-31", "month", true)).toBe(1 + 24 / (31 * 24 - 1));
  });

  test.runIf(newYork)("重複する時刻の 2 回目でも、自分自身との差は 0（BHV-8）", () => {
    const second = intay("2026-11-01T06:30:00Z");
    expect(second.format("HH:mm Z")).toBe("01:30 -05:00");
    for (const unit of UNITS) expect(second.diff(second, unit, true), unit).toBe(0);
    // 1 回目との差は、時計の時刻では 0、経過時間では 1 時間
    const first = intay("2026-11-01T05:30:00Z");
    expect(second.diff(first, "hour")).toBe(1);
    expect(second.diff(first, "day", true)).toBe(0);

    // Day.js は、自分自身との月の差が 0 にならない
    expect(dayjs(second.valueOf()).diff(dayjs(second.valueOf()), "month", true)).not.toBe(0);
  });
});

describe("diff: 0 時に切り替わる夏時間（America/Santiago）", () => {
  const santiago = Temporal.Now.timeZoneId() === "America/Santiago";

  test.runIf(santiago)("0 時が存在しない日と、23 時台が 2 回ある日", () => {
    // 2026-09-06 は 1 時から始まる（23 時間）。2026-04-04 は 23 時台が 2 回ある（25 時間）
    expect(intay("2026-09-07").diff("2026-09-06", "hour")).toBe(23);
    expect(intay("2026-09-07").diff("2026-09-05", "day")).toBe(2);
    expect(intay("2026-09-07").diff("2026-09-05", "hour")).toBe(47);
    expect(intay("2026-04-05").diff("2026-04-04", "hour")).toBe(25);
    expect(intay("2026-04-05").diff("2026-04-04", "day", true)).toBe(1);
  });
});
