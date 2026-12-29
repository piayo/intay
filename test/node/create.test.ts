import { afterEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay, { createIntay, Intay } from "../../src/index.js";
import "../../src/locale/ja.js";

/** 型にない入力を渡すための形。 */
const loose = intay as unknown as (...args: unknown[]) => Intay;

afterEach(() => {
  vi.useRealTimers();
});

describe("現在時刻と null", () => {
  test("引数なしと undefined は現在時刻", () => {
    const before = Date.now();
    const values = [intay().valueOf(), intay(undefined).valueOf()];
    const after = Date.now();
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(before);
      expect(value).toBeLessThanOrEqual(after);
      expect(Number.isInteger(value)).toBe(true);
    }
    expect(intay()).toBeInstanceOf(Intay);
  });

  test("テストで時計を差し替えると、現在時刻もそれに従う", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T06:07:09.123Z"));
    expect(intay().toISOString()).toBe("2026-12-04T06:07:09.123Z");
  });

  test("null は不正な日時", () => {
    expect(intay(null).isValid()).toBe(false);
    expect(intay(null).valueOf()).toBeNaN();
  });
});

describe("unix", () => {
  test("エポック秒から作る。結果は参照実装と同じ", () => {
    for (const seconds of [
      0,
      1764824829,
      -1,
      1.5,
      1.0056,
      -0.5,
      8.64e12,
      8.64e12 + 1,
      Number.NaN,
    ]) {
      expect(intay.unix(seconds).valueOf(), String(seconds)).toBe(dayjs.unix(seconds).valueOf());
    }
    expect(intay.unix(intay("2026-12-04").unix()).format("YYYY-MM-DD")).toBe("2026-12-04");
  });

  test("ロケールは関数の既定", () => {
    expect(createIntay({ locale: "ja" }).unix(0).locale()).toBe("ja");
  });
});

describe("isIntay", () => {
  test("どの関数で作ったインスタンスでも true。不正な日時と Proxy も同じ", () => {
    const ja = createIntay({ locale: "ja" });
    for (const value of [intay(), intay(null), ja(), intay.utc(), new Proxy(intay(), {})]) {
      expect(intay.isIntay(value)).toBe(true);
      expect(ja.isIntay(value)).toBe(true);
    }
  });

  test("ほかの値は false", () => {
    const values = [undefined, null, 0, "2026-12-04", new Date(), {}, dayjs(), intay.duration(1)];
    for (const value of values) expect(intay.isIntay(value)).toBe(false);
  });

  test("型を絞り込む", () => {
    const value: unknown = intay("2026-12-04");
    expect(intay.isIntay(value) ? value.year() : 0).toBe(2026);
  });
});

