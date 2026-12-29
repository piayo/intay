import { afterEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay from "../../src/index.js";
import "../../src/locale/ja.js";

const METHODS = ["isBefore", "isAfter", "isSame", "isSameOrBefore", "isSameOrAfter"] as const;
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
const INCLUSIVITIES = ["()", "[]", "[)", "(]"] as const;

const early = intay("2026-12-04 10:00");
const late = intay("2026-12-04 23:00");

afterEach(() => {
  vi.useRealTimers();
});

describe("単位のない比較", () => {
  test("ミリ秒で比べる", () => {
    expect(early.isBefore(late)).toBe(true);
    expect(early.isAfter(late)).toBe(false);
    expect(early.isSame(late)).toBe(false);
    expect(early.isSameOrBefore(late)).toBe(true);
    expect(early.isSameOrAfter(late)).toBe(false);

    expect(late.isBefore(early)).toBe(false);
    expect(late.isAfter(early)).toBe(true);
    expect(late.isSameOrBefore(early)).toBe(false);
    expect(late.isSameOrAfter(early)).toBe(true);
  });

  test("同じ時点", () => {
    const same = intay("2026-12-04 10:00");
    expect(early.isSame(same)).toBe(true);
    expect(early.isBefore(same)).toBe(false);
    expect(early.isAfter(same)).toBe(false);
    expect(early.isSameOrBefore(same)).toBe(true);
    expect(early.isSameOrAfter(same)).toBe(true);
  });

  test("1 ミリ秒の違いも見分ける", () => {
    const next = early.add(1, "millisecond");
    expect(early.isSame(next)).toBe(false);
    expect(early.isBefore(next)).toBe(true);
    expect(next.isAfter(early)).toBe(true);
  });

  test("単位が null でも、ミリ秒で比べる", () => {
    expect(early.isSame(late, null)).toBe(false);
    expect(early.isBefore(late, null)).toBe(true);
    expect(early.isSame("2026-12-04 10:00", null)).toBe(true);
  });
});

describe("単位を付けた比較", () => {
  test("その単位の中なら同じ", () => {
    expect(early.isSame(late, "day")).toBe(true);
    expect(early.isBefore(late, "day")).toBe(false);
    expect(early.isAfter(late, "day")).toBe(false);
    expect(early.isSameOrBefore(late, "day")).toBe(true);
    expect(early.isSameOrAfter(late, "day")).toBe(true);
    expect(early.isSame(late, "hour")).toBe(false);
    expect(early.isBefore(late, "hour")).toBe(true);
  });

  test.each([
    ["year", "2026-01-01 00:00", "2026-12-31 23:59:59.999", "2027-01-01 00:00"],
    ["month", "2026-12-01 00:00", "2026-12-31 23:59:59.999", "2027-01-01 00:00"],
    ["week", "2026-11-29 00:00", "2026-12-05 23:59:59.999", "2026-12-06 00:00"],
    ["day", "2026-12-04 00:00", "2026-12-04 23:59:59.999", "2026-12-05 00:00"],
    ["hour", "2026-12-04 10:00", "2026-12-04 10:59:59.999", "2026-12-04 11:00"],
    ["minute", "2026-12-04 10:00", "2026-12-04 10:00:59.999", "2026-12-04 10:01"],
    ["second", "2026-12-04 10:00", "2026-12-04 10:00:00.999", "2026-12-04 10:00:01"],
  ] as const)("%s の境", (unit, first, last, next) => {
    expect(early.isSame(first, unit)).toBe(true);
    expect(early.isSame(last, unit)).toBe(true);
    expect(early.isSame(next, unit)).toBe(false);
    expect(early.isBefore(next, unit)).toBe(true);
    expect(early.isBefore(last, unit)).toBe(false);
    expect(intay(next).isAfter(early, unit)).toBe(true);
    expect(intay(first).subtract(1, "millisecond").isBefore(early, unit)).toBe(true);
  });

  test("週は日曜から始まる", () => {
    // 2026-12-05 は土曜、2026-12-06 は日曜
    expect(intay("2026-12-05").isSame("2026-12-06", "week")).toBe(false);
    expect(intay("2026-12-06").isSame("2026-12-12", "week")).toBe(true);
  });

  test("複数形と短縮形も受ける。date と D は day と同じ", () => {
    for (const unit of ["day", "days", "d", "date", "dates", "D"] as const) {
      expect(early.isSame(late, unit), unit).toBe(true);
      expect(early.isBefore("2026-12-05 00:00", unit), unit).toBe(true);
    }
    expect(early.isSame("2026-12-31", "M")).toBe(true);
    expect(early.isSame("2026-12-04 10:59", "m")).toBe(false);
    expect(early.isSame("2026-12-04 10:59", "h")).toBe(true);
    expect(early.isSame("2026-01-01", "y")).toBe(true);
    expect(early.isSame("2026-12-05", "w")).toBe(true);
  });

  test("一覧にない単位は TypeError。不正な日時でも同じ", () => {
    for (const method of METHODS) {
      const loose = early as unknown as Record<string, (other: unknown, unit: string) => boolean>;
      expect(() => loose[method]?.(late, "foo"), method).toThrow(TypeError);
      expect(() => loose[method]?.(late, "DAY"), method).toThrow(TypeError);
      expect(() => loose[method]?.(late, "quarter"), method).toThrow(TypeError);
      expect(() => loose[method]?.(late, ""), method).toThrow(TypeError);
      const invalid = intay(null) as unknown as typeof loose;
      expect(() => invalid[method]?.(late, "foo"), method).toThrow(TypeError);
    }
  });
});

describe("比べる相手", () => {
  test("生成と同じ入力を受ける", () => {
    expect(early.isSame("2026-12-04 10:00")).toBe(true);
    expect(early.isSame("2026-12-04T10:00:00")).toBe(true);
    expect(early.isSame(early.valueOf())).toBe(true);
    expect(early.isSame(early.toDate())).toBe(true);
    expect(early.isSame(early.clone())).toBe(true);
    expect(early.isSame(early)).toBe(true);
    expect(early.isBefore(early.valueOf() + 1)).toBe(true);
    expect(early.isAfter(new Date(early.valueOf() - 1))).toBe(true);
    expect(intay("2026-12-04T10:00:00Z").isSame("2026-12-04T19:00:00+09:00")).toBe(true);
  });

  test("ロケールが違っても、同じ時点なら同じ", () => {
    expect(early.locale("ja").isSame(early.locale("en"))).toBe(true);
  });

  test("省くと現在時刻と比べる", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 15, 7, 9, 123));
    const now = intay();
    expect(now.isSame()).toBe(true);
    expect(now.isSame(undefined)).toBe(true);
    expect(now.isSameOrBefore()).toBe(true);
    expect(now.isSameOrAfter()).toBe(true);
    expect(early.isBefore()).toBe(true);
    expect(early.isAfter()).toBe(false);
    expect(intay("2026-12-04 23:00").isAfter()).toBe(true);
    expect(early.isSame(undefined, "day")).toBe(true);
    expect(early.isSame(undefined, "hour")).toBe(false);
    expect(early.isBetween(undefined, "2026-12-01", "day", "[]")).toBe(true);
  });
});

