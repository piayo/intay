import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay, { createIntay, Intay } from "../../src/index.js";
import "../../src/locale/ja.js";

/** 型にない引数を渡すための形。 */
const loose = intay as unknown as (...args: unknown[]) => Intay;

const FULL = "YYYY-MM-DD HH:mm:ss.SSS";
/** ローカルの日時にして比べる。不正な日時は `Invalid Date`。 */
const read = (text: string, template: string, strict?: boolean): string =>
  intay(text, template, strict).format(FULL);

beforeEach(() => {
  // 書式にない欄は今日の日付で補うので、時計を止める
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 4, 15, 7, 9, 123));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("トークン", () => {
  test("数字のトークンを読む", () => {
    expect(read("2026-12-04", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04 10:20", "YYYY-MM-DD HH:mm")).toBe("2026-12-04 10:20:00.000");
    expect(read("2026-12-04 10:20:30", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-04 10:20:30.000");
    expect(read("2026-12-04T10:20:30.123", "YYYY-MM-DDTHH:mm:ss.SSS")).toBe(
      "2026-12-04 10:20:30.123",
    );
    expect(read("2026/9/8 7:6:5", "YYYY/M/D H:m:s")).toBe("2026-09-08 07:06:05.000");
    expect(read("20261204", "YYYYMMDD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026年12月4日", "YYYY年M月D日")).toBe("2026-12-04 00:00:00.000");
  });

  test("YYYY は 4 桁、MM と DD は 2 桁が要る", () => {
    expect(read("2026-9-8", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("2026-12-4", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("26-12-04", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("2026-12-04 10:20:30.12", "YYYY-MM-DD HH:mm:ss.SSS")).toBe("Invalid Date");
  });

  test("M・D と、時・分・秒のトークンは 1 桁でも 2 桁でも読む", () => {
    expect(read("2026-9-8", "YYYY-M-D")).toBe("2026-09-08 00:00:00.000");
    expect(read("2026-12-04", "YYYY-M-D")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04 9:05", "YYYY-MM-DD HH:mm")).toBe("2026-12-04 09:05:00.000");
    expect(read("10:5", "HH:mm")).toBe("2026-12-04 10:05:00.000");
    expect(read("10:20:300", "HH:mm:ss")).toBe("2026-12-04 10:20:30.000");
  });

  test("[...] の中と、トークンでない文字は読まない", () => {
    expect(read("2026-12-04T10:20", "YYYY-MM-DD[T]HH:mm")).toBe("2026-12-04 10:20:00.000");
    expect(read("2026-12-04T10:20", "YYYY-MM-DDTHH:mm")).toBe("2026-12-04 10:20:00.000");
    expect(read("2026年12月04日", "YYYY年MM月DD日")).toBe("2026-12-04 00:00:00.000");
  });

  test.each(["MMM D, YYYY", "MMMM", "YYYY-MM-DD Z", "ZZ"])(
    "読めないトークン %s は TypeError",
    (template) => {
      expect(() => intay("2026-12-04", template)).toThrow(TypeError);
    },
  );

  test.each(["Y", "S", "SS", "Do", "Q", "w", "ww", "z", "X", "x", "L", "LL", "LT", "LTS", "l"])(
    "読めないトークン %s は TypeError",
    (template) => {
      expect(() => intay("2026-12-04", template)).toThrow(TypeError);
      // 入力が文字列でなくても、書式の間違いは知らせる
      expect(() => loose(null, template)).toThrow(TypeError);
    },
  );
});

describe("2 桁の年と 12 時間の時", () => {
  const ja = createIntay({ locale: "ja" });

  test("YY は、69 からが 1900 年代、68 までが 2000 年代", () => {
    expect(read("26-12-04", "YY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("68/01/02", "YY/MM/DD", true)).toBe("2068-01-02 00:00:00.000");
    expect(read("69/01/02", "YY/MM/DD", true)).toBe("1969-01-02 00:00:00.000");
    expect(read("00/01/02", "YY/MM/DD", true)).toBe("2000-01-02 00:00:00.000");
    expect(read("6-12-04", "YY-MM-DD")).toBe("Invalid Date");
  });

  test("h・hh は 1〜2 桁の時。A・a があれば、24 時間の時にする", () => {
    const hour = (text: string, template: string, strict = false) =>
      intay(text, template, strict).hour();
    for (const [text, expected] of [
      ["12:05 AM", 0],
      ["1:05 AM", 1],
      ["11:05 AM", 11],
      ["12:05 PM", 12],
      ["1:05 PM", 13],
      ["11:05 PM", 23],
    ] as const) {
      expect(hour(text, "h:mm A", true), text).toBe(expected);
      expect(hour(text.toLowerCase(), "h:mm a", true), text).toBe(expected);
    }
    expect(hour("03:05", "hh:mm", true)).toBe(3);
    // 24 時間の時は、厳密でなければそのまま読む
    expect(hour("15:05", "hh:mm")).toBe(15);
    expect(hour("15:05 PM", "h:mm A")).toBe(15);
    expect(hour("15:05 PM", "h:mm A", true)).toBeNaN();
    expect(hour("PM", "A")).toBe(0);
  });

  test("A は、書式のどこにあってもよい。ロケールの名前で読む", () => {
    const text = "2026年12月4日 午後3時07分";
    const template = "YYYY年M月D日 Ah時mm分";
    expect(ja(text, template).format(FULL)).toBe("2026-12-04 15:07:00.000");
    expect(ja(text, template, true).format(FULL)).toBe("2026-12-04 15:07:00.000");
    expect(ja("3:05 PM", "h:mm A").isValid()).toBe(false);
    expect(read("3:05 午後", "h:mm A")).toBe("Invalid Date");
    expect(intay.tz("12/04/26 3:05 PM", "MM/DD/YY h:mm A", "Asia/Tokyo").format()).toBe(
      "2026-12-04T15:05:00+09:00",
    );
  });

  test("大文字と小文字は、厳密なときだけ区別する。午前午後がなければ、不正な日時", () => {
    expect(intay("3:05 pm", "h:mm A").hour()).toBe(15);
    expect(intay("3:05 PM", "h:mm a").hour()).toBe(15);
    expect(intay("3:05 pm", "h:mm A", true).isValid()).toBe(false);
    for (const text of ["3:05", "3:05 xx", "3:05 P"]) {
      expect(intay(text, "h:mm A").isValid(), text).toBe(false);
    }
  });

  test("書式にした文字列を、厳密に読み戻せる。Day.js が読めるものは、同じ結果", () => {
    const templates = [
      "YYYY-MM-DD hh:mm:ss A",
      "YY/M/D h:mm a",
      "A hh:mm YYYY-MM-DD",
      "YYYY-MM-DD Ah:mm",
      "YYYY年M月D日 A h時m分",
    ];
    for (const locale of ["ja", "en"] as const) {
      const create = createIntay({ locale });
      for (const template of templates) {
        for (let hour = 0; hour < 24; hour += 1) {
          const source = create(new Date(2026, 6, hour + 1, hour, 7));
          const text = source.format(template);
          expect(create(text, template, true).valueOf(), text).toBe(source.valueOf());
          const expected = dayjs(text, template, locale, true);
          if (expected.isValid()) expect(expected.valueOf(), text).toBe(source.valueOf());
        }
      }
    }
  });
});

test("Day.js は、ja の午後を午前として読む（Intay は午後として読む）", () => {
  const [text, template] = ["2026-12-04 03:07 午後", "YYYY-MM-DD hh:mm A"];
  expect(dayjs(text, template, "ja").hour()).toBe(3);
  expect(createIntay({ locale: "ja" })(text, template).hour()).toBe(15);
});

describe("書式にない欄", () => {
  test("今日の日付から補う。時刻は 0", () => {
    expect(read("10:20", "HH:mm")).toBe("2026-12-04 10:20:00.000");
    expect(read("06-15", "MM-DD")).toBe("2026-06-15 00:00:00.000");
    expect(read("15", "DD")).toBe("2026-12-15 00:00:00.000");
    expect(read("[x]", "[x]")).toBe("2026-12-04 00:00:00.000");
  });

  test("年か月があれば、日は 1 日。年があれば、月は 1 月", () => {
    expect(read("06", "MM")).toBe("2026-06-01 00:00:00.000");
    expect(read("2025", "YYYY")).toBe("2025-01-01 00:00:00.000");
    expect(read("2025-06", "YYYY-MM")).toBe("2025-06-01 00:00:00.000");
    expect(read("2025 10", "YYYY HH")).toBe("2025-01-01 10:00:00.000");
    expect(read("2025 15", "YYYY DD")).toBe("2025-01-15 00:00:00.000");
  });

  test("値が 0 の年・月・日は、ない欄として扱う", () => {
    expect(read("2025-00-10", "YYYY-MM-DD")).toBe("2025-01-10 00:00:00.000");
    expect(read("2025-06-00", "YYYY-MM-DD")).toBe("2025-06-01 00:00:00.000");
    expect(read("0000-06-15", "YYYY-MM-DD")).toBe("2026-06-15 00:00:00.000");
    expect(read("0000-00-00", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2025-00-10", "YYYY-MM-DD", true)).toBe("Invalid Date");
    expect(read("0000-06-15", "YYYY-MM-DD", true)).toBe("Invalid Date");
  });

  test("時計を差し替えると、補う日付もそれに従う", () => {
    vi.setSystemTime(new Date(2030, 0, 31, 12));
    expect(read("10:20", "HH:mm")).toBe("2030-01-31 10:20:00.000");
    expect(read("02", "MM")).toBe("2030-02-01 00:00:00.000");
  });
});

describe("厳密でない解析", () => {
  test("範囲外の値は繰り上げる", () => {
    expect(read("2026-02-30", "YYYY-MM-DD")).toBe("2026-03-02 00:00:00.000");
    expect(read("2026-13-01", "YYYY-MM-DD")).toBe("2027-01-01 00:00:00.000");
    expect(read("2026-12-32", "YYYY-MM-DD")).toBe("2027-01-01 00:00:00.000");
    expect(read("2026-12-04 24:00", "YYYY-MM-DD HH:mm")).toBe("2026-12-05 00:00:00.000");
    expect(read("2026-12-04 10:60", "YYYY-MM-DD HH:mm")).toBe("2026-12-04 11:00:00.000");
    expect(read("2026-12-04 10:20:60", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-04 10:21:00.000");
  });

  test("区切りは、文字を比べずに文字数だけ進める", () => {
    expect(read("2026/12/04", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026x12y04", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04", "YYYY/MM/DD")).toBe("2026-12-04 00:00:00.000");
    // 書式の区切りが長いと、数字も飛ばす
    expect(read("2026-12-04 10:20", "YYYY-MM-DD  HH:mm")).toBe("2026-12-04 00:20:00.000");
  });

  test("数字は、今の位置から後ろで最初に合うところを読む", () => {
    expect(read(" 2026-12-04", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026--12-04", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("12026-12-04", "YYYY-MM-DD")).toBe("1202-12-04 00:00:00.000");
  });

  test("最後のトークンより後ろは見ない", () => {
    expect(read("2026-12-04xyz", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04", "YYYY-MM")).toBe("2026-12-01 00:00:00.000");
    expect(read("2026-12-04 10:20", "YYYY-MM-DD")).toBe("2026-12-04 00:00:00.000");
  });

  test("トークンに合う数字がなければ、不正な日時", () => {
    expect(read("2026-12", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("abc", "YYYY-MM-DD")).toBe("Invalid Date");
    expect(read("２０２６-12-04", "YYYY-MM-DD")).toBe("Invalid Date");
  });

  test("部品が 1 つもない書式は、不正な日時", () => {
    expect(read("2026-12-04", "")).toBe("Invalid Date");
    expect(read("2026-12-04", "年")).toBe("Invalid Date");
    expect(read("2026-12-04", "T")).toBe("Invalid Date");
  });

  test("false と undefined は、厳密でない", () => {
    expect(read("2026/12/04", "YYYY-MM-DD", false)).toBe("2026-12-04 00:00:00.000");
    expect(read("2026/12/04", "YYYY-MM-DD", undefined)).toBe("2026-12-04 00:00:00.000");
  });
});

describe("厳密な解析", () => {
  test("同じ書式で出し直して、入力と一致すれば正しい日時", () => {
    expect(read("2026-12-04", "YYYY-MM-DD", true)).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04 10:20", "YYYY-MM-DD HH:mm", true)).toBe("2026-12-04 10:20:00.000");
    expect(read("10:20", "HH:mm", true)).toBe("2026-12-04 10:20:00.000");
    expect(read("2026-12", "YYYY-MM", true)).toBe("2026-12-01 00:00:00.000");
    expect(read("20261204", "YYYYMMDD", true)).toBe("2026-12-04 00:00:00.000");
    expect(read("2026年12月04日", "YYYY年MM月DD日", true)).toBe("2026-12-04 00:00:00.000");
    expect(read("2026-12-04T10:20", "YYYY-MM-DDTHH:mm", true)).toBe("2026-12-04 10:20:00.000");
    expect(read("2026-12-04T10:20", "YYYY-MM-DD[T]HH:mm", true)).toBe("2026-12-04 10:20:00.000");
    expect(read("2024-02-29", "YYYY-MM-DD", true)).toBe("2024-02-29 00:00:00.000");
  });

  test.each([
    ["2026-02-30", "YYYY-MM-DD", "存在しない日"],
    ["2026-02-29", "YYYY-MM-DD", "うるう年でない年の 2 月 29 日"],
    ["2026-13-01", "YYYY-MM-DD", "13 月"],
    ["2026-12-04 24:00", "YYYY-MM-DD HH:mm", "24 時"],
    ["2026-12-04 10:60", "YYYY-MM-DD HH:mm", "60 分"],
    ["2026/12/04", "YYYY-MM-DD", "区切りが違う"],
    ["2026-12-04xyz", "YYYY-MM-DD", "後ろに文字がある"],
    ["2026-12-04 ", "YYYY-MM-DD", "後ろに空白がある"],
    [" 2026-12-04", "YYYY-MM-DD", "前に空白がある"],
    ["2026-12-04", "YYYY-MM", "書式より長い"],
    ["2026-12-04 9:05", "YYYY-MM-DD HH:mm", "桁が足りない"],
    ["2026-12-04X10:20", "YYYY-MM-DD[T]HH:mm", "エスケープの中と違う"],
    ["", "YYYY-MM-DD", "空文字列"],
  ])("%s を %s で読むと不正な日時（%s）", (text, template) => {
    expect(read(text, template, true)).toBe("Invalid Date");
  });

  test("桁を揃えないトークンなら、1 桁の数字も一致する", () => {
    expect(read("2026-9-8 9:05", "YYYY-M-D H:mm", true)).toBe("2026-09-08 09:05:00.000");
    expect(read("2026-12-04 09:05", "YYYY-M-D H:mm", true)).toBe("Invalid Date");
  });

  test("出し直すときの名前は、ロケールに従う", () => {
    const ja = createIntay({ locale: "ja" });
    expect(ja("2026年12月4日(金)", "YYYY年M月D日(dd)", true).isValid()).toBe(true);
    expect(ja("2026年12月4日(木)", "YYYY年M月D日(dd)", true).isValid()).toBe(false);
    expect(intay("2026-12-04 Friday", "YYYY-MM-DD dddd", true).isValid()).toBe(true);
    expect(ja("2026-12-04 Friday", "YYYY-MM-DD dddd", true).isValid()).toBe(false);
  });

  test("書式どおりに出した文字列は、同じ書式で読み戻せる", () => {
    const templates = ["YYYY-MM-DD", "YYYY-MM-DD HH:mm", "HH:mm", "HH:mm:ss", "YYYY-MM"];
    for (const template of templates) {
      const text = intay("2026-07-05 09:30:45").format(template);
      expect(intay(text, template, true).format(template), template).toBe(text);
    }
  });
});

describe("年が 0001〜0099", () => {
  test("書いてある年にする", () => {
    expect(read("0099-06-15", "YYYY-MM-DD")).toBe("0099-06-15 00:00:00.000");
    expect(read("0001-01-01", "YYYY-MM-DD")).toBe("0001-01-01 00:00:00.000");
    expect(read("0099-06-15", "YYYY-MM-DD", true)).toBe("0099-06-15 00:00:00.000");
  });

  test("Day.js は 1900 年代にする。厳密なら不正な日時", () => {
    expect(dayjs("0099-06-15", "YYYY-MM-DD").format("YYYY-MM-DD")).toBe("1999-06-15");
    expect(dayjs("0099-06-15", "YYYY-MM-DD", true).isValid()).toBe(false);
  });
});

describe("入力と引数", () => {
  test("文字列でない入力に書式を付けると、不正な日時", () => {
    for (const input of [20261204, new Date(), null, undefined, {}, ["2026-12-04"]]) {
      expect(loose(input, "YYYY-MM-DD").isValid(), String(input)).toBe(false);
      expect(loose(input, "YYYYMMDD", true).isValid(), String(input)).toBe(false);
    }
  });

  test("インスタンスは、書式があっても同じ日時とロケールで複製する", () => {
    const source = createIntay({ locale: "ja" })("2026-12-04 10:20");
    const copy = intay(source, "YYYY", true);
    expect(copy).not.toBe(source);
    expect(copy.valueOf()).toBe(source.valueOf());
    expect(copy.locale()).toBe("ja");
  });

  test("作ったインスタンスは、関数のロケールを持つ", () => {
    expect(createIntay({ locale: "ja" })("2026-12-04", "YYYY-MM-DD").locale()).toBe("ja");
    expect(createIntay({ locale: "ja" })("x", "YYYY-MM-DD").locale()).toBe("ja");
  });

  test("書式が undefined か null なら、書式なしで読む", () => {
    expect(loose("2026-12-04T10:20", undefined).format(FULL)).toBe("2026-12-04 10:20:00.000");
    expect(loose("2026-12-04T10:20", null).format(FULL)).toBe("2026-12-04 10:20:00.000");
    expect(loose("2026-12-04T10:20", undefined, true).format(FULL)).toBe("2026-12-04 10:20:00.000");
  });

  test("書式の配列と、文字列でない書式は TypeError", () => {
    expect(() => loose("2026-12-04", ["YYYY-MM-DD", "YYYY/MM/DD"])).toThrow(TypeError);
    expect(() => loose("2026-12-04", 123)).toThrow(TypeError);
    expect(() => loose("2026-12-04", {})).toThrow(TypeError);
    expect(() => loose("2026-12-04", true)).toThrow(TypeError);
  });

  test("3 番目の引数のロケール名と、真偽値でない値は TypeError", () => {
    expect(() => loose("2026-12-04", "YYYY-MM-DD", "ja")).toThrow(TypeError);
    expect(() => loose("2026-12-04", "YYYY-MM-DD", "ja", true)).toThrow(TypeError);
    expect(() => loose("2026-12-04", "YYYY-MM-DD", 1)).toThrow(TypeError);
    expect(() => loose("2026-12-04", "YYYY-MM-DD", null)).toThrow(TypeError);
    // インスタンスや、書式なしでも知らせる
    expect(() => loose(intay(), "YYYY-MM-DD", "ja")).toThrow(TypeError);
    expect(() => loose("2026-12-04", undefined, "ja")).toThrow(TypeError);
  });
});

describe("夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";
  const TEMPLATE = "YYYY-MM-DD HH:mm";

  test.runIf(newYork)("存在しない時刻は、あとの時刻にずらす。厳密なら不正な日時", () => {
    expect(intay("2026-03-08 02:30", TEMPLATE).toISOString()).toBe("2026-03-08T07:30:00.000Z");
    expect(intay("2026-03-08 02:30", TEMPLATE, true).isValid()).toBe(false);
  });

  test.runIf(newYork)("重複する時刻は、先の時刻にする", () => {
    expect(intay("2026-11-01 01:30", TEMPLATE).toISOString()).toBe("2026-11-01T05:30:00.000Z");
    expect(intay("2026-11-01 01:30", TEMPLATE, true).toISOString()).toBe(
      "2026-11-01T05:30:00.000Z",
    );
  });
});

describe("Day.js との比較", () => {
  /** 再現できる乱数。 */
  function random(seed: number): (below: number) => number {
    let state = seed;
    return (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return state % below;
    };
  }

  const TOKENS = "YYYY YY M MM D DD H HH h hh m mm s ss SSS".split(" ");
  /** 区切り、エスケープ、トークンでない文字。 */
  const BETWEEN = [
    "-",
    "/",
    ":",
    " ",
    ".",
    ",",
    "(",
    ")",
    "_",
    "  ",
    "",
    "T",
    "年",
    "月",
    "日",
  ].concat(["[T]", "[at]", "[]", "dddd", "d"]);
  const TEMPLATES = [
    "YYYY-MM-DD",
    "YYYY-MM-DD HH:mm",
    "YYYY-MM-DD HH:mm:ss",
    "YYYY-MM-DDTHH:mm:ss.SSS",
    "YYYY-MM-DD[T]HH:mm",
    "YYYY/MM/DD",
    "YYYYMMDD",
    "YYYY-MM",
    "YYYY年M月D日",
    "YYYY年MM月DD日(dd)",
    "M/D/YYYY",
    "D.M.YYYY H:m:s",
    "HH:mm",
    "HH:mm:ss",
    "MM-DD",
    "YYYY HH",
    "YYYY",
    "MM",
    "DD",
    "[x]",
    "-",
    "年",
    "",
  ];
  const TEXTS = [
    "2026-12-04",
    "2026-02-30",
    "2026-13-01",
    "2026-12-32",
    "2026-12-04 24:00",
    "2026-12-04 25:00",
    "2026-12-04 10:60",
    "2026-00-10",
    "2026-12-00",
    "0000-01-01",
    "2026-9-8",
    "10:20",
    "10:5",
    "10:20:300",
    "12-04",
    "04",
    "12",
    "31",
    "02",
    "2026",
    "2026 10",
    "2026-12",
    "",
    "abc",
    "２０２６-12-04",
    "20261204",
    "2026120410",
    "12026-12-04",
    " 2026-12-04",
    "2026--12-04",
    "2026x12y04",
    // 夏時間の境（America/New_York と America/Santiago）
    "2026-03-08 02:30",
    "2026-11-01 01:30",
    "2026-04-04 23:30",
    "2026-09-06 00:30",
  ];
  const CHARS = [..."0123456789-/: .T年月日x金"];
  /** 標準時ができたあとの年。それより前は、オフセットの丸めが違う。 */
  const YEARS = [2026, 2026, 2026, 2024, 2000, 1999, 1970, 1900, 9999];

  const ROUNDS = 4000;

  describe.each(["ja", "en"] as const)("%s", (locale) => {
    const create = createIntay({ locale });

    // 今日の日付で補う欄が変わるよう、月末と年末でも確かめる
    test.each([
      [new Date(2026, 11, 4, 15, 7, 9, 123), 1],
      [new Date(2026, 0, 31, 23, 59, 59, 999), 2],
      [new Date(2027, 11, 31, 0, 0, 0, 0), 3],
    ])("今日が %s のとき", (now, seed) => {
      vi.setSystemTime(now);
      const next = random(seed);
      const pick = <T>(list: readonly T[]): T => list[next(list.length)] as T;

      const template = (): string => {
        if (next(3) === 0) return pick(TEMPLATES);
        let text = pick(TOKENS);
        for (let i = next(5); i > 0; i -= 1) text += pick(BETWEEN) + pick(TOKENS);
        // `MM` と `M` が隣り合うと、読めないトークン `MMM` になる
        text = text.replace(/M{3,}/g, "MM");
        return next(6) === 0 ? text + pick(BETWEEN) : text;
      };
      /** 書式どおりの文字列を作り、1 文字だけ崩す。 */
      const broken = (format: string): string => {
        const date = new Date(pick(YEARS), next(12), 1 + next(31), next(24), next(60), next(60));
        const text = dayjs(date.getTime() + next(1000))
          .locale(locale)
          .format(format || "YYYY");
        const at = next(text.length + 1);
        switch (next(6)) {
          case 0:
            return text;
          case 1:
            return text + pick(CHARS);
          case 2:
            return pick(CHARS) + text;
          case 3:
            return text.slice(0, at) + pick(CHARS) + text.slice(at);
          case 4:
            return text.slice(0, at) + text.slice(at + 1);
          default:
            return text.slice(0, at) + pick(CHARS) + text.slice(at + 1);
        }
      };
      const input = (format: string): string => {
        const kind = next(10);
        if (kind < 5) return broken(format);
        if (kind < 7) return pick(TEXTS);
        let text = "";
        for (let i = next(18); i > 0; i -= 1) text += pick(CHARS);
        return text;
      };

      const problems: string[] = [];
      let compared = 0;
      let valid = 0;
      for (let round = 0; round < ROUNDS; round += 1) {
        const format = template();
        const text = input(format);
        for (const strict of [false, true]) {
          const actual = create(text, format, strict);
          // 年が 0001〜0099 の結果は、Day.js と違うと決めている（BHV-6）
          if (actual.year() < 100) continue;
          const expected = dayjs(text, format, locale, strict);
          compared += 1;
          if (actual.isValid()) valid += 1;
          if (!Object.is(actual.valueOf(), expected.valueOf())) {
            problems.push(
              `${JSON.stringify(text)} ${JSON.stringify(format)} strict=${strict}: ` +
                `Day.js ${expected.format(FULL)} / Intay ${actual.format(FULL)}`,
            );
          }
        }
      }
      expect(problems.slice(0, 20)).toEqual([]);
      // 比べた組み合わせが、正しい日時と不正な日時の両方を十分に含むこと
      expect(compared).toBeGreaterThan(ROUNDS);
      expect(valid).toBeGreaterThan(ROUNDS / 4);
      expect(compared - valid).toBeGreaterThan(ROUNDS / 4);
    });
  });
});
