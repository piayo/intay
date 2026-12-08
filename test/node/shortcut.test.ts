import { afterEach, describe, expect, test, vi } from "vitest";
import intay from "../../src/index.js";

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

  test("欄を読むときに 1 度だけ作って、控える", () => {
    const d = intay(MS);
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