describe("isBetween", () => {
  const start = "2026-12-04 10:00";
  const end = "2026-12-04 23:00";
  const middle = intay("2026-12-04 12:00");

  test("間にあれば true。省くと両端を含まない", () => {
    expect(middle.isBetween(start, end)).toBe(true);
    expect(early.isBetween(start, end)).toBe(false);
    expect(late.isBetween(start, end)).toBe(false);
    expect(intay("2026-12-04 09:59").isBetween(start, end)).toBe(false);
    expect(intay("2026-12-04 23:01").isBetween(start, end)).toBe(false);
  });

  test.each([
    ["()", false, false],
    ["[]", true, true],
    ["[)", true, false],
    ["(]", false, true],
  ] as const)("両端の指定 %s", (inclusivity, atStart, atEnd) => {
    expect(early.isBetween(start, end, null, inclusivity)).toBe(atStart);
    expect(late.isBetween(start, end, null, inclusivity)).toBe(atEnd);
    expect(middle.isBetween(start, end, null, inclusivity)).toBe(true);
    expect(intay("2026-12-04 09:59").isBetween(start, end, null, inclusivity)).toBe(false);
    expect(intay("2026-12-04 23:01").isBetween(start, end, null, inclusivity)).toBe(false);
  });

  test("両端の指定が null や undefined なら、両端を含まない", () => {
    expect(early.isBetween(start, end, null, null)).toBe(false);
    expect(early.isBetween(start, end, null, undefined)).toBe(false);
    expect(early.isBetween(start, end, undefined, undefined)).toBe(false);
    expect(middle.isBetween(start, end, null, null)).toBe(true);
  });

  test("a と b はどちらが先でもよい。1 文字目は a、2 文字目は b に効く", () => {
    expect(middle.isBetween(end, start)).toBe(true);
    expect(middle.isBetween(end, start, null, "[)")).toBe(true);
    // a は end。1 文字目の [ が効く
    expect(late.isBetween(end, start, null, "[)")).toBe(true);
    expect(early.isBetween(end, start, null, "[)")).toBe(false);
    expect(late.isBetween(end, start, null, "(]")).toBe(false);
    expect(early.isBetween(end, start, null, "(]")).toBe(true);
  });

  test("a と b が同じ時点のときは、両方を含むときだけ true", () => {
    expect(early.isBetween(start, start, null, "[]")).toBe(true);
    expect(early.isBetween(start, start, null, "[)")).toBe(false);
    expect(early.isBetween(start, start, null, "(]")).toBe(false);
    expect(early.isBetween(start, start, null, "()")).toBe(false);
    expect(middle.isBetween(start, start, null, "[]")).toBe(false);
  });

  test("単位を付けると、その単位で比べる", () => {
    const day = intay("2026-12-04 12:00");
    expect(day.isBetween("2026-12-04 18:00", "2026-12-05", "day", "[]")).toBe(true);
    expect(day.isBetween("2026-12-04 18:00", "2026-12-05", "day", "()")).toBe(false);
    expect(day.isBetween("2026-12-04 18:00", "2026-12-05", "day", "[)")).toBe(true);
    expect(day.isBetween("2026-12-04 18:00", "2026-12-05", "day", "(]")).toBe(false);
    expect(day.isBetween("2026-12-03 23:59", "2026-12-05 00:00", "day")).toBe(true);
    expect(day.isBetween("2026-11-30", "2026-12-31", "month")).toBe(false);
    expect(day.isBetween("2026-11-30", "2027-01-01", "month")).toBe(true);
    expect(day.isBetween("2026-12-01", "2026-12-31", "D", "[]")).toBe(true);
  });

  test("4 つ以外の両端の指定は TypeError", () => {
    const loose = middle as unknown as {
      isBetween(a: unknown, b: unknown, unit?: unknown, inclusivity?: unknown): boolean;
    };
    for (const inclusivity of ["", "[", "xx", "[]]", ")(", "][", 0, true, ["[", "]"]]) {
      expect(() => loose.isBetween(start, end, null, inclusivity), String(inclusivity)).toThrow(
        TypeError,
      );
    }
    expect(() => loose.isBetween(start, end, "foo", "[]")).toThrow(TypeError);
    const invalid = intay(null) as unknown as typeof loose;
    expect(() => invalid.isBetween(start, end, null, "xx")).toThrow(TypeError);
  });
});

