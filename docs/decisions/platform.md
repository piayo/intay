# 決定: 実行環境・配布・開発ツール

決定を節ごとに置く。番号は変えない。覆すときは節を消さず、状態を「廃止（→ 新しい番号）」にする。

## PLT-1 Temporal は対象環境すべてで使える前提にする

- 状態: 採用（2026-12-03）
- 決定:
  - Temporal と `Intl.DurationFormat` がある環境だけを対象にする
  - ポリフィル・フォールバック・エンジンの切り替えを持たない
- 理由:
  - 2026-12-03 時点で、Temporal は Chrome 144 以降・Firefox 139 以降・Node.js 26 で使える
  - Safari の正式版は未対応だが、対応する予定がある（Technology Preview と 27.3 ベータで対応との報告）
- 影響:
  - WebKit もテストの対象として扱う。Playwright 1.65 の WebKit に Temporal があることを確かめた（2026-12-04）
  - Safari 正式版の対応状況は、リリース前に確かめ直さない（2026-12-07 に変更。当初は Phase 9 で確かめる予定だった）

## PLT-2 配布の形

- 状態: 採用（2026-12-04）
- 決定:
  - ESM のみ。エントリは `exports["."]` の 1 つで、`sideEffects: false`
  - ランタイム依存はゼロ
  - `tsc` だけで `dist/` に JS と型定義を出す。バンドラーは使わない
  - source map と declaration map は出さない（2026-12-04）
  - `engines.node` は `>=26`
  - ソースの相対 import は `.js` の拡張子で書く
  - パッケージには、`dist/` に加えて README・`docs/api.md`・`docs/compatibility.md`・`skills/` を入れる（2026-12-04 追加）
- 理由:
  - 依存のないライブラリなので、バンドラーで得るものがない
  - 利用者と AI が、インストールした版と一致する文書と移行手順を `node_modules/intay/` で読めるようにする
  - map が指す `src/` を同梱しないと、map は役に立たない。`dist/` は読みやすい JS のままなので、`src/` を同梱してまで map を出す理由がない
  - `.ts` の拡張子で書いて `rewriteRelativeImportExtensions` で書き換えると、型定義の import が `.ts` のまま残る（実測）

## PLT-3 開発ツール

- 状態: 採用（2026-12-04）
- 決定:

  | 用途 | 採用 |
  |---|---|
  | 実行環境 | Node.js 26（`.nvmrc`） |
  | パッケージ管理 | pnpm |
  | 型検査・ビルド | TypeScript 7.0（`lib` に `ESNext.Temporal` と `ESNext.Intl`） |
  | テスト | Vitest 5.1。ブラウザでは `@vitest/browser-playwright` と Playwright 1.65 で Chromium・Firefox・WebKit を動かす |
  | 比較の基準 | `dayjs` 1.11（開発用依存だけ。テストと確認ページで使う） |
  | Lint・整形 | oxlint・oxfmt。Markdown は整形しない |
  | 確認ページ | Vite 8.4（`example/`） |

- 理由:
  - Temporal を実際のブラウザで確かめる必要がある
  - oxfmt で Markdown を整形すると、表の桁揃えだけで差分が膨らむ
  - 確認ページの設定は `vite example` だけで足りるので、`vite.config.ts` は置かない。Vite は設定ファイルを root（`example/`）から探すため、ルートに置いても読まれない
- 影響: 開発用の依存を足すときは、先に理由を説明して合意を得る
