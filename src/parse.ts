/**
 * 書式を指定して文字列を読む（BHV-6）。
 *
 * 書式を、数字か午前午後を読むトークンと、読み飛ばす文字数に分ける。入力は左から順に当てる。
 * 厳密なときは、読んだ日時を同じ書式で出し直して、入力と一致するかを確かめる。
 */
import {
  civilAt,
  epochFromFields,
  offsetMinutesOf as civilOffsetMinutesOf,
  remember,
} from "./civil.js";
import { format, offsetMinutesOf } from "./format.js";
import { fromEpochMilliseconds, fromFields, orInvalid, type Fields } from "./input.js";
import { namesOf, type Locales } from "./locale/index.js";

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
  ["YY", [TWO, "year"]],
  ["M", [ONE_OR_TWO, "month"]],
  ["MM", [TWO, "month"]],
  ["D", [ONE_OR_TWO, "day"]],
  ["DD", [TWO, "day"]],
  ["H", [ONE_OR_TWO, "hour"]],
  ["HH", [ONE_OR_TWO, "hour"]],
  ["h", [ONE_OR_TWO, "hour"]],
  ["hh", [ONE_OR_TWO, "hour"]],
  ["m", [ONE_OR_TWO, "minute"]],
  ["mm", [ONE_OR_TWO, "minute"]],
  ["s", [ONE_OR_TWO, "second"]],
  ["ss", [ONE_OR_TWO, "second"]],
  ["SSS", [/\d{3}/, "millisecond"]],
]);

/** 午前午後の名前を読むトークン（`A`・`a`）。 */
const MERIDIEM = "meridiem";

/** 数字を読むトークンか、午前午後か、読み飛ばす文字数。 */
type Step = Reader | typeof MERIDIEM | number;

function compile(template: string): Step[] {
  const steps: Step[] = [];
  for (const [, escaped, separator, token] of template.matchAll(PARTS)) {
    if (token === undefined) {
      steps.push((escaped ?? separator ?? "").length);
      continue;
    }
    if (token === "A" || token === "a") {
      steps.push(MERIDIEM);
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

/** 書式ごとの部品の並び。同じ書式をくり返し使うときに、分け直さない。 */
const compiled = new Map<string, readonly Step[]>();

/** 控える書式の数の上限。超えたら空にする。 */
const MAX_COMPILED = 100;

function stepsOf(template: string): readonly Step[] {
  let steps = compiled.get(template);
  if (steps === undefined) {
    steps = compile(template);
    if (compiled.size >= MAX_COMPILED) compiled.clear();
    compiled.set(template, steps);
  }
  return steps;
}

/** 2 桁の年を 4 桁にする。69〜99 は 1900 年代、00〜68 は 2000 年代。 */
const fullYear = (year: number): number => year + (year > 68 ? 1900 : 2000);

/** 午前か午後の名前を、`position` から後ろで探す。大文字と小文字は区別しない。 */
function findMeridiem(
  text: string,
  position: number,
  names: readonly string[],
): { start: number; end: number; afternoon: boolean } | null {
  const lower = text.toLowerCase();
  let found: { start: number; end: number; afternoon: boolean } | null = null;
  for (const [index, name] of names.entries()) {
    const start = name === "" ? -1 : lower.indexOf(name.toLowerCase(), position);
    if (start >= 0 && (found === null || start < found.start)) {
      found = { start, end: start + name.length, afternoon: index === 1 };
    }
  }
  return found;
}

/**
 * 入力から欄を読む。読めないトークンがあれば `null`。
 *
 * - トークンは、今の位置から後ろで最初に合う数字か、午前午後の名前を読む。読んだものは、入力から取り除く
 * - 区切りとエスケープは、中身を比べずに、その文字数だけ位置を進める
 * - 最後のトークンより後ろに残った文字は、見ない
 */
function read(
  text: string,
  steps: readonly Step[],
  locale: string,
  locales?: Locales,
): Partial<Record<Field, number>> | null {
  const fields: Partial<Record<Field, number>> = {};
  let afternoon: boolean | undefined;
  let rest = text;
  let position = 0;
  for (const step of steps) {
    if (typeof step === "number") {
      position += step;
      continue;
    }
    if (step === MERIDIEM) {
      const found = findMeridiem(rest, position, namesOf(locale, locales).meridiem);
      if (found === null) return null;
      afternoon = found.afternoon;
      rest = rest.slice(0, found.start) + rest.slice(found.end);
      continue;
    }
    const [pattern, field] = step;
    const digits = pattern.exec(rest.slice(position))?.[0];
    if (digits === undefined) return null;
    fields[field] = pattern === TWO && field === "year" ? fullYear(Number(digits)) : Number(digits);
    rest = rest.replace(digits, "");
  }
  // 午前の 12 時は 0 時、午後の 1〜11 時は 13〜23 時。24 時間の時（13 時など）は、そのまま
  if (fields.hour !== undefined && afternoon !== undefined) {
    if (afternoon && fields.hour < 12) fields.hour += 12;
    else if (!afternoon && fields.hour === 12) fields.hour = 0;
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
 *
 * 文字列は、タイムゾーン `zone` の時計の時刻として読む。
 */
export function parse(
  text: unknown,
  template: string,
  strict: boolean,
  zone: string,
  locale: string,
  locales?: Locales,
): Temporal.ZonedDateTime | number | null {
  const steps = stepsOf(template);
  // 文字列でない入力と、部品が 1 つもない書式は、不正な日時にする
  if (typeof text !== "string" || steps.length === 0) return null;
  const fields = read(text, steps, locale, locales);
  if (fields === null) return null;

  return orInvalid(() => {
    // 今日の日付は、年がないときにだけ要る
    let today: Temporal.ZonedDateTime | undefined;
    const now = () => (today ??= fromEpochMilliseconds(Date.now(), zone));
    const { year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0 } = fields;
    const full = {
      year: year || now().year,
      month: month || (year ? 1 : now().month),
      day: day || (year || month ? 1 : now().day),
      hour,
      minute,
      second,
      millisecond: fields.millisecond ?? 0,
    };
    // 整数の計算で済めば、日時のオブジェクトを作らない（BHV-13）
    const ms = epochFromFields(full, zone);
    if (ms !== undefined) {
      if (!strict) return ms;
      const civil = civilAt(ms, zone);
      if (civil !== undefined) {
        const written = format(civil, civilOffsetMinutesOf(civil), template, locale, locales);
        return written === text ? ms : null;
      }
    }
    const zdt = fromFields(full, zone);
    remember(zdt.epochMilliseconds, zone);
    if (!strict) return zdt;
    const written = format(zdt.toPlainDateTime(), offsetMinutesOf(zdt), template, locale, locales);
    return written === text ? zdt : null;
  });
}
