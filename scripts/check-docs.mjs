// 文書のリンクを確かめる。
// 1. 相対リンクの先があること
// 2. アンカーが見出しにあること（GitHub と同じ規則で見出しからアンカーを作る）
// 3. npm に同梱する文書から、同梱しないファイルへリンクしていないこと
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";

const root = join(dirname(new URL(import.meta.url).pathname), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const shippedEntries = ["README.md", "package.json", ...pkg.files];
const isShipped = (path) => shippedEntries.some((e) => path === e || path.startsWith(`${e}/`));

const SKIP = new Set(["node_modules", "dist", ".git"]);
function markdownFiles(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return SKIP.has(entry.name) ? [] : markdownFiles(path);
    return entry.name.endsWith(".md") && entry.name !== "CLAUDE.local.md" ? [path] : [];
  });
}

const stripCode = (text) => text.replace(/```[\s\S]*?```/g, "");
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s/g, "-");

const files = markdownFiles("");
const anchors = new Map(
  files.map((f) => [
    f,
    new Set(
      [...stripCode(readFileSync(join(root, f), "utf8")).matchAll(/^#+\s+(.+)$/gm)].map((m) =>
        slug(m[1]),
      ),
    ),
  ]),
);

const problems = [];
for (const file of files) {
  const text = stripCode(readFileSync(join(root, file), "utf8"));
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(link)) continue;
    const [path, anchor] = link.split("#");
    const target = path ? normalize(join(dirname(file), path)) : file;
    const shown = relative(root, join(root, target)) || target;
    if (!existsSync(join(root, target))) {
      problems.push(`${file}: リンク先がない: ${link}`);
      continue;
    }
    if (anchor && target.endsWith(".md") && !anchors.get(target)?.has(anchor)) {
      problems.push(`${file}: アンカーがない: ${link}`);
    }
    if (isShipped(file) && !isShipped(shown)) {
      problems.push(`${file}: 同梱する文書から、同梱しないファイルへリンクしている: ${link}`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`check:docs: ${files.length} ファイルを確かめた。問題なし`);
