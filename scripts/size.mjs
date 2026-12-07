// バンドルサイズを測り、Day.js と比べる。先に pnpm build が要る（dist/ を読む）。
//
// 入口ごとに 1 つのファイルにまとめて縮め、そのままの大きさと、gzip・brotli で圧縮した大きさを出す。
import { brotliCompressSync, gzipSync } from "node:zlib";

import { bundle, DAYJS_SAME_FEATURES, INTAY } from "./bundle.mjs";

const ENTRIES = [
  {
    name: "Intay",
    code: [
      `import { createIntay } from ${INTAY};`,
      `export default createIntay({ locale: "ja" });`,
    ],
  },
  {
    name: "Day.js（本体だけ）",
    code: [`import dayjs from "dayjs/esm";`, `export default dayjs;`],
  },
  {
    name: "Day.js（ja と、同じ機能のプラグイン 6 つ）",
    code: [...DAYJS_SAME_FEATURES, `export default dayjs;`],
  },
];

const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

console.log("| 入口 | 縮めた大きさ | gzip | brotli |");
console.log("|---|---|---|---|");
for (const entry of ENTRIES) {
  const bytes = Buffer.from(await bundle(entry.code, { minify: true }));
  const gzip = gzipSync(bytes, { level: 9 }).length;
  const brotli = brotliCompressSync(bytes).length;
  console.log(`| ${entry.name} | ${kB(bytes.length)} | ${kB(gzip)} | ${kB(brotli)} |`);
}
