// UTC・オフセット・タイムゾーンの指定（API-8・BHV-15）。Day.js との突き合わせは example/cases.ts にもある
import { afterEach, describe, expect, test, vi } from "vitest";
import { dayjs } from "../../example/reference.js";
import intay, { createIntay, type Intay, type OpUnitType } from "../../src/index.js";

const NEW_YORK = "America/New_York";
const TOKYO = "Asia/Tokyo";
const FULL = "YYYY-MM-DDTHH:mm:ss.SSSZ";
const HOUR = 3_600_000;
const UNITS = ["year", "month", "week", "day", "hour", "minute", "second"] as const;

/** 再現できる乱数。 */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** 1 つの日時に行う操作。`other` は比べる相手。 */
const operations = (d: Intay, other: Intay, unit: OpUnitType, amount: number): unknown[] => [
  d.format(FULL),
  d.utcOffset(),
  d.daysInMonth(),
  d.day(),
  d.add(amount, unit).format(FULL),
  d.startOf(unit).format(FULL),
  d.endOf(unit).format(FULL),
  d.set("hour", amount).format(FULL),
  d.set("date", amount).format(FULL),
  d.diff(other, unit, true),
  d.isSame(other, unit),
  d.isBefore(other, unit),
  d.isAfter(other, unit),
  d.from(other),
  d.add(amount, unit).startOf("day").add(1, "month").format(FULL),
];

describe("指定したタイムゾーンでの計算", () => {
  test.each([
    "UTC",
    TOKYO,
    NEW_YORK,
    "America/Santiago",
    "Europe/London",
    "Asia/Kathmandu",
    "Australia/Lord_Howe",
    "+05:30",
  ])("%s を指定した結果は、そこで動かしたローカルの結果と同じ", (zone) => {
    const next = random(1);
    // 夏時間の境の前後 3 日と、ばらばらの時点
    const borders = ["2026-03-08", "2026-03-29", "2026-04-05", "2026-09-06", "2026-10-25"].concat(
      "2026-11-01",
    );
    const at = (): number =>
      next() < 0.7
        ? Date.parse(borders[Math.floor(next() * borders.length)] as string) +
          Math.floor((next() * 6 - 3) * 24 * HOUR)
        : Math.floor((next() - 0.3) * 4e12);
    for (let i = 0; i < 1500; i += 1) {
      const [a, b] = [at(), at()];
      const unit = UNITS[Math.floor(next() * UNITS.length)] as OpUnitType;
      const amount = Math.floor(next() * 80) - 40;
      // 相手は、別のタイムゾーンのまま渡す
      const actual = operations(intay.tz(a, zone), intay.tz(b, TOKYO), unit, amount);
      const local = vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue(zone);
      const expected = operations(intay(a), intay(b), unit, amount);
      local.mockRestore();
      expect(actual, `${a} ${b} ${unit} ${amount}`).toEqual(expected);
    }
  });

  test("UTC の日時は、Day.js と同じ結果", () => {
    dayjs.locale("en");
    const next = random(2);
    for (let i = 0; i < 3000; i += 1) {
      const [a, b] = [Math.floor(next() * 4e12), Math.floor(next() * 4e12)];
      const unit = UNITS[Math.floor(next() * UNITS.length)] as OpUnitType;
      const amount = Math.floor(next() * 80) - 40;
      const actual = operations(intay.utc(a), intay.utc(b), unit, amount);
      const reference = operations(
        dayjs.utc(a) as unknown as Intay,
        dayjs.utc(b) as unknown as Intay,
        unit,
        amount,
      );
      expect(actual, `${a} ${b} ${unit} ${amount}`).toEqual(reference);
    }
  });

  test("夏時間の境をまたいでも、時計の時刻とオフセットが合う", () => {
    const d = intay.tz("2026-03-07 12:00", NEW_YORK);
    expect(d.format()).toBe("2026-03-07T12:00:00-05:00");
    expect(d.add(1, "day").format()).toBe("2026-03-08T12:00:00-04:00");
    expect(d.add(24, "hour").format()).toBe("2026-03-08T13:00:00-04:00");
    // 期間を足しても同じ
    expect(d.add(intay.duration({ days: 1 })).format()).toBe("2026-03-08T12:00:00-04:00");
    // 存在しない時刻は後ろへ、重複する時刻は 1 回目
    expect(intay.tz("2026-03-08 02:30", NEW_YORK).format()).toBe("2026-03-08T03:30:00-04:00");
    expect(intay.tz("2026-11-01 01:30", NEW_YORK).format()).toBe("2026-11-01T01:30:00-04:00");
  });
});

