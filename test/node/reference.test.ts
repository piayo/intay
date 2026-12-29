// 確認ページ（example/）と同じ事例を、Day.js と Intay の両方で実行して比べる
import { beforeEach, describe, expect, test } from "vitest";
import { CATEGORIES } from "../../example/cases.js";
import { attempt, codeOf, judge, show } from "../../example/compare.js";
import { dayjs, type Lib } from "../../example/reference.js";
import { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";

/** 実装が済んだ分類。ここにある分類は、すべての事例が一致しなければならない。 */
const DONE: ReadonlySet<string> = new Set([
  "create",
  "parse",
  "convert",
  "get",
  "set",
  "arith",
  "boundary",
  "compare",
  "diff",
  "format",
  "relative",
  "duration",
  "locale",
  "dst",
  "utc",
  "timezone",
  "invalid",
]);

describe.each(["ja", "en"] as const)("Day.js との突き合わせ（%s）", (locale) => {
  // Intay は Day.js 互換を目指すので、同じ型として渡す
  const intay = createIntay({ locale }) as unknown as Lib;
  // Day.js は、`locale("ja-JP")` を呼ぶと既定のロケールまで変える。分類ごとに戻す
  beforeEach(() => {
    dayjs.locale(locale);
  });

  for (const category of CATEGORIES) {
    test(category.title, () => {
      for (const item of category.cases) {
        const expected = attempt(item.run, dayjs);
        const actual = attempt(item.run, intay);
        const status = judge(expected, actual, item.differs !== undefined);
        const detail = `${codeOf(item.run)}: Day.js ${show(expected)} / Intay ${show(actual)}`;
        // 未実装は許すが、決めていない違いは許さない
        if (DONE.has(category.id)) expect(["match", "differs"], detail).toContain(status);
        else expect(status, detail).not.toBe("mismatch");
      }
    });
  }
});