describe("文字列（オフセットなし）", () => {
  const DATES = [
    "2026",
    "2026-12",
    "2026-1",
    "202612",
    "2026-12-04",
    "2026/12/04",
    "2026/12-04",
    "2026-12-4",
    "20261204",
    "2026-12-",
    "2024-02-29",
    "2026-02-30",
    "2026-13-01",
    "2026-00-10",
    "2026-12-00",
    "1970-01-01",
  ];
  const SEPARATORS = ["", "T", "t", " ", "  ", "T ", "\n"];
  const TIMES = [
    "",
    "10",
    "1",
    "10:20",
    "1020",
    "10:20:30",
    "102030",
    "1:2:3",
    "24:00",
    "10:60",
    "10:20:60",
    "25:61:61",
    "10:20:30.123",
    "10:20:30.123456789",
    "10:20:30:123",
    "10:20:30.",
    "10:20:",
    "10:20:30.000",
  ];
  const texts = DATES.flatMap((d) => SEPARATORS.flatMap((s) => TIMES.map((t) => `${d}${s}${t}`)));

  test(`Day.js と同じ形を、同じ結果で読む（${texts.length} 通り）`, () => {
    for (const text of texts) {
      expect(intay(text).valueOf(), JSON.stringify(text)).toBe(dayjs(text).valueOf());
    }
  });

  test("日付だけならその日の 0 時、時刻があればローカル時刻", () => {
    expect(intay("2026-12-04").valueOf()).toBe(new Date(2026, 11, 4).getTime());
    expect(intay("2026-12-04 10:20:30.123").valueOf()).toBe(
      new Date(2026, 11, 4, 10, 20, 30, 123).getTime(),
    );
  });

  test("範囲外の値は繰り上げ・繰り下げる", () => {
    expect(intay("2026-02-30").valueOf()).toBe(new Date(2026, 2, 2).getTime());
    expect(intay("2026-12-04 24:00").valueOf()).toBe(new Date(2026, 11, 5).getTime());
    expect(intay("2026-12-00").valueOf()).toBe(new Date(2026, 10, 30).getTime());
  });

  test("小数秒は桁数によらず秒の小数として読む（BHV-3）", () => {
    const at = (ms: number) => new Date(2026, 11, 4, 10, 20, 30, ms).getTime();
    expect(intay("2026-12-04 10:20:30.5").valueOf()).toBe(at(500));
    expect(intay("2026-12-04 10:20:30.12").valueOf()).toBe(at(120));
    expect(intay("2026-12-04 10:20:30.1239").valueOf()).toBe(at(123));
  });

  test("年が 0〜99 でも、その年として読む（BHV-3）", () => {
    expect(intay("0099-01-01").toISOString().slice(0, 4)).toMatch(/^00(98|99)$/);
    expect(intay("0099-06-15 12:00").toDate().getFullYear()).toBe(99);
  });

  test("読めない形は不正な日時", () => {
    const texts = [
      "",
      "abc",
      "2026-12-04x",
      "x2026-12-04",
      " 2026-12-04",
      "12-04-2026",
      "12026-01-01",
      "2026-12-04T10:20:30,5",
      "Dec 4 2026",
      "Fri, 04 Dec 2026 06:07:09 GMT",
      "1e3",
    ];
    for (const text of texts) expect(intay(text).isValid(), JSON.stringify(text)).toBe(false);
  });
});

describe("文字列（オフセット付き）", () => {
  const utc = Date.UTC(2026, 11, 4, 10, 20, 30);

  test.each([
    ["2026-12-04T10:20:30Z", utc],
    ["2026-12-04T10:20:30z", utc],
    ["2026-12-04 10:20:30Z", utc],
    ["2026-12-04T10:20Z", utc - 30_000],
    ["2026-12-04T19:20:30+09:00", utc],
    ["2026-12-04T19:20:30+0900", utc],
    ["2026-12-04T05:20:30-05:00", utc],
    ["2026-12-04T10:20:30.5Z", utc + 500],
    ["2026-12-04T10:20:30.123Z", utc + 123],
    ["2026-12-04T10:20:30.123999Z", utc + 123],
    ["1969-12-31T23:59:59.9999Z", -1],
  ])("%s はその時点", (text, expected) => {
    expect(intay(text).valueOf()).toBe(expected);
  });

  test("存在しない日付は不正な日時", () => {
    expect(intay("2026-02-30T00:00:00Z").isValid()).toBe(false);
    expect(intay("2026-12-04T25:00:00Z").isValid()).toBe(false);
  });
});

describe("数値と Date", () => {
  test("数値はエポックミリ秒。小数は切り捨てる", () => {
    expect(intay(0).valueOf()).toBe(0);
    expect(intay(1764824829123).valueOf()).toBe(1764824829123);
    expect(intay(1.5).valueOf()).toBe(1);
    expect(intay(-1.5).valueOf()).toBe(-1);
  });

  test("Date はその時点", () => {
    const date = new Date(2026, 11, 4, 10, 20, 30, 123);
    expect(intay(date).valueOf()).toBe(date.getTime());
  });

  test("表せない値は不正な日時", () => {
    for (const input of [Number.NaN, Infinity, -Infinity, 8.64e15 + 1, new Date(Number.NaN)]) {
      expect(intay(input).isValid(), String(input)).toBe(false);
    }
    expect(intay(8.64e15).isValid()).toBe(true);
  });
});

