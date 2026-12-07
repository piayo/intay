/** `en` だけの規則と文字列。月名などの名前は Intl から作る（BHV-5）。 */

/** いちばん短い曜日名（`dd`）。長い名前の先頭 2 文字（`Fr`）。 */
export const weekdayMin = ({ long }: { readonly long: string }): string => long.slice(0, 2);

/** 相対時間の文字列表（BHV-1）。 */
export const relativeTime = {
  future: "in %s",
  past: "%s ago",
  s: "a few seconds",
  m: "a minute",
  mm: "%d minutes",
  h: "an hour",
  hh: "%d hours",
  d: "a day",
  dd: "%d days",
  M: "a month",
  MM: "%d months",
  y: "a year",
  yy: "%d years",
};
