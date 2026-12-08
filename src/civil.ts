/**
 * 暦の計算を、整数だけで行う近道（BHV-13）。
 *
 * タイムゾーンのオフセットが変わらない区間を Temporal から調べて、控える。区間の中では、
 * エポックミリ秒と年月日時分秒を、整数の計算だけで行き来できる。
 *
 * ここの関数は、Temporal と同じ結果になると言えるときだけ値を返す。言えないとき（区間の端の近く、
 * 表せる範囲の端の近く、範囲外の値）は `undefined` を返し、呼び出し側が Temporal の手順に回す。
 */

const DAY = 86_400_000;

/**
 * 区間の端から、これより近い時点は扱わない。
 *
 * オフセットどうしの差は 2 日より小さいので、端からこれだけ離れた時計の時刻は、ほかの区間に現れない。
 * 存在しない時刻と重複する時刻は、端の近くにしかない。
 */
const MARGIN = 2 * DAY;

/** 表せるエポックミリ秒の上限。 */
const MAX_EPOCH_MILLISECONDS = 8.64e15;

/**
 * 表せる範囲の端から、これより近い日時は扱わない。
 *
 * 端の近くでは、途中の計算（年の最初の時点など）が範囲の外に出て、不正な日時になることがある。
 * その結果を Temporal の手順と同じにする。
 */
const EDGE = 400 * DAY;

/** タイムゾーンごとに控える区間の数の上限。超えたら空にする。夏時間のある地域で、約 250 年ぶん。 */
const MAX_SPANS = 512;

/** 控えるタイムゾーンの数の上限。超えたら空にする。 */
const MAX_ZONES = 8;

/** オフセットが変わらない区間。`start <= ms < end`。 */
export interface Span {
  readonly zone: string;
  readonly start: number;
  readonly end: number;
  /** オフセット（ミリ秒）。 */
  readonly offset: number;
}

/** タイムゾーンごとの区間。`start` の小さい順に並べる。区間どうしは重ならない。 */
const spansByZone = new Map<string, Span[]>();

/** 直前に使った区間。続けて同じあたりの日時を扱うことが多い。 */
let recent: Span | undefined;

/** `start <= ms` を満たす最後の区間の位置。なければ -1。 */
function indexBefore(spans: readonly Span[], ms: number): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((spans[middle] as Span).start <= ms) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

/** `ms` を含む区間を Temporal から調べて、控える。調べられなければ `undefined`。 */
function buildSpan(ms: number, zone: string, spans: Span[], index: number): Span | undefined {
  let span: Span;
  try {
    const zdt = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
    const offset = zdt.offsetNanoseconds / 1e6;
    if (!Number.isInteger(offset)) return undefined;
    // ms 以前で最後の切り替えと、ms より後で最初の切り替え
    const previous = Temporal.Instant.fromEpochMilliseconds(ms + 1)
      .toZonedDateTimeISO(zone)
      .getTimeZoneTransition("previous");
    const next = zdt.getTimeZoneTransition("next");
    span = {
      zone,
      start: previous === null ? -Infinity : previous.epochMilliseconds,
      end: next === null ? Infinity : next.epochMilliseconds,
      offset,
    };
  } catch (error) {
    // 表せる範囲の端では、切り替えを調べられないことがある
    if (error instanceof RangeError) return undefined;
    throw error;
  }
  if (spans.length >= MAX_SPANS) spans.length = 0;
  spans.splice(spans.length === 0 ? 0 : index + 1, 0, span);
  return span;
}

/** タイムゾーンの区間の並び。 */
function spansOf(zone: string): Span[] {
  let spans = spansByZone.get(zone);
  if (spans === undefined) {
    if (spansByZone.size >= MAX_ZONES) spansByZone.clear();
    spans = [];
    spansByZone.set(zone, spans);
  }
  return spans;
}

/** タイムゾーン `zone` で `ms` を含む区間。控えになければ、Temporal から調べる。 */
function spanAt(ms: number, zone: string): Span | undefined {
  if (recent !== undefined && recent.zone === zone && ms >= recent.start && ms < recent.end) {
    return recent;
  }
  const spans = spansOf(zone);
  const index = indexBefore(spans, ms);
  const found = spans[index];
  const span = found !== undefined && ms < found.end ? found : buildSpan(ms, zone, spans, index);
  if (span !== undefined) recent = span;
  return span;
}

