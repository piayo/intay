/** `ja` だけの規則。名前そのものは Intl から作る（BHV-5）。 */

/** いちばん短い曜日名（`dd`）。短い名前と同じ（`金`）。 */
export const weekdayMin = ({ short }: { readonly short: string }): string => short;
