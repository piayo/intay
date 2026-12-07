/**
 * 書式を指定して文字列を読む（BHV-6）。
 *
 * 書式を、数字を読むトークンと、読み飛ばす文字数に分ける。入力は左から順に当てる。
 * 厳密なときは、読んだ日時を同じ書式で出し直して、入力と一致するかを確かめる。
 */
import { format } from "./format.js";
import { fromEpochMilliseconds, fromFields, orInvalid, type Fields } from "./input.js";
import type { LocaleName } from "./types.js";

/**
 * 書式の部品。`[...]` のエスケープ、区切りの並び、トークンの順に試す。
 * どれにも合わない文字（`年` や `T` など）は、書式にないものとして扱う。
 */
const PARTS =
  /\[([^[]*)\]|([-_:/.,()\s]+)|(LTS?|L{1,4}|l{1,4}|A|a|Q|YYYY|YY?|ww?|M{1,4}|Do|DD?|hh?|HH?|mm?|ss?|S{1,3}|z|ZZ?|X|x)/g;

type Field = keyof Fields;
type Reader = readonly [pattern: RegExp, field: Field];

const ONE_OR_TWO = /\d\d?/;
const TWO = /\d\d/;

/** 読めるトークン。ほかのトークンは `TypeError` にする。 */
const READERS: ReadonlyMap<string, Reader> = new Map<string, Reader>([
  ["YYYY", [/\d{4}/, "year"]],
  ["M", [ONE_OR_TWO, "month"]],
  ["MM", [TWO, "month"]],
  ["D", [ONE_OR_TWO, "day"]],
  ["DD", [TWO, "day"]],
  ["H", [ONE_OR_TWO, "hour"]],
  ["HH", [ONE_OR_TWO, "hour"]],
  ["m", [ONE_OR_TWO, "minute"]],
  ["mm", [ONE_OR_TWO, "minute"]],
  ["s", [ONE_OR_TWO, "second"]],
  ["ss", [ONE_OR_TWO, "second"]],
  ["SSS", [/\d{3}/, "millisecond"]],
]);

/** 数字を読むトークンか、読み飛ばす文字数。 */
type Step = Reader | number;

function compile(template: string): Step[] {
  const steps: Step[] = [];
  for (const [, escaped, separator, token] of template.matchAll(PARTS)) {
    if (token === undefined) {
      steps.push((escaped ?? separator ?? "").length);
      continue;
    }
    const reader = READERS.get(token);
    if (reader === undefined) {
      throw new TypeError(`intay: 書式トークン ${token} は、解析では使えません`);
    }
    steps.push(reader);
  }
  return steps;
}

/**
 * 入力から欄を読む。読めないトークンがあれば `null`。
 *
 * - トークンは、今の位置から後ろで最初に合う数字を読む。読んだ数字は、入力から取り除く
 * - 区切りとエスケープは、中身を比べずに、その文字数だけ位置を進める
 * - 最後のトークンより後ろに残った文字は、見ない
 */
function read(text: string, steps: readonly Step[]): Partial<Record<Field, number>> | null {
  const fields: Partial<Record<Field, number>> = {};
  let rest = text;
  let position = 0;
  for (const step of steps) {
    if (typeof step === "number") {
      position += step;
      continue;
    }
    const [pattern, field] = step;
    const digits = pattern.exec(rest.slice(position))?.[0];
    if (digits === undefined) return null;
    fields[field] = Number(digits);
    rest = rest.replace(digits, "");
  }
  return fields;
}

/**
 * 書式を指定して読む。読めなければ `null`（不正な日時）。
 *
 * 書式にない欄と、値が 0 の年・月・日は、今日の日付から補う。
 *
 * - 年がなければ今年
 * - 月がなければ、年があれば 1 月、年もなければ今月
 * - 日がなければ、年も月もなければ今日、どちらかがあれば 1 日
 * - 時刻は 0
 */
export function parse(
  text: unknown,
  template: string,
  strict: boolean,
  locale: LocaleName,
): Temporal.ZonedDateTime | null {
  const steps = compile(template);
  // 文字列でない入力と、部品が 1 つもない書式は、不正な日時にする
  if (typeof text !== "string" || steps.length === 0) return null;
  const fields = read(text, steps);
  if (fields === null) return null;

  const timeZone = Temporal.Now.timeZoneId();
  return orInvalid(() => {
    const today = fromEpochMilliseconds(Date.now(), timeZone);
    const { year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0 } = fields;
    const zdt = fromFields(
      {
        year: year || today.year,
        month: month || (year ? 1 : today.month),
        day: day || (year || month ? 1 : today.day),
        hour,
        minute,
        second,
        millisecond: fields.millisecond ?? 0,
      },
      timeZone,
    );
    return strict && format(zdt, template, locale) !== text ? null : zdt;
  });
}
