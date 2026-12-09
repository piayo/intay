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
  - `engines` は書かない（2026-12-08 に変更。それまでは `node >=26`）
  - ソースの相対 import は `.js` の拡張子で書く
  - パッケージには、`dist/` に加えて README・`docs/api.md`・`docs/compatibility.md`・`skills/` を入れる（2026-12-04 追加）。LICENSE と CHANGELOG も入れる（2026-12-08 追加）
- 理由:
  - 依存のないライブラリなので、バンドラーで得るものがない
  - 利用者と AI が、インストールした版と一致する文書と移行手順を `node_modules/intay/` で読めるようにする
  - map が指す `src/` を同梱しないと、map は役に立たない。`dist/` は読みやすい JS のままなので、`src/` を同梱してまで map を出す理由がない
  - `engines` があると、古い Node.js でブラウザ向けのビルドだけをする利用者が、パッケージマネージャーの設定によってはインストールできない。動かすのに要る環境は README に書く。開発に使う Node.js は `.nvmrc` で決まる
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

## PLT-4 ライセンスと版

- 状態: 採用（2026-12-08）。パッケージの名前だけ廃止（→ PLT-6。2026-12-09）
- 決定:
  - パッケージの名前は `@piayo/intay`。スコープ付きにする（廃止 → PLT-6）
  - リポジトリは公開する（<https://github.com/piayo/intay>）。`package.json` の `repository` に書く（2026-12-08 追加）
  - ライセンスは MIT
  - 最初の版は 0.1.0。版の番号は Semantic Versioning に従う。0.x の間は、マイナーの版で I/F を変えることがある
  - 版ごとの変更は `CHANGELOG.md` に書く。I/F を変えたとき、同じ入力の結果を変えたときは、必ず書く
- 理由:
  - スコープは持ち主しか使えない。スコープなしの名前のように、公開の前に他人に取られることがない。似た名前のパッケージと取り違えさせる手口にも強い。スコープなしの `intay` は、2026-12-08 の時点で空いていたが、採らなかった
  - Day.js と同じライセンスなので、置き換える利用者にとって条件が変わらない
  - 利用者が、入れる前にソースを確かめられる
  - 実際のコードを置き換えて確かめたのは 1 件だけ。I/F を変える余地を残す

## PLT-5 サプライチェーンへの備え

- 状態: 採用（2026-12-08）
- 決定:
  - **利用者に渡すもの**
    - ランタイム依存は持たない。インストールのときに動くスクリプト（`preinstall`・`install`・`postinstall`・`prepare`）と `bin` も持たない
    - `dist/` の JS は、相対パスの import だけにする。通信・保存・コードの組み立てに使う語（`fetch`・`eval`・`process` など）を書かない
    - 入れるファイルは `package.json` の `files` で数える。`dist/` は `src/` と 1 対 1 に対応させる
    - この 3 つは `pnpm check:pack` が、実際に作った tarball で確かめる。tarball を作る前に `dist/` を消す（`prepack`）
  - **開発用の依存**（`pnpm-workspace.yaml`）
    - 版は `package.json` にそのまま書き、ロックファイルどおりに入れる（`pnpm install --frozen-lockfile`）
    - 公開から 7 日たっていない版は入れない（`minimumReleaseAge`）
    - 前の版より信頼の水準が下がった版は入れない（`trustPolicy: no-downgrade`）
    - 依存の依存を、レジストリ以外から入れない（`blockExoticSubdeps`）
    - 依存のインストール時のスクリプトは動かさない。動かしたいものが出たら install を失敗させる（`strictDepBuilds`）。2026-12-08 の時点で、そういう依存はない
    - pnpm の版を `packageManager` で決める。古い pnpm は、上の設定を黙って読み飛ばす
  - **公開**
    - 確かめた tarball そのものを公開する。公開したあと、レジストリの integrity が手元のものと同じことを確かめる。手順は `CONTRIBUTING.md`
    - 出す先は npm の公開のレジストリだけ。`publishConfig` には `access: "public"` だけを書く（`pnpm check:pack` が確かめる）
    - 公開は、2 要素認証を使って手で行う。トークンは作らない。`.npmrc` と tarball は git に入れない（`.gitignore`）
- 理由:
  - 日時のライブラリは多くのアプリに入る。乗っ取られたときの影響が大きい
  - 開発用の依存が乗っ取られると、`dist/` に手を入れられる。入れる版を遅らせ、スクリプトを動かさず、できた tarball を検査することで、気づく機会を増やす
  - 乗っ取られた版は、多くが数日で取り下げられる。開発用の依存を急いで上げる理由はない
  - tarball を作り直すと、確かめたものと公開するものが別になる
- 影響:
  - 依存を上げるときは、公開から 7 日待つ。急ぐ修正があるときだけ、理由を書いて `minimumReleaseAgeExclude` に足す
  - 2026-12-08 の時点で、ロックファイルにある `vite`・`playwright`・`playwright-core`・`flatted` の版は、公開から 7 日たっていない（`vite` と `playwright` は 6 日）。ロックファイルどおりの install は通る。解決し直すと、これらの版で止まるか、古い版に下がる。ほかの依存は、3 つの設定をすべて満たす
  - リポジトリを公開して CI から出すようにするときは、trusted publishing（OIDC）に切り替え、来歴の証明（provenance）を付ける。そのときにこの節を直す

## PLT-6 パッケージの名前をスコープなしの `intay` にする

- 状態: 採用（2026-12-09）。PLT-4 のパッケージの名前を覆す
- 決定:
  - パッケージの名前は `intay`。0.3.0 から、この名前で出す
  - `@piayo/intay`（0.0.0-stage・0.1.0・0.1.1・0.2.0）は npm から取り下げる（unpublish）。deprecate にとどめない
  - `publishConfig` の `access: "public"` は残す。スコープなしの名前では要らないが、出す先を公開のレジストリに限る PLT-5 の決まりと `pnpm check:pack` の確かめを変えずに済む
- 理由:
  - 入れるときも import するときも短く書ける。ライブラリの名前とパッケージの名前が一致する
  - 2026-12-09 の時点で `intay` は空いていた
  - `@piayo/intay` は公開して 1 日で、使っている所はほぼないと見た。名前を 2 つ残して利用者を迷わせるより、取り下げて 1 つにする
- 影響:
  - PLT-4 で挙げた「名前を他人に取られない」「似た名前と取り違えさせる手口に強い」という利点はなくなる。`intay` を先に取ることで、前者は済む
  - `@piayo/intay` を入れていた環境は、ロックファイルから入れ直すと失敗する。`intay` に入れ替える必要がある
  - 一度使った名前と版の組は、npm では二度と使えない。`@piayo/intay@0.2.0` を取り下げても、`intay` には関係しない
