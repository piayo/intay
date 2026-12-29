// scripts/size.mjs と scripts/bench.mjs が使う、束ね方と Day.js の入口。
import { dirname, join } from "node:path";

import { build } from "vite";

export const root = join(dirname(new URL(import.meta.url).pathname), "..");

/** ビルドした Intay の入口。 */
export const INTAY = JSON.stringify(join(root, "dist/index.js"));
/** ロケール `ja` の入口。 */
export const INTAY_JA = JSON.stringify(join(root, "dist/locale/ja.js"));

const DAYJS_PLUGINS = [
  "customParseFormat",
  "isBetween",
  "isSameOrAfter",
  "isSameOrBefore",
  "relativeTime",
  "duration",
  "utc",
  "timezone",
];

/** Intay と同じ機能にした Day.js を、`dayjs` という名前で用意するコード。 */
export const DAYJS_SAME_FEATURES = [
  `import dayjs from "dayjs/esm";`,
  `import "dayjs/esm/locale/ja";`,
  ...DAYJS_PLUGINS.map((name) => `import ${name} from "dayjs/esm/plugin/${name}";`),
  ...DAYJS_PLUGINS.map((name) => `dayjs.extend(${name});`),
  `dayjs.locale("ja");`,
];

const ENTRY = "bundle-entry";

/**
 * コードを入口にして、読み込む先ごと 1 つのファイルにまとめる。構文は変換しない（target: esnext）。
 *
 * @param {string[]} lines 入口のコード
 * @param {{ minify: boolean }} options
 * @returns {Promise<string>} まとめたコード
 */
export async function bundle(lines, { minify }) {
  const result = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [
      {
        name: ENTRY,
        resolveId: (source) => (source === ENTRY ? `\0${ENTRY}` : null),
        load: (id) => (id === `\0${ENTRY}` ? lines.join("\n") : null),
      },
    ],
    build: {
      write: false,
      target: "esnext",
      minify,
      modulePreload: false,
      // 入口の export を残す。残さないと、使われていないコードとして消えうる
      rolldownOptions: {
        input: ENTRY,
        preserveEntrySignatures: "strict",
        output: { format: "es" },
      },
    },
  });
  const chunks = [result].flat().flatMap((item) => item.output);
  if (chunks.length !== 1 || chunks[0].type !== "chunk") {
    throw new Error("bundle: 1 つのファイルにまとまらなかった");
  }
  return chunks[0].code;
}
