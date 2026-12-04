import { expect, test } from "vitest";

// PLT-1: 対象環境すべてで Temporal と Intl.DurationFormat が使える前提
test("Temporal がある", () => {
  expect(typeof Temporal).toBe("object");
  expect(typeof Temporal.Now.zonedDateTimeISO).toBe("function");
});

test("Intl.DurationFormat がある", () => {
  expect(typeof Intl.DurationFormat).toBe("function");
});
