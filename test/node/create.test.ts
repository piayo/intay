import { describe, expect, test } from "vitest";
import intay, { createIntay, Intay } from "../../src/index.js";

describe("createIntay", () => {
  test("引数なしは現在時刻", () => {
    const before = Date.now();
    const d = intay();
    const after = Date.now();
    expect(d).toBeInstanceOf(Intay);
    expect(d.isValid()).toBe(true);
    expect(d.valueOf()).toBeGreaterThanOrEqual(before);
    expect(d.valueOf()).toBeLessThanOrEqual(after);
  });

  test("null は不正な日時", () => {
    const d = intay(null);
    expect(d.isValid()).toBe(false);
    expect(d.valueOf()).toBeNaN();
  });

  test("まだ対応していない入力は TypeError", () => {
    const loose = intay as unknown as (...args: unknown[]) => unknown;
    expect(() => loose("2026-12-04")).toThrow(TypeError);
    expect(() => loose(new Date())).toThrow(TypeError);
    expect(() => loose(undefined, "YYYY")).toThrow(TypeError);
  });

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
