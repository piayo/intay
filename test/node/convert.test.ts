import { describe, expect, test } from "vitest";
import intay, { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";

const TEXT = "2026-12-04T06:07:09.123Z";
const base = intay(TEXT);
const invalid = intay(null);

describe("変換", () => {
  test("valueOf はエポックミリ秒、unix はエポック秒", () => {
    expect(base.valueOf()).toBe(Date.parse(TEXT));
    expect(base.unix()).toBe(Math.floor(Date.parse(TEXT) / 1000));
    expect(+base).toBe(Date.parse(TEXT));
  });

  test("unix は負の値でも切り捨てる", () => {
    expect(intay(-500).unix()).toBe(-1);
    expect(intay(999).unix()).toBe(0);
  });

  test("toDate は新しい Date を返す", () => {
    const date = base.toDate();
    expect(date).toBeInstanceOf(Date);
    expect(date.getTime()).toBe(Date.parse(TEXT));
    expect(base.toDate()).not.toBe(date);
  });

  test("toISOString と toJSON は UTC の ISO 8601", () => {
    expect(base.toISOString()).toBe(TEXT);
    expect(base.toJSON()).toBe(TEXT);
    expect(JSON.stringify({ at: base })).toBe(`{"at":"${TEXT}"}`);
    expect(intay("2026-12-04T06:07:09Z").toISOString()).toBe("2026-12-04T06:07:09.000Z");
  });

  test("toISOString は Date と同じ形で出す", () => {
    for (const ms of [0, -1, 253402300800000, -62198755200000, 8.64e15, -8.64e15]) {
      expect(intay(ms).toISOString(), String(ms)).toBe(new Date(ms).toISOString());
    }
  });

  test("toString は Date#toUTCString と同じ形", () => {
    expect(base.toString()).toBe("Fri, 04 Dec 2026 06:07:09 GMT");
    expect(`${base}`).toBe("Fri, 04 Dec 2026 06:07:09 GMT");
  });

  test("clone は同じ日時・同じロケールの別インスタンス", () => {
    const ja = createIntay({ locale: "ja" })(TEXT);
    const copy = ja.clone();
    expect(copy).not.toBe(ja);
    expect(copy.valueOf()).toBe(ja.valueOf());
    expect(copy.locale()).toBe("ja");
  });
});

describe("不正な日時の変換", () => {
  test("数値は NaN、Date は Invalid Date", () => {
    expect(invalid.valueOf()).toBeNaN();
    expect(invalid.unix()).toBeNaN();
    expect(invalid.toDate().getTime()).toBeNaN();
  });

  test("toISOString は RangeError、toJSON は null", () => {
    expect(() => invalid.toISOString()).toThrow(RangeError);
    expect(invalid.toJSON()).toBeNull();
    expect(JSON.stringify({ at: invalid })).toBe('{"at":null}');
  });

  test("toString は Invalid Date、clone も不正なまま", () => {
    expect(invalid.toString()).toBe("Invalid Date");
    expect(invalid.clone().isValid()).toBe(false);
  });
});
