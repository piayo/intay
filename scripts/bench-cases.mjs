// 性能を比べる事例と、測り方。scripts/bench.mjs が束ねて、Node.js とブラウザで同じコードを動かす。
// 実行環境の API は使わない（時計は呼び出し側から受け取る）。

/** 1 回の計測の長さ（ミリ秒）と、計測の回数。結果は中央値。 */
const ROUND_MS = 100;
const ROUNDS = 7;

/**
 * 事例: 分類、名前、測る式。式の中では、関数 `d` と PRELUDE の値を使える。
 * 結果が実行のたびに変わる事例は、名前を UNCHECKED に入れる。
 */
export const CASES = [
  ["生成", "今の日時", `d()`],
  ["生成", "文字列（日付）", `d("2026-12-04")`],
  ["生成", "文字列（日時）", `d("2026-12-04T10:20:30")`],
  ["生成", "文字列（オフセット付き）", `d("2026-12-04T10:20:30+09:00")`],
  ["生成", "文字列（UTC。toISOString の形）", `d("2026-12-04T01:20:30.123Z")`],
  ["生成", "数値", `d(MS)`],
  ["生成", "Date", `d(DATE)`],
  ["生成", "書式を指定した解析（厳密）", `d("2026-12-04 10:20", "YYYY-MM-DD HH:mm", true)`],
  [
    "取得・設定",
    "year() から second() までの 7 つ",
    `base.year() + base.month() + base.date() + base.day() + base.hour() + base.minute() + base.second()`,
  ],
  ["取得・設定", "set（月）", `base.set("month", 5)`],
  ["算術", "add（日）", `base.add(1, "day")`],
  ["算術", "add（月）", `base.add(1, "month")`],
  ["算術", "subtract（時）", `base.subtract(1, "hour")`],
  ["開始・終了", "startOf（月）", `base.startOf("month")`],
  ["開始・終了", "endOf（日）", `base.endOf("day")`],
  ["比較", "isBefore", `base.isBefore(other)`],
  ["比較", "isSame（日）", `base.isSame(other, "day")`],
  ["比較", "isBetween（日）", `base.isBetween(other, later, "day", "[]")`],
  ["差分", "diff（日）", `base.diff(other, "day")`],
  ["差分", "diff（月）", `base.diff(other, "month")`],
  ["書式", "format()", `base.format()`],
  ["書式", "format（数字だけ）", `base.format("YYYY-MM-DD HH:mm:ss")`],
  ["書式", "format（曜日の名前）", `base.format("YYYY年M月D日(dd)")`],
  ["変換", "toDate", `base.toDate()`],
  ["変換", "toISOString", `base.toISOString()`],
  ["相対時間", "from", `base.from(other)`],
  ["相対時間", "作ってすぐ fromNow（5 分前）", `d(NOW - 300_000).fromNow()`],
  ["相対時間", "作ってすぐ fromNow（3 日前）", `d(NOW - 259_200_000).fromNow()`],
  ["期間", "生成と asHours", `d.duration(90, "minutes").asHours()`],
  ["期間", "humanize", `length.humanize()`],
  [
    "組み合わせ",
    "読んで、足して、書式にする",
    `d("2026-12-04").add(1, "month").format("YYYY-MM-DD")`,
  ],
  ["組み合わせ", "月の暦を作る（42 日分）", `calendar()`],
];

const UNCHECKED = new Set(["今の日時"]);

/** 式から見える値。ライブラリごとに作る。 */
const PRELUDE = `
  const MS = Date.UTC(2026, 11, 4, 6, 7, 9, 123);
  const DATE = new Date(MS);
  const NOW = Date.now();
  const base = d("2026-12-04T15:07:09.123");
  const other = d("2026-09-01T08:00:00");
  const later = d("2027-01-15T00:00:00");
  const length = d.duration(2, "hours");
  const calendar = () => {
    let sum = 0;
    let day = base.startOf("month").startOf("week");
    for (let k = 0; k < 42; k += 1) {
      sum += day.format("YYYY-MM-DD").length + day.day() + (day.isSame(base, "month") ? 1 : 0);
      day = day.add(1, "day");
    }
    return sum;
  };
`;

/**
 * 式を n 回くり返す関数を作る。
 *
 * ライブラリごとに別の関数にするため、文字列から作る。同じ関数を使い回すと、エンジンが集める型の情報が
 * 2 つのライブラリで混ざり、どちらも遅くなる。
 */
function compile(expression, d) {
  const make = new Function(
    "d",
    `${PRELUDE}
    return (n) => {
      let last;
      for (let i = 0; i < n; i += 1) last = (${expression});
      return last;
    };`,
  );
  return make(d);
}

/** 比べられる形にする。インスタンスは時点、Date は時刻値、ほかは文字列。 */
function comparable(value) {
  if (value instanceof Date) return String(value.getTime());
  if (value !== null && typeof value === "object") return String(value.valueOf());
  return String(value);
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** 1 回の計測が ROUND_MS くらいになる、くり返しの回数を決める。エンジンの最適化を済ませる役目もある。 */
function calibrate(loop, now) {
  let count = 1;
  for (;;) {
    const start = now();
    loop(count);
    const elapsed = now() - start;
    if (elapsed >= ROUND_MS / 4) return Math.max(1, Math.round((count * ROUND_MS) / elapsed));
    count *= 2;
  }
}

/**
 * すべての事例を測る。
 *
 * @param {Record<string, Function>} libraries 名前と、日時を作る関数
 * @param {() => number} now ミリ秒の時計
 * @returns {{ group: string, name: string, nanoseconds: number[] }[]} 1 回あたりの時間。libraries と同じ順
 */
export function run(libraries, now) {
  const functions = Object.values(libraries);
  const rows = [];
  for (const [group, name, expression] of CASES) {
    const loops = functions.map((d) => compile(expression, d));
    if (!UNCHECKED.has(name)) {
      const results = loops.map((loop) => comparable(loop(1)));
      if (new Set(results).size !== 1) {
        throw new Error(`bench: 「${name}」の結果が違う: ${results.join(" / ")}`);
      }
    }
    const counts = loops.map((loop) => calibrate(loop, now));
    const samples = loops.map(() => []);
    // ライブラリを交互に測る。途中で実行環境の調子が変わっても、片方だけが損をしない
    for (let round = 0; round < ROUNDS; round += 1) {
      for (const [index, loop] of loops.entries()) {
        const start = now();
        loop(counts[index]);
        samples[index].push(((now() - start) * 1e6) / counts[index]);
      }
    }
    rows.push({ group, name, nanoseconds: samples.map(median) });
  }
  return rows;
}
