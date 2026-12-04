import { expect, inject, test } from "vitest";

// 設定の env.TZ が Temporal と Intl の両方に効いていることを確かめる
test("TZ が固定されている", () => {
  const timeZone = inject("timeZone");
  expect(["Asia/Tokyo", "America/New_York", "America/Santiago"]).toContain(timeZone);
  expect(Temporal.Now.timeZoneId()).toBe(timeZone);
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
});
