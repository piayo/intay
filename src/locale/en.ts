/** `en` だけの規則。名前そのものは Intl から作る（BHV-5）。 */

/** いちばん短い曜日名（`dd`）。長い名前の先頭 2 文字（`Fr`）。 */
export const weekdayMin = ({ long }: { readonly long: string }): string => long.slice(0, 2);
