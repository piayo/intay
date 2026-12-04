import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

declare module "vitest" {
  export interface ProvidedContext {
    /** Node.js のプロジェクトで固定したタイムゾーン。 */
    timeZone: string;
  }
}

/** example/reference.ts が Day.js に当てるプラグイン。 */
const PLUGINS = [
  "customParseFormat",
  "duration",
  "isBetween",
  "isSameOrAfter",
  "isSameOrBefore",
  "relativeTime",
];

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
        // 比べる相手の Day.js は CommonJS。実行中に見つかると Vite が再読み込みして
        // テストが不安定になるので、先にバンドルの対象として挙げる
        optimizeDeps: {
          include: [
            "dayjs",
            "dayjs/locale/ja.js",
            ...PLUGINS.map((name) => `dayjs/plugin/${name}.js`),
          ],
        },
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
