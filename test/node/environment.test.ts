// Temporal がない環境での動き（PLT-1）
import { afterEach, expect, test, vi } from "vitest";
import { createIntay } from "../../src/index.js";
import "../../src/locale/ja.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("Temporal がなければ、日時を作るときに、必要な環境を書いたエラーを投げる", () => {
  vi.stubGlobal("Temporal", undefined);
  // createIntay() では投げない
  const intay = createIntay({ locale: "ja" });
  const inputs = [undefined, null, 0, "2026-12-04", new Date(0)];
  for (const input of inputs) {
    expect(() => intay(input)).toThrow(/Temporal がない環境では動きません.*Safari 27\.3/);
  }
  expect(() => intay("2026", "YYYY")).toThrow(/Temporal がない環境/);
});
