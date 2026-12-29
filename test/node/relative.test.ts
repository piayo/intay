import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";

const ja = createIntay({ locale: "ja" });
const en = createIntay({ locale: "en" });

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 夏時間の境から離れた日時。3 つのタイムゾーンのどれでも、前後 2 か月に切り替えがない。 */
const BASE = "2026-07-17 12:00";
const base = ja(BASE);
/** 基準の `ms` ミリ秒後を、基準から見て言い表す。 */
const after = (ms: number, locale: "ja" | "en" = "ja"): string =>
  (locale === "ja" ? ja : en)(base.valueOf() + ms).from(base);

afterEach(() => {
  vi.useRealTimers();
});

describe("from", () => {
  test("相手から見たこの日時を言い表す", () => {
    expect(base.subtract(3, "day").from(base)).toBe("3日前");
    expect(base.add(3, "day").from(base)).toBe("3日後");
    expect(base.from(base.add(3, "day"))).toBe("3日前");
    expect(en(BASE).subtract(3, "day").from(base)).toBe("3 days ago");
    expect(en(BASE).add(3, "day").from(base)).toBe("in 3 days");
  });

  test("差が 0 のときは過去として扱う", () => {
    expect(base.from(base)).toBe("数秒前");
    expect(base.to(base)).toBe("数秒前");
    expect(en(BASE).from(base)).toBe("a few seconds ago");
    expect(after(1)).toBe("数秒後");
    expect(after(-1)).toBe("数秒前");
  });

  // 差は四捨五入してから判定するので、境は半分ずれたところにある
  test.each([
    [1, "数秒", "a few seconds"],
    [44 * SECOND, "数秒", "a few seconds"],
    [44.5 * SECOND - 1, "数秒", "a few seconds"],
    [44.5 * SECOND, "1分", "a minute"],
    [89 * SECOND, "1分", "a minute"],
    [90 * SECOND - 1, "1分", "a minute"],
    [90 * SECOND, "2分", "2 minutes"],
    [44 * MINUTE, "44分", "44 minutes"],
    [44.5 * MINUTE - 1, "44分", "44 minutes"],
    [44.5 * MINUTE, "1時間", "an hour"],
    [89 * MINUTE, "1時間", "an hour"],
    [90 * MINUTE - 1, "1時間", "an hour"],
    [90 * MINUTE, "2時間", "2 hours"],
    [21 * HOUR, "21時間", "21 hours"],
    [21.5 * HOUR - 1, "21時間", "21 hours"],
    [21.5 * HOUR, "1日", "a day"],
    [35 * HOUR, "1日", "a day"],
    [36 * HOUR - 1, "1日", "a day"],
    [36 * HOUR, "2日", "2 days"],
    [25 * DAY, "25日", "25 days"],
    [25.5 * DAY - 1, "25日", "25 days"],
    [25.5 * DAY, "1ヶ月", "a month"],
    [45 * DAY, "1ヶ月", "a month"],
    [45.5 * DAY - 1, "1ヶ月", "a month"],
  ] as const)("%d ミリ秒の差", (ms, japanese, english) => {
    expect(after(ms)).toBe(`${japanese}後`);
    expect(after(-ms)).toBe(`${japanese}前`);
    expect(after(ms, "en")).toBe(`in ${english}`);
    expect(after(-ms, "en")).toBe(`${english} ago`);
    expect(ja(base.valueOf() + ms).from(base, true)).toBe(japanese);
    expect(en(base.valueOf() - ms).from(base, true)).toBe(english);
  });

  test("45.5 日以上でも、1.5 か月未満なら 1ヶ月", () => {
    // 7/17 の 46 日後は 9/1。月の差は 1.48
    expect(ja("2026-09-01 12:00").from(base)).toBe("1ヶ月後");
    expect(ja("2026-09-01 12:00").diff(base, "month", true)).toBeLessThan(1.5);
    expect(ja("2026-09-02 12:00").from(base)).toBe("2ヶ月後");
    // 12/4 の 46 日後は 1/19。月の差はちょうど 1.5
    expect(ja("2027-01-19").from("2026-12-04")).toBe("2ヶ月後");
    // 45 日までは、月の差が 1.5 以上でも 1ヶ月
    expect(ja("2026-03-18").from("2026-02-01")).toBe("1ヶ月後");
    expect(ja("2026-03-18").diff("2026-02-01", "month", true)).toBeGreaterThan(1.5);
  });

  test("月と年", () => {
    const d = ja("2026-12-04");
    expect(d.add(2, "month").from(d)).toBe("2ヶ月後");
    expect(d.add(10, "month").from(d)).toBe("10ヶ月後");
    expect(d.add(10, "month").add(14, "day").from(d)).toBe("10ヶ月後");
    expect(d.add(10, "month").add(16, "day").from(d)).toBe("1年後");
    expect(d.add(11, "month").from(d)).toBe("1年後");
    expect(d.add(17, "month").from(d)).toBe("1年後");
    expect(d.add(18, "month").subtract(1, "day").from(d)).toBe("1年後");
    expect(d.add(18, "month").from(d)).toBe("2年後");
    expect(d.add(29, "month").from(d)).toBe("2年後");
    expect(d.add(30, "month").from(d)).toBe("3年後");
    expect(d.subtract(100, "year").from(d)).toBe("100年前");
    expect(d.locale("en").subtract(10, "month").from(d)).toBe("10 months ago");
    expect(d.locale("en").subtract(11, "month").from(d)).toBe("a year ago");
    expect(d.locale("en").add(5, "year").from(d)).toBe("in 5 years");
  });

  test("withoutSuffix が真なら、前・後を付けない", () => {
    const later = base.add(3, "day");
    expect(base.from(later, true)).toBe("3日");
    expect(later.from(base, true)).toBe("3日");
    expect(base.from(later, false)).toBe("3日前");
    expect(base.from(later, undefined)).toBe("3日前");
    const loose = base as unknown as { from(other: unknown, withoutSuffix: unknown): string };
    expect(loose.from(later, 1)).toBe("3日");
    expect(loose.from(later, "x")).toBe("3日");
    expect(loose.from(later, 0)).toBe("3日前");
    expect(loose.from(later, null)).toBe("3日前");
  });

  test("相手には、生成と同じ入力を渡せる", () => {
    expect(base.from("2026-07-14 12:00")).toBe("3日後");
    expect(base.from(base.valueOf() - HOUR)).toBe("1時間後");
    expect(base.from(new Date(base.valueOf() + 2 * HOUR))).toBe("2時間前");
    expect(base.from(base.clone())).toBe("数秒前");
  });

  test("日時を作ってすぐでも、欄を読んだあとでも、写しでも同じ", () => {
    for (const ms of [20 * SECOND, 5 * MINUTE, 3 * HOUR, 3 * DAY, 60 * DAY, 800 * DAY]) {
      const make = (time: number) => ja(time);
      const read = (time: number) => {
        const d = ja(time);
        d.daysInMonth();
        return d;
      };
      const copy = (time: number) =>
        Object.assign(Object.create(Object.getPrototypeOf(base)) as typeof base, ja(time));
      const expected = read(base.valueOf() + ms).from(read(base.valueOf()));
      for (const self of [make, copy]) {
        for (const other of [make, read, copy]) {
          expect(self(base.valueOf() + ms).from(other(base.valueOf()))).toBe(expected);
          expect(other(base.valueOf()).to(self(base.valueOf() + ms))).toBe(expected);
        }
      }
    }
  });

  test("自分のロケールで言い表す。相手のロケールは見ない", () => {
    const later = base.add(3, "day");
    expect(base.from(later.locale("en"))).toBe("3日前");
    expect(base.locale("en").from(later)).toBe("3 days ago");
    expect(base.locale("en").to(later)).toBe("in 3 days");
    expect(base.locale("en").add(1, "hour").from(base)).toBe("in an hour");
  });
});

