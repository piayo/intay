import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

declare module "vitest" {
  export interface ProvidedContext {
    /** Node.js のプロジェクトで固定したタイムゾーン。 */
    timeZone: string;
  }
}

/** タイムゾーンを固定して Node.js で動かすプロジェクト。DST 検証用に America/New_York も回す。 */
const nodeProject = (timeZone: string) => ({
  test: {
    name: `node:${timeZone}`,
    include: ["test/node/**/*.test.ts"],
    environment: "node",
    env: { TZ: timeZone },
    provide: { timeZone },
  },
});

export default defineConfig({
  test: {
    projects: [
      nodeProject("Asia/Tokyo"),
      nodeProject("America/New_York"),
      {
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.ts", "test/node/**/*.test.ts"],
          exclude: ["test/node/**/timezone.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
          },
        },
      },
    ],
  },
});
