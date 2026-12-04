import { describe, expect, test } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay from "../../src/index.js";

const base = intay("2026-12-04 15:07:09.123");
const morning = intay("2026-12-04 00:05:06.007");

/** `Date` から求めた、その時点のオフセット（分）。 */
const offsetOf = (text: string): [sign: string, hours: string, minutes: string] => {
  const minutes = -new Date(text).getTimezoneOffset();
  const abs = Math.abs(minutes);
  const two = (n: number) => String(n).padStart(2, "0");
  return [minutes < 0 ? "-" : "+", two(Math.trunc(abs / 60)), two(abs % 60)];
};

describe("format: 数字と記号のトークン", () => {
  test.each([
    ["YYYY", "2026"],
    ["YY", "26"],
    ["M", "12"],
    ["MM", "12"],
    ["D", "4"],
    ["DD", "04"],
    ["d", "5"],
    ["H", "15"],
    ["HH", "15"],
    ["h", "3"],
    ["hh", "03"],
    ["m", "7"],
    ["mm", "07"],
    ["s", "9"],
    ["ss", "09"],
    ["SSS", "123"],
  ])("%s", (template, expected) => {
    expect(base.format(template)).toBe(expected);
  });

  test("桁を揃えるトークンは 0 で埋める", () => {
    expect(morning.format("HH:mm:ss.SSS")).toBe("00:05:06.007");
    expect(morning.format("H:m:s")).toBe("0:5:6");
    expect(intay("2026-01-02").format("YYYY-MM-DD M/D")).toBe("2026-01-02 1/2");
  });

  test("12 時間制では、0 時と 12 時が 12 になる", () => {
    expect(morning.format("h hh")).toBe("12 12");
    expect(intay("2026-12-04 12:00").format("h hh")).toBe("12 12");
    expect(intay("2026-12-04 23:00").format("h hh")).toBe("11 11");
  });

  test("d は曜日の数。日曜が 0", () => {
    expect(intay("2026-12-06").format("d")).toBe("0");
    expect(intay("2026-12-05").format("d")).toBe("6");
  });

  test("Z と ZZ はオフセット", () => {
    const [sign, hours, minutes] = offsetOf("2026-12-04T15:07:09");
    expect(base.format("Z")).toBe(`${sign}${hours}:${minutes}`);
    expect(base.format("ZZ")).toBe(`${sign}${hours}${minutes}`);
  });

  test("年は 4 桁に揃える。5 桁以上はそのまま出す", () => {
    expect(intay("0099-06-15").format("YYYY YY")).toBe("0099 99");
    expect(intay("0005-06-15").format("YYYY YY")).toBe("0005 5");
    expect(intay(Date.UTC(12026, 5, 15)).format("YYYY YY")).toBe("12026 26");
  });
});

describe("format: テンプレート", () => {
  test("省くと YYYY-MM-DDTHH:mm:ssZ。空文字列も同じ", () => {
    const [sign, hours, minutes] = offsetOf("2026-12-04T15:07:09");
    const expected = `2026-12-04T15:07:09${sign}${hours}:${minutes}`;
    expect(base.format()).toBe(expected);
    expect(base.format("")).toBe(expected);
    expect(base.format(undefined)).toBe(expected);
  });

  test("[...] の中はそのまま出す", () => {
    expect(base.format("[YYYY] YYYY")).toBe("YYYY 2026");
    expect(base.format("[x][y]")).toBe("xy");
    expect(base.format("[[x]]")).toBe("[x]");
    expect(base.format("HH[h]mm[m]")).toBe("15h07m");
  });

  test("閉じていない括弧と空の括弧は、ただの文字", () => {
    expect(base.format("[YYYY")).toBe("[2026");
    expect(base.format("[]")).toBe("[]");
    expect(base.format("YYYY]")).toBe("2026]");
  });

  test("トークンでない文字は、そのまま出す", () => {
    expect(base.format("YYYY-MM-DDTHH:mm:ss")).toBe("2026-12-04T15:07:09");
    expect(base.format("YYYY年M月D日 H時m分")).toBe("2026年12月4日 15時7分");
    expect(base.format("Q X x w k E z S SS")).toBe("Q X x w k E z S SS");
  });

  test("長いトークンから先に当てる", () => {
    expect(base.format("YYY")).toBe("26Y");
    expect(base.format("YYYYY")).toBe("2026Y");
    expect(base.format("YYYYYY")).toBe("202626");
    expect(base.format("DDD")).toBe("044");
    expect(base.format("HHH")).toBe("1515");
    expect(base.format("SSSS")).toBe("123S");
    expect(base.format("YYYYMMDDHHmmssSSS")).toBe("20261204150709123");
  });

  test("不正な日時は Invalid Date", () => {
    expect(intay(null).format()).toBe("Invalid Date");
    expect(intay("abc").format("YYYY-MM-DD")).toBe("Invalid Date");
  });

  test("名前を出すトークンは、まだ TypeError", () => {
    for (const template of ["MMM", "MMMM", "dd", "ddd", "dddd", "A", "a"]) {
      expect(() => base.format(template), template).toThrow(TypeError);
    }
  });
});

describe("format: Day.js と同じ結果", () => {
  const TEXTS = [
    "2026-12-04 15:07:09.123",
    "2026-12-04 00:05:06.007",
    "2026-01-01 12:00:00",
    "2024-02-29 23:59:59.999",
    "2026-07-05 09:30",
    "1999-12-31 01:02:03.004",
    "2026-03-08 03:30",
    "2026-11-01 01:30",
  ];
  const TEMPLATES = [
    undefined,
    "",
    "YYYY-MM-DD HH:mm:ss.SSS Z ZZ",
    "YY/M/D H:m:s d",
    "h hh",
    "[YYYY] YYYY [[x]] [",
    "YYY YYYYY DDD HHH hhh mmm sss SSSS ZZZ",
    "YYYY年MM月DD日T",
  ];

  test.each(TEXTS)("%s", (text) => {
    for (const template of TEMPLATES) {
      expect(intay(text).format(template), String(template)).toBe(dayjs(text).format(template));
    }
  });
});
