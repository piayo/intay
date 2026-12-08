// 文書に載せた例の出力を確かめる。先に pnpm build が要る（dist/ を読む）。
//
// 対象は、ts のコードブロックの中の `intay...; // 期待する値` の形の行。
// 期待する値がリテラル（文字列・数値・真偽値・null・NaN）のときだけ比べる。
// 例は、タイムゾーン Asia/Tokyo・ロケール ja で書いてある。
process.env.TZ = "Asia/Tokyo";

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = join(dirname(new URL(import.meta.url).pathname), "..");
const { default: defaultIntay, createIntay } = await import(join(root, "dist/index.js"));
const ja = createIntay({ locale: "ja" });

const FILES = ["README.md", "docs/api.md"];
const LINE = /^(intay\b.*?);\s*\/\/\s*(.+)$/;
const LITERAL = /^(?:"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|true|false|null|NaN)$/;
const UNIMPLEMENTED = /is not a function|まだ対応していません/;

let checked = 0;
let pending = 0;
const problems = [];

for (const file of FILES) {
  const text = readFileSync(join(root, file), "utf8");
  for (const [, block] of text.matchAll(/```ts\n([\s\S]*?)```/g)) {
    // default export を import している例は、ロケールが en の関数で確かめる
    const intay = block.includes('import intay from "@piayo/intay"') ? defaultIntay : ja;
    for (const line of block.split("\n")) {
      const match = LINE.exec(line.trim());
      if (match === null || !LITERAL.test(match[2].trim())) continue;
      const [, expression, expected] = match;
      const want = new Function(`return (${expected});`)();
      let got;
      try {
        got = new Function("intay", `return (${expression});`)(intay);
      } catch (error) {
        if (UNIMPLEMENTED.test(String(error?.message))) pending += 1;
        else problems.push(`${file}: ${expression} が例外を投げた: ${error}`);
        continue;
      }
      checked += 1;
      if (!Object.is(got, want)) {
        problems.push(`${file}: ${expression} は ${JSON.stringify(got)}。文書では ${expected}`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`\ncheck:examples: ${problems.length} 件の問題`);
  process.exit(1);
}
console.log(`check:examples: ${checked} 件の例を確かめた。未実装の API の例は ${pending} 件`);