describe("不正な日時が絡む比較", () => {
  const invalid = intay(null);
  const INVALID_INPUTS = [null, "abc", Number.NaN, new Date(Number.NaN), invalid] as const;

  test("常に false", () => {
    for (const method of METHODS) {
      for (const unit of [undefined, null, "day", "month"] as const) {
        for (const other of INVALID_INPUTS) {
          expect(early[method](other, unit), `${method} ${String(other)}`).toBe(false);
          expect(invalid[method](other, unit), `invalid ${method} ${String(other)}`).toBe(false);
        }
        expect(invalid[method](early, unit), method).toBe(false);
        expect(invalid[method](undefined, unit), method).toBe(false);
      }
    }
  });

  test("isBetween も、両端の指定によらず false", () => {
    for (const inclusivity of INCLUSIVITIES) {
      for (const unit of [null, "day"] as const) {
        expect(invalid.isBetween(early, late, unit, inclusivity)).toBe(false);
        expect(invalid.isBetween(null, null, unit, inclusivity)).toBe(false);
        expect(early.isBetween(null, null, unit, inclusivity)).toBe(false);
        expect(early.isBetween(null, late, unit, inclusivity)).toBe(false);
        expect(early.isBetween(early, "abc", unit, inclusivity)).toBe(false);
        expect(early.isBetween("abc", early, unit, inclusivity)).toBe(false);
      }
    }
  });

  test("型にない入力は、不正な日時として扱う", () => {
    const loose = early as unknown as { isSame(other: unknown): boolean };
    expect(loose.isSame([2026, 11, 4])).toBe(false);
    expect(loose.isSame({})).toBe(false);
    expect(loose.isSame(true)).toBe(false);
  });

  test("表せる範囲の端で、単位の最初の時点が範囲の外に出るときも false", () => {
    const first = intay(-8.64e15);
    expect(first.isValid()).toBe(true);
    expect(first.isSame(first)).toBe(true);
    expect(first.isSame(first, "year")).toBe(false);
    expect(first.isBefore(early, "year")).toBe(false);
  });
});

