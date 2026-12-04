/**
 * Day.js と Intay に同じ式を渡し、結果を並べて比べるページ。
 * Day.js には、互換の範囲（docs/api.md）を比べるのに要るプラグインを当てる。
 */
import dayjs from "dayjs/esm";
import "dayjs/esm/locale/ja";
import customParseFormat from "dayjs/esm/plugin/customParseFormat";
import duration from "dayjs/esm/plugin/duration";
import isBetween from "dayjs/esm/plugin/isBetween";
import isSameOrAfter from "dayjs/esm/plugin/isSameOrAfter";
import isSameOrBefore from "dayjs/esm/plugin/isSameOrBefore";
import relativeTime from "dayjs/esm/plugin/relativeTime";
import { createIntay, type LocaleName } from "../src/index.js";
import { BASE, CATEGORIES, MORNING, type Case, type Lib } from "./cases.js";

dayjs.extend(customParseFormat);
dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);
dayjs.extend(isBetween);
dayjs.extend(relativeTime);
dayjs.extend(duration);

type Status = "match" | "mismatch" | "todo";
type Outcome =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown };
interface Row {
  readonly index: number;
  readonly code: string;
  readonly note: string;
  readonly dayjs: Outcome;
  readonly intay: Outcome;
  readonly status: Status;
}

const STATUS_LABEL: Record<Status, string> = { match: "一致", mismatch: "不一致", todo: "未実装" };

const params = new URLSearchParams(location.search);
const locale: LocaleName = params.get("locale") === "en" ? "en" : "ja";
dayjs.locale(locale);
// Intay は Day.js 互換を目指すので、同じ型として渡す。足りないメソッドは実行時に「未実装」になる
const intay = createIntay({ locale }) as unknown as Lib;

function attempt(run: Case["run"], lib: Lib): Outcome {
  try {
    return { ok: true, value: run(lib) };
  } catch (error) {
    return { ok: false, error };
  }
}

/** Intay がまだ持っていないメソッドや入力で失敗したか。 */
function isUnimplemented(outcome: Outcome): boolean {
  if (outcome.ok) return false;
  const message = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
  return /is not a function|まだ対応していません/.test(message);
}

function same(a: Outcome, b: Outcome): boolean {
  if (a.ok && b.ok) return Object.is(a.value, b.value);
  if (!a.ok && !b.ok) return a.error?.constructor === b.error?.constructor;
  return false;
}

function show(outcome: Outcome): string {
  if (!outcome.ok) {
    const e = outcome.error;
    return e instanceof Error ? `⚠ ${e.name}: ${e.message}` : `⚠ ${String(e)}`;
  }
  const v = outcome.value;
  if (typeof v === "string") return JSON.stringify(v);
  if (v === null || typeof v !== "object") return String(v);
  return `(非プリミティブ) ${Object.prototype.toString.call(v)}`;
}

/** `(d) => ...` から本体だけを取り出す。 */
function codeOf(run: Case["run"]): string {
  return run
    .toString()
    .replace(/^\(?\s*d\s*\)?\s*=>\s*/, "")
    .replace(/^\{\s*([\s\S]*)\s*\}$/, "$1")
    .replace(/\n\s*/g, " ")
    .trim();
}

const sections = CATEGORIES.map((category) => ({
  category,
  rows: category.cases.map((item, i): Row => {
    const a = attempt(item.run, dayjs);
    const b = attempt(item.run, intay);
    const status: Status = isUnimplemented(b) ? "todo" : same(a, b) ? "match" : "mismatch";
    return {
      index: i + 1,
      code: codeOf(item.run),
      note: item.note ?? "",
      dayjs: a,
      intay: b,
      status,
    };
  }),
}));

// ---- 描画 ----

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Record<string, string>> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

const count = (rows: readonly Row[], status: Status) =>
  rows.filter((r) => r.status === status).length;
const allRows = sections.flatMap((s) => s.rows);

