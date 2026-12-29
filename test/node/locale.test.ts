import { afterEach, describe, expect, test } from "vitest";
import intay, { createIntay, intay as named, type LocaleName } from "../../src/index.js";
import "../../src/locale/ja.js";

describe("ロケール", () => {
  test("名前付きの export は、default export と同じ関数", () => {
    expect(named).toBe(intay);
  });

  describe("関数の locale(name)（API-4）", () => {
    // パッケージの関数の既定は、このファイルのほかのテストも使う。変えたら戻す
    afterEach(() => {
      intay.locale("en");
    });

    test("既定のロケールを変えて、その名前を返す", () => {
      expect(intay.locale("ja")).toBe("ja");
      expect(intay.locale()).toBe("ja");
      expect(intay.locale("en")).toBe("en");
      expect(intay.locale()).toBe("en");
    });

    test("変えたあとに作るインスタンスと期間に効く", () => {
      intay.locale("ja");
      expect(intay().locale()).toBe("ja");
      expect(intay("2026-12-04").format("M月D日(dd)")).toBe("12月4日(金)");
      expect(intay("12/04", "MM/DD").locale()).toBe("ja");
      expect(intay.duration(2, "days").humanize()).toBe("2日");
      expect(intay("2026-12-01").from(intay("2026-12-04"))).toBe("3日前");
    });

    test("すでに作ったインスタンスと期間は変わらない", () => {
      const date = intay("2026-12-04");
      const length = intay.duration(2, "days");
      intay.locale("ja");
      expect(date.locale()).toBe("en");
      expect(date.format("dddd")).toBe("Friday");
      expect(date.add(1, "day").locale()).toBe("en");
      expect(date.clone().locale()).toBe("en");
      // 関数に渡しても、インスタンスのロケールのまま
      expect(intay(date).locale()).toBe("en");
      expect(length.humanize()).toBe("2 days");
    });

    test("関数どうしは、既定のロケールを共有しない", () => {
      const a = createIntay({ locale: "en" });
      const b = createIntay({ locale: "en" });
      a.locale("ja");
      expect(a.locale()).toBe("ja");
      expect(b.locale()).toBe("en");
      expect(intay.locale()).toBe("en");
      intay.locale("ja");
      expect(b().locale()).toBe("en");
    });

    test("対応していない名前は TypeError。既定は変わらない", () => {
      for (const name of ["fr", "ja-JP", "JA", "", null, 1]) {
        expect(() => intay.locale(name as LocaleName)).toThrow(TypeError);
      }
      expect(intay.locale()).toBe("en");
    });

    test("2 番目の引数は受けない。既定は変わらない", () => {
      const locale = intay.locale as (...args: unknown[]) => unknown;
      expect(() => locale("ja", { name: "ja" })).toThrow(TypeError);
      expect(() => locale("ja", null, true)).toThrow(TypeError);
      expect(intay.locale()).toBe("en");
    });

    test("undefined は取得として扱う", () => {
      expect(intay.locale(undefined as unknown as LocaleName)).toBe("en");
    });
  });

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
