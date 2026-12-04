/** 同じ式を Day.js と Intay に渡し、結果を比べる。確認ページとテストの両方から使う。 */
import type { Lib } from "./reference.js";

/** 一致・不一致・未実装。 */
export type Status = "match" | "mismatch" | "todo";

export type Outcome =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown };

export function attempt(run: (d: Lib) => unknown, lib: Lib): Outcome {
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
  // 例外は型だけを比べる。メッセージは実装によって違う
  if (!a.ok && !b.ok) {
    return (a.error as object | null)?.constructor === (b.error as object | null)?.constructor;
  }
  return false;
}

export function judge(dayjs: Outcome, intay: Outcome): Status {
  return isUnimplemented(intay) ? "todo" : same(dayjs, intay) ? "match" : "mismatch";
}

export function show(outcome: Outcome): string {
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
export function codeOf(run: (d: Lib) => unknown): string {
  return run
    .toString()
    .replace(/^\(?\s*d\s*\)?\s*=>\s*/, "")
    .replace(/^\{\s*([\s\S]*)\s*\}$/, "$1")
    .replace(/\n\s*/g, " ")
    .trim();
}