describe("to", () => {
  test("この日時から見た相手を言い表す。from の逆向き", () => {
    const later = base.add(3, "day");
    expect(base.to(later)).toBe("3日後");
    expect(later.to(base)).toBe("3日前");
    expect(base.to(later, true)).toBe("3日");
    expect(base.to(later)).toBe(later.from(base));
    expect(base.to("2026-07-17 13:30")).toBe("2時間後");
    expect(en(BASE).to(later)).toBe("in 3 days");
  });
});

describe("fromNow・toNow", () => {
  test("現在時刻と比べる。相手を省いた from・to も同じ", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 15, 7, 9, 123));
    const past = ja("2026-12-01 15:07:09.123");
    expect(past.fromNow()).toBe("3日前");
    expect(past.fromNow(true)).toBe("3日");
    expect(past.toNow()).toBe("3日後");
    expect(past.toNow(true)).toBe("3日");
    expect(past.from()).toBe("3日前");
    expect(past.from(undefined, true)).toBe("3日");
    expect(past.to()).toBe("3日後");
    expect(ja().fromNow()).toBe("数秒前");
    expect(ja().add(90, "minute").fromNow()).toBe("2時間後");
    expect(en("2025-06-04").fromNow()).toBe("2 years ago");
    expect(en("2025-06-04").toNow()).toBe("in 2 years");
  });
});

