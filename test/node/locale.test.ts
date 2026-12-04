import { describe, expect, test } from "vitest";
import intay, { createIntay, type LocaleName } from "../../src/index.js";

describe("ロケール", () => {
  test("関数は既定のロケールを返す", () => {
    expect(intay.locale()).toBe("en");
    expect(createIntay({ locale: "ja" }).locale()).toBe("ja");
  });

  test("インスタンスは、作った関数のロケールを持つ", () => {
    expect(intay().locale()).toBe("en");
    expect(createIntay({ locale: "ja" })().locale()).toBe("ja");
    expect(createIntay({ locale: "ja" })(null).locale()).toBe("ja");
  });

  test("locale(name) は新しいインスタンスを返す。元は変わらない", () => {
    const a = intay("2026-12-04");
    const b = a.locale("ja");
    expect(b).not.toBe(a);
    expect(a.locale()).toBe("en");
    expect(b.locale()).toBe("ja");
  });

  test("ロケールは、操作や複製をしても引き継ぐ", () => {
    const a = intay("2026-12-04").locale("ja");
    expect(a.add(1, "day").locale()).toBe("ja");
    expect(a.startOf("month").locale()).toBe("ja");
    expect(a.clone().locale()).toBe("ja");
    // 別の関数に渡しても、インスタンスのロケールのまま
    expect(intay(a).locale()).toBe("ja");
  });

  test("不正な日時も、ロケールを持つ", () => {
    expect(intay(null).locale("ja").locale()).toBe("ja");
    expect(intay(null).locale("ja").format("dddd")).toBe("Invalid Date");
  });

  test.each(["fr", "JA", "ja-JP", "en-US", "", "toString", null, 1])(
    "対応していない名前 %o は TypeError",
    (name) => {
      const unknown = name as LocaleName;
      expect(() => intay().locale(unknown)).toThrow(TypeError);
      expect(() => createIntay({ locale: unknown })).toThrow(TypeError);
    },
  );
});
