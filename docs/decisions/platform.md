# 決定: 実行環境・配布・開発ツール

決定を節ごとに置く。番号は変えない。覆すときは節を消さず、状態を「廃止（→ 新しい番号）」にする。

## PLT-1 Temporal は対象環境すべてで使える前提にする

- 状態: 採用（2026-12-03）
- 決定:
  - Temporal と `Intl.DurationFormat` がある環境だけを対象にする
  - ポリフィル・フォールバック・エンジンの切り替えを持たない
  - Temporal がなければ、日時を作るときに、必要な環境を書いたエラーを投げる。`import` と `createIntay()` では投げず、使う側が先に環境を確かめられるようにする。期間だけなら、Temporal がなくても使える（2026-12-28 追加）
- 理由:
  - 2026-12-03 時点で、Temporal は Chrome 144 以降・Firefox 139 以降・Node.js 26 で使える
  - ~~Safari の正式版は未対応だが、対応する予定がある（Technology Preview と 27.3 ベータで対応との報告）~~
  - Safari は 27.3（2026-12-14 公開）で Temporal に対応した（2026-12-16 に追記）
- 影響:
  - 対応する版は、README の「動作環境」とエラーの文（`src/create.ts`）の 2 か所にある。変えるときは両方を直す
  - WebKit もテストの対象として扱う。Playwright 1.65 の WebKit に Temporal があることを確かめた（2026-12-04）
  - Safari 正式版の対応状況は、リリース前に確かめ直さない（2026-12-07 に変更。当初は Phase 9 で確かめる予定だった）
  - macOS の Safari 27.3 の実機で、`pnpm dev` の確認ページを開いた。ロケール `ja`・`en` とも、517 事例のうち不一致 0・未実装 0（2026-12-16、タイムゾーンは `Asia/Tokyo`）。実機の Safari は、ふだんのテストの対象には入れていない

## PLT-2 配布の形

- 状態: 採用（2026-12-04）
- 決定:
  - ESM のみ。エントリは `exports["."]` と、`ja` を読み込む `exports["./locale/ja"]`（API-7。2026-12-29 追加）。`sideEffects` は、`ja` のファイルだけ
  - ランタイム依存はゼロ
  - `tsc` だけで `dist/` に JS と型定義を出す。バンドラーは使わない
  - source map と declaration map は出さない（2026-12-04）
  - `engines` は書かない（2026-12-08 に変更。それまでは `node >=26`）
  - ソースの相対 import は `.js` の拡張子で書く
  - パッケージには、`dist/` に加えて README・`docs/api.md`・`docs/compatibility.md`・`skills/` を入れる（2026-12-04 追加）。LICENSE と CHANGELOG も入れる（2026-12-08 追加）
- 理由:
  - 依存のないライブラリなので、バンドラーで得るものがない
  - 利用者と AI が、インストールした版と一致する文書と移行手順を `node_modules/@piayo/intay/` で読めるようにする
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

- 状態: 採用（2026-12-08）
- 決定:
  - パッケージの名前は `@piayo/intay`。スコープ付きにする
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

- 状態: 廃止（2026-12-09）。PLT-4 の `@piayo/intay` のままにする
- 決定（廃止）:
  - パッケージの名前を `intay` にし、`@piayo/intay` は npm から取り下げる
- 廃止した理由:
  - npm が `intay` の公開を拒否した（403。既存の `intl` と似すぎているという判定）。似た名前のなりすましを防ぐための判定で、公開してみるまで分からない
  - 拒否されたのは取り下げの前だったので、`@piayo/intay` には影響がない。0.3.0 は出していない

## PLT-7 CI

- 状態: 採用（2026-12-16）
- 決定:
  - GitHub Actions で、`main` への push とプルリクエストのときにチェックを回す（`.github/workflows/ci.yml`）
  - GitHub が用意する Ubuntu のランナーで動かす。自前のランナーは使わない
  - ジョブは 2 つ
    - `check`: `typecheck`・`lint`・`format:check`・`test`・`check:docs`・`check:examples`・`check:pack`
    - `browser`: Playwright のブラウザを入れて `test:browser`
  - Node.js の版は `.nvmrc`、pnpm の版は `package.json` の `packageManager` から読む。依存は `pnpm install --frozen-lockfile` で入れる
  - Action は、タグではなくコミットの SHA で固定する。コメントにタグを書く
  - 権限は `contents: read` だけ。シークレットは使わない。`pull_request_target` は使わない。checkout は認証情報を残さない（`persist-credentials: false`）
  - `size` と `bench` は回さない。npm への公開も CI からは行わない（PLT-5）
- 理由:
  - リポジトリは公開している。自前のランナーにすると、外部のプルリクエストのコードが手元の機械で動く
  - タグは付け替えられる。SHA で固定すれば、確かめた版から変わらない（PLT-5 と同じ考え）
  - 共有のランナーでは計測の数字がぶれる
- 影響:
  - Action を上げるときは、新しい版の SHA を調べて書き換える。開発用の依存と同じく、公開から 7 日たった版にする
  - 実機の Safari は、CI でも回していない（PLT-1）
  - `main` はリポジトリのルールセット（名前 `main`）で保護する。`check` と `browser` が通ることとプルリクエストを必須にし、強制 push と削除を禁止した。リポジトリの管理者は例外で、`main` に直接 push できる（2026-12-16）

## PLT-8 公開する型に Temporal を出さない

- 状態: 採用（2026-12-28）
- 決定:
  - 型定義（`dist/*.d.ts`）のうち、入口から読まれるものに `Temporal` の型を出さない。`Intay` のコンストラクタの引数は、公開する型では `object` にする
  - `pnpm check:pack` で、`lib` が ES2025 だけの環境でも、`skipLibCheck` なしで型検査が通ることを確かめる
- 理由:
  - `skipLibCheck` を付けていない利用側は、`lib` に `ESNext.Temporal` を足さないと型検査が失敗していた。参照していたのは、直接呼ばないコンストラクタだけだった
  - `stripInternal` でコンストラクタを消す案は採らない。型の上で、引数なしの `new Intay()` ができるように見える
- 影響:
  - `lib` が ES2024 以前の利用側は、期間の `toLocaleString()` が使う `Intl.DurationFormatOptions` のために、`ES2025.Intl` が要る。同じ型を自前で書き写すことはしない