describe("タイムゾーンを変える", () => {
  const d = intay.utc("2026-12-04 03:00");

  test("時点は変わらない。keepLocalTime を渡すと、時計の時刻を保つ", () => {
    for (const moved of [d.tz(TOKYO), d.tz(NEW_YORK), d.utcOffset(-90), d.local(), d.utc()]) {
      expect(moved.valueOf()).toBe(d.valueOf());
    }
    for (const kept of [d.tz(NEW_YORK, true), d.utcOffset("+05:30", true), d.tz(TOKYO).utc(true)]) {
      expect(kept.format("HH")).toBe(kept.isUTC() ? "12" : "03");
      expect(kept.valueOf()).not.toBe(d.valueOf());
    }
    expect(d.utcOffset(9, true).valueOf()).toBe(d.valueOf() - 9 * HOUR);
    expect(d.tz(NEW_YORK, true).toISOString()).toBe("2026-12-04T08:00:00.000Z");
    // 存在しない時刻は、後ろへずれる
    expect(intay.utc("2026-03-08 02:30").tz(NEW_YORK, true).format()).toBe(
      "2026-03-08T03:30:00-04:00",
    );
  });

  test("操作・複製・ロケールの変更で引き継ぐ。local() で外れる", () => {
    const zoned = d.tz(NEW_YORK);
    for (const next of [
      zoned.add(1, "hour"),
      zoned.add(1, "month"),
      zoned.startOf("year"),
      zoned.set("hour", 5),
      zoned.clone(),
      zoned.locale("en"),
      intay(zoned),
      createIntay({ locale: "en" })(zoned),
      intay(null).tz(NEW_YORK),
    ]) {
      expect(next).toHaveProperty("$S.zone", NEW_YORK);
    }
    expect(Object.keys(zoned.local())).toEqual(["$ms", "$L"]);
    expect(Object.keys(intay(0))).toEqual(["$ms", "$L"]);
  });

  test("UTC の別名は UTC として扱う。ローカルのタイムゾーンが UTC なだけなら isUTC() は false", () => {
    for (const name of ["UTC", "utc", "Etc/UTC", "GMT", "+00:00", "-00:00"]) {
      expect(d.tz(name).isUTC(), name).toBe(true);
    }
    expect(d.tz("Europe/London").isUTC()).toBe(false);
    vi.spyOn(Temporal.Now, "timeZoneId").mockReturnValue("UTC");
    expect(intay("2026-12-04").isUTC()).toBe(false);
    expect(intay("2026-12-04").format()).toBe("2026-12-04T00:00:00+00:00");
    expect(intay.utc("2026-12-04").format()).toBe("2026-12-04T00:00:00Z");
  });

  test("offsetName", () => {
    expect(d.offsetName()).toBe("UTC");
    expect(d.tz(NEW_YORK).offsetName()).toBe("EST");
    expect(d.tz(NEW_YORK).offsetName("long")).toBe("Eastern Standard Time");
    expect(d.utcOffset(9).offsetName()).toBe("GMT+9");
    expect(intay(null).offsetName()).toBeUndefined();
    expect(() => d.offsetName("x" as "short")).toThrow(TypeError);
  });

  test("使えない名前とオフセットは例外にする", () => {
    for (const name of ["Nope/Nope", "", "2026-12-04T00:00Z", "YYYY-MM-DD", "+24:00"]) {
      expect(() => d.tz(name), name).toThrow(RangeError);
      expect(() => intay.tz("2026-12-04", name), name).toThrow(RangeError);
      expect(() => intay.tz.setDefault(name), name).toThrow(RangeError);
    }
    expect(() => intay(null).tz("Nope/Nope")).toThrow(RangeError);
    expect(() => d.tz(1 as unknown as string)).toThrow(TypeError);
    for (const offset of ["x", "", "Z", "9", "+9", "+09:60", "+24:00", 1440, 0.001, Number.NaN]) {
      expect(() => d.utcOffset(offset), String(offset)).toThrow(RangeError);
    }
    expect(d.utcOffset(-1439).utcOffset()).toBe(-1439);
    expect(d.utcOffset(16).utcOffset()).toBe(960);
    expect(d.utcOffset(17).utcOffset()).toBe(17);
  });
});