/** 比べる日時。月末・年末年始・うるう日と、3 つのタイムゾーンの夏時間の境を含む。 */
function points(): number[] {
  const texts = ["2024-02-29 12:00", "2025-12-31 23:59:59.999", "2027-01-01 00:00"];
  const two = (n: number) => String(n).padStart(2, "0");
  for (const month of [1, 2, 6, 12]) {
    for (const day of [1, 15, 28]) {
      for (const time of ["00:00", "11:59:59.999", "12:00", "23:59:59.999"]) {
        texts.push(`2026-${two(month)}-${two(day)} ${time}`);
      }
    }
  }
  // New_York は 3/8 と 11/1、Santiago は 4/5 と 9/6 が境
  for (const date of ["03-08", "11-01", "04-04", "04-05", "09-05", "09-06"]) {
    for (const hour of [0, 1, 2, 3, 12, 22, 23]) {
      for (const minute of ["00", "30"]) texts.push(`2026-${date} ${two(hour)}:${minute}`);
    }
  }
  const all = new Set<number>();
  for (const text of texts) {
    const ms = intay(text).valueOf();
    // 重複する時刻の 2 回目も入るように、1 時間後も足す
    for (const shift of [0, -1, 1_800_000, 3_600_000]) all.add(ms + shift);
  }
  return [...all].sort((a, b) => a - b);
}

/** 重複する時刻の 2 回目にいるか。 */
function isRepeated(ms: number): boolean {
  const timeZone = Temporal.Now.timeZoneId();
  const plain = Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(timeZone)
    .toPlainDateTime();
  return plain.toZonedDateTime(timeZone, { disambiguation: "earlier" }).epochMilliseconds !== ms;
}

/** `points()` の各点に、近い点と離れた点を組み合わせる。 */
function pairs(all: readonly number[]): [number, number, number][] {
  let seed = 7;
  const random = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) & 0x7fff_ffff;
    return all[seed % all.length] ?? 0;
  };
  const at = (index: number): number => all[(index + all.length) % all.length] ?? 0;
  return all.flatMap((a, i): [number, number, number][] => [
    [a, a, at(i + 1)],
    [a, at(i + 1), at(i + 2)],
    [a, at(i - 1), at(i + 1)],
    [a, at(i + 1), at(i - 1)],
    [a, random(), random()],
    [a, random(), at(i)],
  ]);
}

describe("比較の性質", () => {
  const all = points();

  test("前・同じ・後のどれか 1 つに決まる。向きを入れ替えると逆になる", () => {
    for (const [a, b] of pairs(all)) {
      const x = intay(a);
      const y = intay(b);
      for (const unit of [undefined, ...UNITS]) {
        const label = `${x.format()} ${y.format()} ${unit}`;
        const before = x.isBefore(y, unit);
        const same = x.isSame(y, unit);
        const after = x.isAfter(y, unit);
        expect([before, same, after].filter(Boolean), label).toHaveLength(1);
        expect(x.isSameOrBefore(y, unit), label).toBe(before || same);
        expect(x.isSameOrAfter(y, unit), label).toBe(after || same);
        expect(y.isAfter(x, unit), label).toBe(before);
        expect(y.isSame(x, unit), label).toBe(same);
        expect(y.isBefore(x, unit), label).toBe(after);
        // 単位で比べた結果は、startOf どうしの比較と同じ
        if (unit !== undefined) {
          expect(same, label).toBe(x.startOf(unit).valueOf() === y.startOf(unit).valueOf());
          expect(before, label).toBe(x.startOf(unit).valueOf() < y.startOf(unit).valueOf());
        }
      }
    }
  }, 30_000);

  test("自分自身とは、どの単位でも同じ", () => {
    for (const ms of all) {
      for (const unit of UNITS) expect(intay(ms).isSame(ms, unit), `${ms} ${unit}`).toBe(true);
    }
  });
});

