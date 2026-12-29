// ロケール ja は、読み込むと使える（API-7）。この順番で確かめるので、テストは 1 つにまとめる
import { expect, test } from "vitest";
import intay, { createIntay, type LocaleRules } from "../../src/index.js";

test("ja は、読み込むまで使えない。読み込めば、先に作ったものでも使える", async () => {
  const date = intay("2026-12-04");
  const length = intay.duration(2, "days");
  const other = createIntay({ locale: "en" });
  const uses = [
    () => intay.locale("ja"),
    () => createIntay({ locale: "ja" }),
    () => date.locale("ja"),
    () => length.locale("ja"),
  ];
  for (const use of uses) {
    expect(use).toThrow(TypeError);
    expect(use).toThrow('import "@piayo/intay/locale/ja"');
  }
  // 失敗しても、既定は変わらない
  expect(intay.locale()).toBe("en");
  // 自前の規則を ja として足すことは、読み込む前でもできない
  const locales = { ja: {} as LocaleRules };
  expect(() => createIntay({ locale: "en", locales })).toThrow("上書きできません");

  await import("../../src/locale/ja.js");

  // 読み込んだだけでは、既定は変わらない
  expect(intay.locale()).toBe("en");
  expect(date.format("dddd")).toBe("Friday");
  expect(date.locale("ja").format("dddd dd")).toBe("金曜日 金");
  expect(length.locale("ja").humanize(true)).toBe("2日後");
  expect(other.locale("ja")).toBe("ja");
  expect(createIntay({ locale: "ja" })("2026-12-04").format("MMMM")).toBe("12月");
  expect(() => createIntay({ locale: "en", locales })).toThrow("上書きできません");
});