describe("相対時間: 不正な日時", () => {
  const invalid = ja(null);

  test("どちらかが不正なら Invalid Date（BHV-9）", () => {
    for (const withoutSuffix of [undefined, false, true]) {
      expect(invalid.from(base, withoutSuffix)).toBe("Invalid Date");
      expect(invalid.to(base, withoutSuffix)).toBe("Invalid Date");
      expect(base.from(invalid, withoutSuffix)).toBe("Invalid Date");
      expect(base.to(invalid, withoutSuffix)).toBe("Invalid Date");
      expect(base.from(null, withoutSuffix)).toBe("Invalid Date");
      expect(base.to("abc", withoutSuffix)).toBe("Invalid Date");
      expect(invalid.from(invalid, withoutSuffix)).toBe("Invalid Date");
      expect(invalid.fromNow(withoutSuffix)).toBe("Invalid Date");
      expect(invalid.toNow(withoutSuffix)).toBe("Invalid Date");
    }
    expect(en(null).fromNow()).toBe("Invalid Date");
  });

  test("型にない入力は、不正な日時として扱う", () => {
    const loose = base as unknown as { from(other: unknown): string };
    expect(loose.from([2026, 6, 17])).toBe("Invalid Date");
    expect(loose.from({})).toBe("Invalid Date");
  });

  test("表せる範囲の端で、月の差を数えられないときも Invalid Date", () => {
    const last = en(8.64e15);
    const first = en(-8.64e15);
    expect(last.from(last)).toBe("a few seconds ago");
    expect(last.from(last.subtract(3, "day"))).toBe("in 3 days");
    expect(last.from(first)).toBe("Invalid Date");
  });
});

/** 起点。月末・うるう日と、3 つのタイムゾーンの夏時間の境を含む。 */
function starts(): number[] {
  const texts = ["2024-02-29 12:00", "2026-12-31 23:59", "2027-01-01 00:00"];
  for (const month of ["01", "02", "03", "07", "10", "12"]) {
    for (const day of ["01", "17", "28"]) {
      for (const time of ["00:00", "10:30", "23:59"]) texts.push(`2026-${month}-${day} ${time}`);
    }
  }
  // New_York は 3/8 と 11/1、Santiago は 4/5 と 9/6 が境
  for (const date of ["03-07", "03-08", "11-01", "04-04", "04-05", "09-05", "09-06"]) {
    for (const hour of ["00", "01", "02", "12", "23"]) texts.push(`2026-${date} ${hour}:30`);
  }
  // 重複する時刻の 2 回目も入るように、1 時間後も足す
  return texts.flatMap((text) => {
    const ms = en(text).valueOf();
    return [ms, ms + HOUR];
  });
}

/** 起点からの差。境の前後を含む。 */
const OFFSETS = [
  0,
  1,
  44 * SECOND,
  44.5 * SECOND,
  89.5 * SECOND,
  90 * SECOND,
  44 * MINUTE,
  44.5 * MINUTE,
  89.5 * MINUTE,
  90 * MINUTE,
  21 * HOUR,
  21.5 * HOUR,
  23 * HOUR,
  24 * HOUR,
  25 * HOUR,
  35 * HOUR,
  35.5 * HOUR,
  36 * HOUR,
  47 * HOUR,
  25 * DAY,
  25.5 * DAY,
  26 * DAY,
  45 * DAY,
  45.5 * DAY,
  46 * DAY,
  47 * DAY,
  60 * DAY,
  315 * DAY,
  320 * DAY,
  330 * DAY,
  530 * DAY,
  540 * DAY,
  550 * DAY,
  4000 * DAY,
];

describe.each(["ja", "en"] as const)("Day.js と同じ結果（%s）", (locale) => {
  const intay = locale === "ja" ? ja : en;
  beforeAll(() => {
    dayjs.locale(locale);
  });

  test("境の前後の差を、夏時間の境を含む起点から", () => {
    const outputs = new Set<string>();
    for (const start of starts()) {
      for (const offset of OFFSETS) {
        for (const other of [start + offset, start - offset]) {
          const [x, y] = [intay(start), intay(other)];
          const [dx, dy] = [dayjs(start), dayjs(other)];
          const label = `${x.format()} ${y.format()}`;
          for (const withoutSuffix of [false, true]) {
            const expected = dx.from(dy, withoutSuffix);
            expect(x.from(y, withoutSuffix), `from ${label}`).toBe(expected);
            expect(x.to(y, withoutSuffix), `to ${label}`).toBe(dx.to(dy, withoutSuffix));
            outputs.add(expected);
          }
        }
      }
    }
    // 言い表しのすべての種類（前・後・接尾辞なし）を通っている
    expect(outputs.size).toBeGreaterThan(40);
  });
});

describe("相対時間: 夏時間（America/New_York）", () => {
  const newYork = Temporal.Now.timeZoneId() === "America/New_York";

  test.runIf(newYork)("時は経過時間、日は時計の時刻の差で数える", () => {
    // 2026-03-08 は 23 時間。0 時から翌日の 12 時までは、経過 35 時間・時計では 36 時間
    expect(en("2026-03-09 12:00").from("2026-03-08 00:00")).toBe("in a day");
    expect(en("2026-03-09 13:00").from("2026-03-08 00:00")).toBe("in 2 days");
    // 2026-11-01 は 25 時間。0 時から翌日の 11 時までは、経過 36 時間・時計では 35 時間
    expect(en("2026-11-02 11:00").from("2026-11-01 00:00")).toBe("in a day");
    expect(en("2026-11-02 12:00").from("2026-11-01 00:00")).toBe("in 2 days");
  });
});
