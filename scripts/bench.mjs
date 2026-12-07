// 性能を測り、Day.js と比べる。先に pnpm build が要る（dist/ を読む）。
//
// 使い方: node scripts/bench.mjs [node] [chromium] [firefox] [webkit]（省くと node だけ）
//
// - 事例と測り方は scripts/bench-cases.mjs。Intay・Day.js と一緒に 1 つのファイルにまとめ、どの環境でも同じコードを動かす
// - Day.js は、Intay と同じ機能にしたもの（ja と、プラグイン 6 つ）
// - タイムゾーンは Asia/Tokyo
process.env.TZ = "Asia/Tokyo";

import { join } from "node:path";

import { bundle, DAYJS_SAME_FEATURES, INTAY, root } from "./bundle.mjs";

const NAMES = ["Intay", "Day.js"];
const BROWSERS = ["chromium", "firefox", "webkit"];

const targets = process.argv.slice(2);
if (targets.length === 0) targets.push("node");
for (const target of targets) {
  if (target !== "node" && !BROWSERS.includes(target)) {
    console.error(`bench: ${target} は測れない。node・${BROWSERS.join("・")} から選ぶ`);
    process.exit(1);
  }
}

const code = await bundle(
  [
    `import { createIntay } from ${INTAY};`,
    ...DAYJS_SAME_FEATURES,
    `import { run } from ${JSON.stringify(join(root, "scripts/bench-cases.mjs"))};`,
    `export default () => run({ Intay: createIntay({ locale: "ja" }), "Day.js": dayjs }, () => performance.now());`,
  ],
  { minify: false },
);

async function runInNode() {
  const module = await import(
    `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
  );
  return { version: `Node.js ${process.versions.node}`, rows: module.default() };
}

async function runInBrowser(name) {
  const playwright = await import("playwright");
  const browser = await playwright[name].launch();
  try {
    const context = await browser.newContext({ timezoneId: process.env.TZ, locale: "ja-JP" });
    const page = await context.newPage();
    // ネットワークには出ない。どの URL にも、ここで答える
    await page.route("**/*", (route) =>
      route.request().url().endsWith("/bench.js")
        ? route.fulfill({ contentType: "text/javascript", body: code })
        : route.fulfill({ contentType: "text/html", body: "<!doctype html><title>bench</title>" }),
    );
    await page.goto("http://bench.invalid/");
    const rows = await page.evaluate(async () => (await import("/bench.js")).default());
    const label = { chromium: "Chromium", firefox: "Firefox", webkit: "WebKit" }[name];
    return { version: `${label} ${browser.version()}`, rows };
  } finally {
    await browser.close();
  }
}

/** 1 回あたりの時間を、マイクロ秒で有効数字 3 桁にする。 */
function microseconds(nanoseconds) {
  const value = nanoseconds / 1000;
  return value >= 100 ? value.toFixed(0) : value.toPrecision(3);
}

const LEGEND =
  "目印: 🟢 Intay が速い（0.9 未満） ⚪ ほぼ同じ（0.9〜1.1） 🟡 遅い（1.1 を超え、3 以下） 🔴 かなり遅い（3 を超える）";

/** 倍率の目印。表に出す数字（丸めたあと）で決める。 */
function mark(shown) {
  const value = Number(shown);
  if (value < 0.9) return "🟢";
  if (value <= 1.1) return "⚪";
  return value <= 3 ? "🟡" : "🔴";
}

/** Intay の時間 ÷ Day.js の時間。1 より小さければ、Intay が速い。 */
function ratio([intay, dayjs]) {
  const value = intay / dayjs;
  const shown = value.toFixed(value >= 10 ? 0 : value >= 1 ? 1 : 2);
  return `${mark(shown)} ${shown}`;
}

console.log(`倍率は「Intay の時間 ÷ Day.js の時間」。${LEGEND}`);

const results = [];
for (const target of targets) {
  const result = await (target === "node" ? runInNode() : runInBrowser(target));
  results.push(result);
  console.log(`\n### ${result.version}\n`);
  console.log(`| 分類 | 操作 | ${NAMES.map((name) => `${name}（µs）`).join(" | ")} | 倍率 |`);
  console.log("|---|---|---|---|---|");
  for (const row of result.rows) {
    const times = row.nanoseconds.map(microseconds).join(" | ");
    console.log(`| ${row.group} | ${row.name} | ${times} | ${ratio(row.nanoseconds)} |`);
  }
}

if (results.length > 1) {
  console.log("\n### 倍率のまとめ（Intay の時間 ÷ Day.js の時間）\n");
  console.log(`| 分類 | 操作 | ${results.map((result) => result.version).join(" | ")} |`);
  console.log(`|---|---|${results.map(() => "---|").join("")}`);
  for (const [index, row] of results[0].rows.entries()) {
    const ratios = results.map((result) => ratio(result.rows[index].nanoseconds)).join(" | ");
    console.log(`| ${row.group} | ${row.name} | ${ratios} |`);
  }
}