/** 次に同じあたりの日時を扱うときのために、区間を控えておく。 */
export function remember(ms: number, zone: string): void {
  spanAt(ms, zone);
}

/** 時計の日時。欄の名前と値は、`Temporal.PlainDateTime` と同じ（月は 1 始まり、曜日は月曜が 1）。 */
export interface Clock {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly dayOfWeek: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

/** 整数で計算した時計の日時。 */
export interface Civil extends Clock {
  /** 時計の時刻を、エポックミリ秒と同じ物差しで数えた値（エポックミリ秒 + オフセット）。 */
  readonly local: number;
  readonly span: Span;
}

/** 欄を読める日時（年・月・日・時・分・秒・ミリ秒）。月と日は 1 始まり。 */
interface DateTimeFields {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

/** 1970-01-01 からの日数（先発グレゴリオ暦）。 */
function daysFromCivil(year: number, month: number, day: number): number {
  // 年を 3 月から始めると、うるう日が年の最後になる
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

const isLeapYear = (year: number): boolean =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const daysInMonth = (year: number, month: number): number =>
  month === 2 && isLeapYear(year) ? 29 : (DAYS_IN_MONTH[month - 1] as number);

/**
 * エポックミリ秒を、タイムゾーン `zone` の時計の日時にする。整数で計算できなければ `undefined`。
 *
 * タイムゾーンは、呼び出し側が決めて渡す。インスタンスのタイムゾーンは 1 つに決まっていて、
 * 途中で変わらない（BHV-12）。
 */
export function civilAt(ms: number, zone: string): Civil | undefined {
  if (!(Math.abs(ms) <= MAX_EPOCH_MILLISECONDS - EDGE)) return undefined;
  const span = spanAt(ms, zone);
  if (span === undefined) return undefined;
  const local = ms + span.offset;
  const days = Math.floor(local / DAY);
  const rest = local - days * DAY;
  // 日数から年月日を出す。400 年（146097 日）の周期の中の位置から求める
  const shifted = days + 719_468;
  const era = Math.floor(shifted / 146_097);
  const dayOfEra = shifted - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthFromMarch = Math.floor((5 * dayOfYear + 2) / 153);
  const month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9;
  const seconds = Math.floor(rest / 1000);
  const minutes = Math.floor(seconds / 60);
  return {
    year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0),
    month,
    day: dayOfYear - Math.floor((153 * monthFromMarch + 2) / 5) + 1,
    // 1970-01-01 は木曜（4）
    dayOfWeek: ((((days + 3) % 7) + 7) % 7) + 1,
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
    second: seconds % 60,
    millisecond: rest - seconds * 1000,
    local,
    span,
  };
}

/** オフセットを、分にする。分より下は四捨五入する（標準時ができる前の日時にだけ現れる）。 */
export const offsetMinutesOf = (civil: Civil): number => Math.round(civil.span.offset / 60_000);

/** 時計の時刻が、この区間の中の 1 つの時点に決まるなら、そのエポックミリ秒。 */
function epochInSpan(local: number, span: Span): number | undefined {
  const ms = local - span.offset;
  return ms >= span.start + MARGIN &&
    ms < span.end - MARGIN &&
    Math.abs(ms) <= MAX_EPOCH_MILLISECONDS
    ? ms
    : undefined;
}

/**
 * 時計の時刻が、控えた区間の中の 1 つの時点に決まるなら、そのエポックミリ秒。
 *
 * 先に `first` を試す。その外なら、同じタイムゾーンの控えから探す（切り替えをまたぐ計算）。
 */
function epochOfLocal(local: number, first: Span): number | undefined {
  const ms = epochInSpan(local, first);
  if (ms !== undefined) return ms;
  // オフセットを引く前の値で区間を探す。端から離れていれば、引いたあとも同じ区間にある
  const spans = spansByZone.get(first.zone);
  const span = spans?.[indexBefore(spans, local)];
  return span === undefined ? undefined : epochInSpan(local, span);
}

/**
 * 欄を、時計の時刻（エポックミリ秒と同じ物差しで数えた値）にする。UTC の欄なら、エポックミリ秒になる。
 *
 * 範囲外の値（13 月、30 日までの月の 31 日、24 時など）があるときは `undefined`。
 */
export function localFromFields(fields: DateTimeFields): number | undefined {
  const { year, month, day, hour, minute, second, millisecond } = fields;
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  if (hour > 23 || minute > 59 || second > 59 || millisecond > 999) return undefined;
  return (
    daysFromCivil(year, month, day) * DAY +
    ((hour * 60 + minute) * 60 + second) * 1000 +
    millisecond
  );
}

/**
 * タイムゾーン `zone` の欄から、エポックミリ秒を出す。
 *
 * 範囲外の値があるときと、控えた区間で決められないときは `undefined`。
 */
export function epochFromFields(fields: DateTimeFields, zone: string): number | undefined {
  const local = localFromFields(fields);
  if (local === undefined) return undefined;
  if (recent !== undefined && recent.zone === zone) {
    const ms = epochInSpan(local, recent);
    if (ms !== undefined) return ms;
  }
  const spans = spansByZone.get(zone);
  const span = spans?.[indexBefore(spans, local)];
  if (span === undefined) return undefined;
  const ms = epochInSpan(local, span);
  if (ms !== undefined) recent = span;
  return ms;
}

/** 1 日の中の時刻（ミリ秒）。 */
const timeOfDay = (civil: Civil): number =>
  ((civil.hour * 60 + civil.minute) * 60 + civil.second) * 1000 + civil.millisecond;

/** 時計の時刻を、`milliseconds` だけ進める。 */
export function shift(civil: Civil, milliseconds: number): number | undefined {
  return epochOfLocal(civil.local + milliseconds, civil.span);
}

/** 日を足す。時計の時刻は変えない。 */
export function addDays(civil: Civil, days: number): number | undefined {
  return shift(civil, days * DAY);
}

/** 月を足す。日は、足した先の月末に丸める。時計の時刻は変えない。 */
export function addMonths(civil: Civil, months: number): number | undefined {
  const total = civil.year * 12 + (civil.month - 1) + months;
  if (!Number.isSafeInteger(total)) return undefined;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  const day = Math.min(civil.day, daysInMonth(year, month));
  return epochOfLocal(daysFromCivil(year, month, day) * DAY + timeOfDay(civil), civil.span);
}

/** 最初の時点と最後の時点を求められる単位。 */
export type BoundaryUnit =
  | "year"
  | "month"
  | "week"
  | "day"
  | "date"
  | "hour"
  | "minute"
  | "second";

/** 単位の最初の時点の、時計の時刻。`steps` が 1 なら、次の単位の最初の時点。 */
function startLocal(civil: Civil, unit: BoundaryUnit, steps: 0 | 1): number {
  switch (unit) {
    case "year":
      return daysFromCivil(civil.year + steps, 1, 1) * DAY;
    case "month": {
      const total = civil.year * 12 + (civil.month - 1) + steps;
      const year = Math.floor(total / 12);
      return daysFromCivil(year, total - year * 12 + 1, 1) * DAY;
    }
    case "week":
      // 週は日曜から始まる
      return civil.local - timeOfDay(civil) + (steps * 7 - (civil.dayOfWeek % 7)) * DAY;
    case "day":
    case "date":
      return civil.local - timeOfDay(civil) + steps * DAY;
    case "hour":
      return civil.local - (timeOfDay(civil) % 3_600_000) + steps * 3_600_000;
    case "minute":
      return civil.local - (timeOfDay(civil) % 60_000) + steps * 60_000;
    case "second":
      return civil.local - civil.millisecond + steps * 1000;
  }
}

/** 単位の最初の時点。 */
export function startOfUnit(civil: Civil, unit: BoundaryUnit): number | undefined {
  return epochOfLocal(startLocal(civil, unit, 0), civil.span);
}

/** 単位の最後の時点。次の単位の最初の時点の、1 ミリ秒前。 */
export function endOfUnit(civil: Civil, unit: BoundaryUnit): number | undefined {
  const next = epochOfLocal(startLocal(civil, unit, 1), civil.span);
  return next === undefined ? undefined : next - 1;
}
