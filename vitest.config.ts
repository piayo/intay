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
  "timezone",
  "utc",
];

/** 1 つのテストの上限。数万通りを比べるテストは、CI では手元の何倍もかかる。 */
const TEST_TIMEOUT = 30_000;

/**
 * タイムゾーンを固定して Node.js で動かすプロジェクト。
 *
 * - Asia/Tokyo: 夏時間がない
 * - America/New_York: 夏時間の切り替えが午前 2 時
 * - America/Santiago: 夏時間の切り替えが 0 時。0 時が存在しない日と、23 時台が 2 回ある日がある
 */
const nodeProject = (timeZone: string) => ({
  test: {
    name: `node:${timeZone}`,
    include: ["test/node/**/*.test.ts"],
    environment: "node",
    testTimeout: TEST_TIMEOUT,
    env: { TZ: timeZone },
    provide: { timeZone },
  },
});

export default defineConfig({
  test: {
    projects: [
      nodeProject("Asia/Tokyo"),
      nodeProject("America/New_York"),
      nodeProject("America/Santiago"),
      {
        // 比べる相手の Day.js は CommonJS。実行中に見つかると Vite が再読み込みして
        // テストが不安定になるので、先にバンドルの対象として挙げる
        optimizeDeps: {
          include: [
            "dayjs",
            ...["ja", "de", "fr", "pl", "ru"].map((name) => `dayjs/locale/${name}.js`),
            ...PLUGINS.map((name) => `dayjs/plugin/${name}.js`),
          ],
        },
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.ts", "test/node/**/*.test.ts"],
          exclude: ["test/node/**/timezone.test.ts"],
          testTimeout: TEST_TIMEOUT,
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