describe("インスタンス", () => {
  test("同じ日時の別インスタンスになる", () => {
    const a = intay("2026-12-04 10:20");
    const b = intay(a);
    expect(b).not.toBe(a);
    expect(b.valueOf()).toBe(a.valueOf());
    expect(intay(intay(null)).isValid()).toBe(false);
  });

  test("ロケールは渡したインスタンスのものを引き継ぐ", () => {
    const ja = createIntay({ locale: "ja" });
    expect(intay(ja()).locale()).toBe("ja");
  });
});

describe("toDate() を持つオブジェクト（BHV-14）", () => {
  const MS = 1764824829123;

  test("その時点の日時にする。ロケールは関数の既定", () => {
    const ja = createIntay({ locale: "ja" });
    for (const input of [dayjs(MS), dayjs(MS).locale("ja"), { toDate: () => new Date(MS) }]) {
      expect(intay(input).valueOf()).toBe(MS);
      expect(intay(input).locale()).toBe("en");
      expect(ja(input).locale()).toBe("ja");
    }
  });

  test("元の日時を変えても、作ったインスタンスは変わらない", () => {
    const source = new Date(MS);
    const d = intay({ toDate: () => source });
    source.setTime(0);
    expect(d.valueOf()).toBe(MS);
  });

  test("不正な日時は、不正な日時になる", () => {
    expect(intay(dayjs(null)).isValid()).toBe(false);
    expect(intay({ toDate: () => new Date(Number.NaN) }).isValid()).toBe(false);
  });

  test("toDate が関数でない、または Date を返さなければ、不正な日時", () => {
    for (const input of [{ toDate: MS }, { toDate: () => MS }, { toDate: () => null }]) {
      expect(loose(input).isValid()).toBe(false);
    }
  });

  test("書式を付けたときは、Date と同じく不正な日時", () => {
    expect(intay(dayjs(MS), "YYYY-MM-DD").isValid()).toBe(false);
  });

  test("比較・差分・相対時間の相手にも渡せる", () => {
    const d = intay("2026-12-04 12:00");
    const same = dayjs("2026-12-04 12:00");
    const next = dayjs("2026-12-05 12:00");
    expect(d.isSame(same)).toBe(true);
    expect(d.isSame(same, "day")).toBe(true);
    expect(d.isSame(same, "hour")).toBe(true);
    expect(d.isBefore(next)).toBe(true);
    expect(d.isBefore(next, "day")).toBe(true);
    expect(d.isSameOrAfter(next, "day")).toBe(false);
    expect(d.isBetween(same, next, "day", "[]")).toBe(true);
    expect(d.diff(next, "day")).toBe(-1);
    expect(d.diff(next, "month", true)).toBeCloseTo(-1 / 31);
    expect(d.from(next)).toBe("a day ago");
  });
});

describe("型にない入力", () => {
  test("配列・オブジェクト・真偽値などは不正な日時", () => {
    for (const input of [[], [2026, 11, 4], {}, true, false, 1n, Symbol("x"), () => 0]) {
      expect(loose(input).isValid(), String(input)).toBe(false);
    }
  });
});

describe("夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("存在しない時刻は、あとの時刻にずらす", () => {
    expect(intay("2026-03-08 02:30").toISOString()).toBe("2026-03-08T07:30:00.000Z");
  });

  test.runIf(newYork)("重複する時刻は、先の時刻にする", () => {
    expect(intay("2026-11-01 01:30").toISOString()).toBe("2026-11-01T05:30:00.000Z");
  });
});

describe("createIntay", () => {
  test("既定のロケールは関数ごとに独立している", () => {
    const ja = createIntay({ locale: "ja" });
    expect(intay.locale()).toBe("en");
    expect(ja.locale()).toBe("ja");
    expect(ja().locale()).toBe("ja");
    expect(intay().locale()).toBe("en");
  });

  test("locale(name) は新しいインスタンスを返し、元は変えない", () => {
    const ja = createIntay({ locale: "ja" })();
    const en = ja.locale("en");
    expect(en).not.toBe(ja);
    expect(en.locale()).toBe("en");
    expect(ja.locale()).toBe("ja");
    expect(en.valueOf()).toBe(ja.valueOf());
  });
});
