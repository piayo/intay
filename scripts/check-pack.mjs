// npm に出す tarball を実際に作り、中身を確かめる（PLT-5）。
// 1. package.json: ランタイム依存・インストール時に動くスクリプト・bin がないこと
// 2. ファイルの一覧: 決めたものだけが入っていること。dist/ は src/ と 1 対 1 に対応すること
// 3. dist/ の JS: 相対パスの import だけで、外とやり取りする語・コードを組み立てて動かす語がないこと
// 4. dist/ の型定義: `lib` が ES2025 だけの利用側でも、skipLibCheck なしで型検査が通ること（PLT-8）
// `--keep` を付けると、確かめた tarball をリポジトリの直下に残す。公開するのは、その tarball
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = join(dirname(new URL(import.meta.url).pathname), "..");
const keep = process.argv.includes("--keep");
const problems = [];

function filesUnder(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path, base) : [path.slice(base.length + 1)];
  });
}

// 1. package.json
function checkManifest(pkg, label) {
  for (const key of [
    "dependencies",
    "peerDependencies",
    "optionalDependencies",
    "bundleDependencies",
    "bundledDependencies",
  ]) {
    if (pkg[key] !== undefined) problems.push(`${label}: ${key} がある`);
  }
  // 利用者のインストールで動くスクリプト。prepare は、git から入れたときに動く
  for (const name of [
    "preinstall",
    "install",
    "postinstall",
    "prepare",
    "preprepare",
    "postprepare",
  ]) {
    if (pkg.scripts?.[name] !== undefined) problems.push(`${label}: scripts.${name} がある`);
  }
  for (const key of ["bin", "gypfile"]) {
    if (pkg[key] !== undefined) problems.push(`${label}: ${key} がある`);
  }
  // スコープ付きの名前を公開するための access だけを許す。registry などを書くと、出す先が変わる
  if (JSON.stringify(pkg.publishConfig) !== '{"access":"public"}') {
    problems.push(`${label}: publishConfig が { access: "public" } でない`);
  }
  if (pkg.private === true) problems.push(`${label}: private が true`);
}

// tarball を作ると、npm が prepare などを動かす。動かす前に、もとの package.json を確かめる
checkManifest(JSON.parse(readFileSync(join(root, "package.json"), "utf8")), "package.json");
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), "check-pack-"));
try {
  // prepack が dist/ を消してからビルドする
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", work], {
      cwd: root,
      // pnpm から呼ばれたときに、pnpm の設定が npm に渡らないようにする
      env: Object.fromEntries(
        Object.entries(process.env).filter(([name]) => !/^npm_config_/i.test(name)),
      ),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    }),
  );
  const tarball = join(work, packed.filename);
  execFileSync("tar", ["-xzf", tarball, "-C", work]);
  const unpacked = join(work, "package");
  const pkg = JSON.parse(readFileSync(join(unpacked, "package.json"), "utf8"));

  checkManifest(pkg, "tarball の package.json");

  // 2. ファイルの一覧
  const sources = filesUnder(join(root, "src")).filter((path) => path.endsWith(".ts"));
  const expected = new Set([
    "package.json",
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "docs/api.md",
    "docs/compatibility.md",
    ...filesUnder(join(root, "skills")).map((path) => `skills/${path}`),
    ...sources.flatMap((path) => [
      `dist/${path.replace(/\.ts$/, ".js")}`,
      `dist/${path.replace(/\.ts$/, ".d.ts")}`,
    ]),
  ]);
  const actual = new Set(filesUnder(unpacked));
  for (const path of actual) {
    if (!expected.has(path)) problems.push(`入れると決めていないファイルがある: ${path}`);
  }
  for (const path of expected) {
    if (!actual.has(path)) problems.push(`あるはずのファイルがない: ${path}`);
  }
  // exports の入口は、決めたものだけ。どれも、tarball の中のファイルを指すこと
  const entries = Object.keys(pkg.exports).join(" ");
  if (entries !== ". ./locale/ja ./package.json") problems.push(`exports の入口が違う: ${entries}`);
  const targets = Object.values(pkg.exports).flatMap((entry) =>
    typeof entry === "string" ? [entry] : Object.values(entry),
  );
  for (const target of targets) {
    if (!actual.has(target.replace(/^\.\//, ""))) problems.push(`exports の先がない: ${target}`);
  }

  // 3. dist/ の JS
  const FORBIDDEN =
    /\b(eval|Function|fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|require|process|globalThis|window|document|navigator|localStorage|sessionStorage|indexedDB|Deno|Bun)\b|\bimport\s*\(|\bimport\.meta\b/;
  const stripComments = (code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const path of actual) {
    if (!path.startsWith("dist/") || !path.endsWith(".js")) continue;
    const code = stripComments(readFileSync(join(unpacked, path), "utf8"));
    const imports = /^\s*(?:import\s*|(?:import|export)\b[^'"\n]*?\bfrom\s*)['"]([^'"]+)['"]/gm;
    for (const [, specifier] of code.matchAll(imports)) {
      if (!/^\.\.?\//.test(specifier))
        problems.push(`${path}: 相対パスでない import: ${specifier}`);
    }
    code.split("\n").forEach((line, index) => {
      const found = FORBIDDEN.exec(line);
      if (found)
        problems.push(`${path}:${index + 1}: 使わないと決めた語がある: ${found[0].trim()}`);
    });
  }

  // 4. dist/ の型定義。Temporal の型を参照すると、利用側の lib に ESNext.Temporal が要る
  try {
    execFileSync(
      join(root, "node_modules/.bin/tsc"),
      [
        ..."--ignoreConfig --noEmit --strict --skipLibCheck false".split(" "),
        ..."--target ES2025 --lib ES2025 --module NodeNext".split(" "),
        "--types",
        "",
        join(unpacked, "dist/index.d.ts"),
        join(unpacked, "dist/locale/ja.d.ts"),
      ],
      { cwd: work, encoding: "utf8", stdio: "pipe" },
    );
  } catch (error) {
    problems.push(`型定義が、lib が ES2025 だけの環境で通らない:\n${error.stdout || error}`);
  }

  if (problems.length === 0) {
    console.log(`check:pack: ${packed.filename} の ${actual.size} ファイルを確かめた。問題なし`);
    console.log(`  大きさ: ${packed.size} バイト（展開すると ${packed.unpackedSize} バイト）`);
    console.log(`  integrity: ${packed.integrity}`);
    if (keep) {
      copyFileSync(tarball, join(root, packed.filename));
      console.log(`  ${packed.filename} を残した`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