describe("Day.js と同じ結果", () => {
  const all = points();

  test("夏時間の境を含む日時の組", () => {
    let compared = 0;
    for (const [a, b, c] of pairs(all)) {
      const [x, y, z] = [intay(a), intay(b), intay(c)];
      const [dx, dy, dz] = [dayjs(a), dayjs(b), dayjs(c)];
      for (const unit of [undefined, ...UNITS]) {
        // 重複する時刻の 2 回目は、単位を付けると結果が違う（BHV-7）。別のテストで確かめる
        const exact = unit === undefined || unit === "millisecond";
        if (!exact && [a, b, c].some(isRepeated)) continue;
        const label = `${x.format()} ${y.format()} ${z.format()} ${unit}`;
        for (const method of METHODS) {
          expect(x[method](y, unit), `${method} ${label}`).toBe(dx[method](dy, unit));
        }
        for (const inclusivity of INCLUSIVITIES) {
          expect(x.isBetween(y, z, unit, inclusivity), `isBetween ${inclusivity} ${label}`).toBe(
            dx.isBetween(dy, dz, unit, inclusivity),
          );
        }
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(10_000);
  });
});

describe("比較: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("重複する時刻の 1 回目と 2 回目は、別の時として比べる（BHV-7）", () => {
    // 2026-11-01 は 1 時台が 2 回ある
    const first = intay("2026-11-01T05:30:00Z");
    const second = intay("2026-11-01T06:30:00Z");
    expect(first.format("HH:mm Z")).toBe("01:30 -04:00");
    expect(second.format("HH:mm Z")).toBe("01:30 -05:00");

    expect(second.isSame(second, "hour")).toBe(true);
    expect(second.isSame(second, "minute")).toBe(true);
    expect(second.isBefore(second, "hour")).toBe(false);
    expect(first.isSame(second, "hour")).toBe(false);
    expect(first.isBefore(second, "hour")).toBe(true);
    expect(second.isAfter(first, "minute")).toBe(true);
    expect(first.isSame(second, "day")).toBe(true);
    expect(second.isSame(second.add(29, "minute"), "hour")).toBe(true);
    expect(second.isBefore(second.add(30, "minute"), "hour")).toBe(true);

    // Day.js は、2 回目の日時を「自分自身と同じ時ではない」と判定する
    expect(dayjs(second.valueOf()).isSame(second.valueOf(), "hour")).toBe(false);
    expect(dayjs(second.valueOf()).isBefore(second.valueOf(), "hour")).toBe(true);
  });

  test.runIf(newYork)("23 時間の日と 25 時間の日も、1 日として比べる", () => {
    expect(intay("2026-03-08 00:00").isSame("2026-03-08 23:59", "day")).toBe(true);
    expect(intay("2026-03-08 01:59").isSame("2026-03-08 03:00", "hour")).toBe(false);
    expect(intay("2026-11-01 00:00").isSame("2026-11-01 23:59", "day")).toBe(true);
    expect(intay("2026-11-01 23:59").isBefore("2026-11-02 00:00", "day")).toBe(true);
  });
});

describe("比較: 0 時に切り替わる夏時間（America/Santiago）", () => {
  const santiago = Temporal.Now.timeZoneId() === "America/Santiago";

  test.runIf(santiago)("23 時台が 2 回ある日は、2 回目の終わりまでが同じ日（BHV-7）", () => {
    // 2026-04-04 は 24 時に時計が 23 時へ戻る
    const noon = intay("2026-04-04 12:00");
    const second = intay("2026-04-05T03:30:00Z");
    expect(second.format("YYYY-MM-DD HH:mm Z")).toBe("2026-04-04 23:30 -04:00");
    expect(noon.isSame(second, "day")).toBe(true);
    expect(second.isSame(noon, "day")).toBe(true);
    expect(noon.isBefore(second, "day")).toBe(false);
    expect(noon.isSame(second, "week")).toBe(true);
    expect(second.isBefore("2026-04-05 00:00", "day")).toBe(true);

    // Day.js は、2 回目の 23 時台を次の日として比べる
    expect(dayjs("2026-04-04 12:00").isSame(second.valueOf(), "day")).toBe(false);
  });

  test.runIf(santiago)("0 時が存在しない日も、1 日として比べる", () => {
    expect(intay("2026-09-06 01:00").isSame("2026-09-06 23:59", "day")).toBe(true);
    expect(intay("2026-09-05 23:59").isBefore("2026-09-06 01:00", "day")).toBe(true);
  });
});
