/**
 * 指定したタイムゾーンの名前とオフセット（BHV-15）。
 *
 * タイムゾーンは、IANA の名前（`Asia/Tokyo`）・`UTC`・オフセット（`+09:00`）のどれか。どれも Temporal が扱える。
 */

/** UTC を表す名前。 */
export const UTC = "UTC";

/** 控える数の上限。超えたら空にする。 */
const MAX_CACHE = 50;

/** 控えから取る。なければ作って控える。 */
function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let value = cache.get(key);
  if (value === undefined) {
    value = make();
    if (cache.size >= MAX_CACHE) cache.clear();
    cache.set(key, value);
  }
  return value;
}

const zoneIds = new Map<string, string>();

/**
 * タイムゾーンの名前を確かめて、決まった書き方にする（`asia/tokyo` は `Asia/Tokyo`）。
 * UTC の別名（`Etc/UTC`・`GMT`・`+00:00` など）は `UTC` にする。使えない名前は `RangeError`。
 */
export function zoneId(name: unknown): string {
  if (typeof name !== "string") {
    throw new TypeError("intay: タイムゾーンには文字列だけを渡せます");
  }
  return cached(zoneIds, name, () => {
    let zdt: Temporal.ZonedDateTime;
    try {
      zdt = new Temporal.ZonedDateTime(0n, name);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      throw new RangeError(`intay: タイムゾーン ${name} は使えません`);
    }
    const id = zdt.timeZoneId;
    return id === "+00:00" || zdt.equals(zdt.withTimeZone(UTC)) ? UTC : id;
  });
}

const OFFSET_TEXT = /^([+-])(\d\d):?(\d\d)?$/;

/**
 * オフセットを、タイムゾーンの名前にする（`540`・`9`・`"+09:00"` は `+09:00`）。0 は `UTC`。
 *
 * 数値は分。-16〜16 は時間として読む。1 日以上のものと、分より細かいものは `RangeError`。
 */
export function offsetZone(offset: number | string): string {
  let minutes: number;
  if (typeof offset === "string") {
    const [, sign, hour, minute = "0"] = OFFSET_TEXT.exec(offset) ?? [];
    minutes = (Number(hour) * 60 + Number(minute)) * (sign === "-" ? -1 : 1);
    if (Number(minute) > 59) minutes = Number.NaN;
  } else {
    minutes = Math.abs(offset) <= 16 ? offset * 60 : offset;
  }
  const abs = Math.abs(minutes);
  if (!Number.isInteger(abs) || abs >= 1440) {
    throw new RangeError(`intay: オフセット ${String(offset)} は使えません`);
  }
  if (abs === 0) return UTC;
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${minutes < 0 ? "-" : "+"}${pad(Math.trunc(abs / 60))}:${pad(abs % 60)}`;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** `ms` の時点での、タイムゾーンの英語の名前（`EST`・`Eastern Standard Time`）。 */
export function offsetName(ms: number, zone: string, type: "short" | "long"): string | undefined {
  if (type !== "short" && type !== "long") {
    throw new TypeError(`intay: 名前の種類 ${String(type)} は使えません`);
  }
  const formatter = cached(
    formatters,
    `${zone}|${type}`,
    () => new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: type }),
  );
  return formatter.formatToParts(ms).find((part) => part.type === "timeZoneName")?.value;
}