describe("intay.utc・intay.tz", () => {
  test("オフセットのない文字列は、その時計の時刻として読む。あれば、その時点にする", () => {
    expect(intay.utc("2026-12-04 10:00").toISOString()).toBe("2026-12-04T10:00:00.000Z");
    expect(intay.tz("2026-12-04 10:00", TOKYO).toISOString()).toBe("2026-12-04T01:00:00.000Z");
    expect(intay.tz("2026-12-04T10:00:00Z", TOKYO).format()).toBe("2026-12-04T19:00:00+09:00");
    expect(intay.tz("12/04/2026", "MM/DD/YYYY", TOKYO).format()).toBe("2026-12-04T00:00:00+09:00");
  });

  test("書式にない年月日は、そのタイムゾーンの今日から補う", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-31T20:00:00Z") });
    expect(intay.utc("10:00", "HH:mm").format()).toBe("2026-12-31T10:00:00Z");
    expect(intay.tz("10:00", "HH:mm", TOKYO).format()).toBe("2027-01-01T10:00:00+09:00");
    vi.useRealTimers();
  });

  test("setDefault は関数ごと。ふつうの日時には効かない", () => {
    const [a, b] = [createIntay({ locale: "en" }), createIntay({ locale: "en" })];
    const local = Temporal.Now.timeZoneId();
    a.tz.setDefault("asia/kathmandu");
    expect(a.tz("2026-12-04").format()).toBe("2026-12-04T00:00:00+05:45");
    expect(a.utc("2026-12-04").add(1, "day").tz().format()).toBe("2026-12-05T05:45:00+05:45");
    expect(a("2026-12-04").valueOf()).toBe(intay("2026-12-04").valueOf());
    expect(b.tz("2026-12-04").valueOf()).toBe(intay("2026-12-04").valueOf());
    expect(a.tz.guess()).toBe(local);
    a.tz.setDefault();
    expect(a.tz("2026-12-04").valueOf()).toBe(intay("2026-12-04").valueOf());
    expect(Object.keys(a(0))).toEqual(["$ms", "$L"]);
  });

  test("型にない引数を、黙って無視しない", () => {
    const tz = intay.tz as unknown as (...args: unknown[]) => unknown;
    expect(() => tz("2026-12-04", "YYYY-MM-DD", TOKYO, true)).toThrow(TypeError);
    expect(() => tz("2026-12-04", ["YYYY"], TOKYO)).toThrow(TypeError);
  });

  test("足したロケールも引き継ぐ", () => {
    const rules = {
      weekdayMin: ({ long }: { long: string }) => long.slice(0, 2),
      relativeTime: Object.fromEntries(
        "future past s m mm h hh d dd M MM y yy".split(" ").map((key) => [key, "x"]),
      ) as never,
    };
    const fr = createIntay({ locale: "fr", locales: { fr: rules } });
    expect(fr.utc("2026-12-04").tz(NEW_YORK).local().utc().format("dddd")).toBe("vendredi");
  });

  test("Temporal がなければ、必要な環境を書いたエラーを投げる", () => {
    vi.stubGlobal("Temporal", undefined);
    for (const call of [
      () => intay.utc(),
      () => intay.tz(),
      () => intay.tz.guess(),
      () => intay.tz.setDefault(TOKYO),
    ]) {
      expect(call).toThrow(/Temporal がない環境/);
    }
    vi.unstubAllGlobals();
  });
});
