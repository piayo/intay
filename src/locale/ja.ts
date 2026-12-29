/**
 * 読み込むと、ロケール `ja` を使えるようにする（API-7）。入口は `@piayo/intay/locale/ja`。
 *
 * `ja` だけの規則と文字列を持つ。月名などの名前は Intl から作る（BHV-5）。
 *
 * ```ts
 * import { intay } from "@piayo/intay";
 * import "@piayo/intay/locale/ja";
 * intay.locale("ja");
 * ```
 */
import { register } from "./index.js";

register("ja", {
  // いちばん短い曜日名（`dd`）。短い名前と同じ（`金`）
  weekdayMin: ({ short }) => short,
  // 相対時間の文字列表（BHV-1）
  relativeTime: {
    future: "%s後",
    past: "%s前",
    s: "数秒",
    m: "1分",
    mm: "%d分",
    h: "1時間",
    hh: "%d時間",
    d: "1日",
    dd: "%d日",
    M: "1ヶ月",
    MM: "%dヶ月",
    y: "1年",
    yy: "%d年",
  },
});