const env = document.querySelector("#env")!;
const temporal = typeof globalThis.Temporal === "object";
env.append(
  el("dt", {}, "タイムゾーン"),
  el(
    "dd",
    {},
    temporal ? Temporal.Now.timeZoneId() : Intl.DateTimeFormat().resolvedOptions().timeZone,
  ),
  el("dt", {}, "Temporal"),
  el("dd", {}, temporal ? "あり" : "なし"),
  el("dt", {}, "Intl.DurationFormat"),
  el("dd", {}, typeof Intl.DurationFormat === "function" ? "あり" : "なし"),
  el("dt", {}, "BASE / MORNING"),
  el("dd", {}, `${BASE} / ${MORNING}`),
  el("dt", {}, "ブラウザ"),
  el("dd", { class: "ua" }, navigator.userAgent),
);

const localeSelect = document.querySelector<HTMLSelectElement>("#locale")!;
localeSelect.value = locale;
localeSelect.addEventListener("change", () => {
  params.set("locale", localeSelect.value);
  location.search = params.toString();
});

const summary = document.querySelector("#summary")!;
for (const status of ["match", "mismatch", "todo"] as const) {
  summary.append(
    el("span", { class: `badge ${status}` }, `${STATUS_LABEL[status]} ${count(allRows, status)}`),
  );
}
summary.append(el("span", { class: "total" }, `全 ${allRows.length} 件`));

const nav = document.querySelector("#nav")!;
const main = document.querySelector("#results")!;
for (const { category, rows } of sections) {
  nav.append(
    el(
      "a",
      { href: `#${category.id}` },
      el("span", {}, category.title),
      el("small", {}, `${count(rows, "match")}/${rows.length}`),
    ),
  );
  const tbody = el("tbody");
  for (const row of rows) {
    tbody.append(
      el(
        "tr",
        { class: row.status, "data-search": `${row.code} ${row.note}`.toLowerCase() },
        el("td", { class: "num" }, String(row.index)),
        el(
          "td",
          {},
          el("code", {}, row.code),
          row.note ? el("div", { class: "note" }, row.note) : "",
        ),
        el("td", { class: row.dayjs.ok ? "value" : "value error" }, show(row.dayjs)),
        el("td", { class: row.intay.ok ? "value" : "value error" }, show(row.intay)),
        el("td", {}, el("span", { class: `badge ${row.status}` }, STATUS_LABEL[row.status])),
      ),
    );
  }
  main.append(
    el(
      "section",
      { id: category.id },
      el(
        "h2",
        {},
        category.title,
        el("small", {}, `一致 ${count(rows, "match")} / ${rows.length}`),
      ),
      category.note ? el("p", { class: "note" }, category.note) : "",
      el(
        "table",
        {},
        el(
          "thead",
          {},
          el(
            "tr",
            {},
            el("th", {}, "#"),
            el("th", {}, "式"),
            el("th", {}, "Day.js"),
            el("th", {}, "Intay"),
            el("th", {}, "判定"),
          ),
        ),
        tbody,
      ),
    ),
  );
}

// ---- 絞り込み ----

const search = document.querySelector<HTMLInputElement>("#search")!;
const checks = [...document.querySelectorAll<HTMLInputElement>("input[name=status]")];
function applyFilter(): void {
  const query = search.value.trim().toLowerCase();
  const shown = new Set(checks.filter((c) => c.checked).map((c) => c.value));
  for (const tr of document.querySelectorAll<HTMLTableRowElement>("tbody tr")) {
    const status = [...tr.classList].find((c) => c in STATUS_LABEL) ?? "";
    tr.hidden =
      !shown.has(status) || (query !== "" && !(tr.dataset["search"] ?? "").includes(query));
  }
  for (const section of document.querySelectorAll("section")) {
    section.hidden = section.querySelectorAll("tbody tr:not([hidden])").length === 0;
  }
}
search.addEventListener("input", applyFilter);
for (const check of checks) check.addEventListener("change", applyFilter);
