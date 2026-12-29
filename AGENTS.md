# AGENTS.md（Intay）

AI エージェント向けの入口。Claude Code は `CLAUDE.md` からこのファイルを読み込む。

Intay は、Day.js と同じ I/F を持つ日時ライブラリ。内部は Temporal と Intl を使う。ランタイム依存はゼロで、ESM のみ。

## 現在の状態（2026-12-29）

- Phase 0（調査・要件）から Phase 9（リリース準備）まで、すべて完了
  - Phase 9 で決めたこと: MIT・0.1.0・`engines` は書かない（PLT-2・PLT-4）、サプライチェーンへの備え（PLT-5）
  - npm に 0.1.0・0.1.1（2026-12-08）、0.2.0（2026-12-09）、0.2.1（2026-12-16）、0.3.0（2026-12-28）、0.4.0・0.5.0（2026-12-29）を公開した。タグは `v0.1.0`・`v0.1.1`・`v0.2.0`・`v0.2.1`・`v0.3.0`・`v0.4.0`・`v0.5.0`。リポジトリは公開（<https://github.com/piayo/intay>）
  - 0.1.1 と 0.1.0 の違いは、`package.json` にリポジトリの URL を足したことだけ
  - 0.5.0 で、UTC とタイムゾーン（Phase 10）、`intay.unix()`・`intay.isIntay()`・四半期の `diff()`、書式を指定した解析の `YY`・`h`・`hh`・`A`・`a` を足した。`startOf(unit, false)` は `TypeError` にした（BHV-4）
  - 0.4.0 で、`ja` を本体から分けて `import "@piayo/intay/locale/ja"` で使う形にし（API-7。I/F の変更）、ほかのロケールを足せるようにした（API-5）
  - 0.3.0 で、`toDate()` を持つオブジェクト（ほかの日時ライブラリのインスタンスなど）を入力に受けるようにした（BHV-14）
  - 0.2.1 は文書だけの版。動作環境に Safari 27.3 以降を足した（PLT-1）
  - 0.2.0 で、名前付きの export `intay` を足し（API-2）、`intay.locale("ja")` で既定のロケールを変えられるようにした（API-4）。利用者向けの文書は「import してすぐ使い、ロケールは 1 行で決める」形に直した
- Phase 10（UTC・タイムゾーン。API-8・BHV-15）を実装した（2026-12-29。0.5.0 で公開）
- 次の一手: 決まっていない。[docs/task.md](docs/task.md) に、残っているタスクはない。版を出すときの手順は [CONTRIBUTING.md](CONTRIBUTING.md)
  - パッケージの名前は `@piayo/intay`（PLT-4）。import も `"@piayo/intay"` と書く
- 性能の改善（2026-12-08）: 調査と実験のうえ、段 1〜4 を `src/` に入れた（BHV-12・BHV-13）。測った 3 つの環境で、Day.js の 3 倍を超える操作はなくなった。🟡 が 1 件残る（`Z` で終わる文字列からの生成。Node.js と Chromium で 1.4〜1.5 倍）。結果・試した案・次の候補は [docs/performance.md](docs/performance.md) にある
- 実装済みの API は、[docs/api.md](docs/api.md) で「未実装」の印が付いていないもの

## どこに何があるか

| 知りたいこと | 場所 | npm に同梱 |
|---|---|---|
| 利用者向けの概要と例 | [README.md](README.md) | する |
| 全 API（利用者向けのマニュアル） | [docs/api.md](docs/api.md) | する |
| Day.js との I/F の違い・未決・範囲の外 | [docs/compatibility.md](docs/compatibility.md) | する |
| Day.js からの移行手順（AI 向けの skill） | [skills/migrate-from-dayjs/SKILL.md](skills/migrate-from-dayjs/SKILL.md) | する |
| 変更履歴 | [CHANGELOG.md](CHANGELOG.md) | する |
| 依存の扱いとリリースの手順 | [CONTRIBUTING.md](CONTRIBUTING.md) | しない |
| 利用側の要望から起こしたタスクと、その状態 | [docs/task.md](docs/task.md) | しない |
| 目的・原則・フェーズ・作業ルール | [docs/plan.md](docs/plan.md) | しない |
| 内部設計・モジュール構成・テスト構成 | [docs/architecture.md](docs/architecture.md) | しない |
| 性能とサイズの記録（Day.js との比較の全件）・改善の調査 | [docs/performance.md](docs/performance.md) | しない |
| 決定と理由 | [docs/decisions/](docs/decisions/) の `platform.md`（PLT-n）・`api.md`（API-n）・`behavior.md`（BHV-n） | しない |
| 実装の状況（Day.js との突き合わせ） | `pnpm dev` で開くページ。事例は [example/cases.ts](example/cases.ts) | しない |

## コマンド

Node.js 26 で実行する（`nvm use`）。`main` への push とプルリクエストでは、GitHub Actions が `size`・`bench` を除くチェックを回す（[PLT-7](docs/decisions/platform.md#plt-7-ci)）。

```sh
pnpm install --frozen-lockfile   # 依存は、ロックファイルどおりに入れる（PLT-5）
pnpm test           # Node.js（Asia/Tokyo・America/New_York・America/Santiago）
pnpm test:browser   # Chromium / Firefox / WebKit（初回は pnpm exec playwright install chromium firefox webkit）
pnpm typecheck && pnpm lint && pnpm format:check
pnpm check:docs     # 文書のリンク・アンカー・同梱の範囲を確かめる
pnpm check:examples # 文書に載せた例の出力を確かめる（ビルドも行う）
pnpm check:pack     # npm に出す tarball を作って、中身を確かめる（ビルドも行う）
pnpm size           # バンドルサイズを測り、Day.js と比べる（ビルドも行う）
pnpm bench          # 性能を測り、Day.js と比べる（ビルドも行う）。ブラウザでも測るときは pnpm bench node chromium firefox
pnpm build          # dist/
pnpm dev            # 確認ページ（example/）
```

## ルール

- **進め方**
  - [docs/plan.md §4](docs/plan.md#4-作業ルール) に従う
  - 合意を得るまで、次の Phase の実装を始めない
- **他のプロジェクトに触れない**
  - 他のプロジェクトの名前・経緯・調査結果を、このリポジトリのファイル・コミット・PR に書かない
- **Day.js への言及は最小限にする**
  - 書くのは「Day.js と同じ I/F」「Day.js と互換」まで
  - `src/` には `dayjs` という語を書かない
  - 例外: 違いを説明する `docs/compatibility.md`、移行の skill、比べる相手として Day.js を使う `example/`・テスト・計測のスクリプト（`scripts/` の `size.mjs`・`bench.mjs`・`bench-cases.mjs`・`bundle.mjs`）
- **文書**
  - 利用者向け（README・`docs/api.md`・`docs/compatibility.md`・skill）は日本語。開発用の文書も日本語
  - 簡潔に書く。事実は 1 か所にだけ書き、ほかからはリンクする
  - 状態（済・未実装・提案など）と日付をはっきり書く
  - **実装を変えたら、同じ変更で文書も直す**。API を実装したら、`docs/api.md` の「未実装」の印を外す
  - **同梱する文書から、同梱しないファイルへリンクしない**。`pnpm check:docs` が確かめる
  - 例の出力を書くときは、Day.js で実測して確かめる。実装が済んだ API の例は、`pnpm check:examples` が確かめる
  - Day.js と違う結果にすると決めたら、`docs/compatibility.md` に書き、`example/cases.ts` に `differs` の事例を足す
- **決定の記録**
  - [docs/decisions/](docs/decisions/) の、該当するカテゴリのファイルに節を足す。カテゴリのファイルは増やさない
  - 番号は変えない。覆すときは節を消さず、状態を「廃止（→ 新しい番号）」にする
  - コードからは番号（例: `API-1`）で参照する
- **依存**
  - ランタイム依存は足さない
  - 開発用の依存は、足す前に理由を説明して合意を得る
  - 依存を入れる・上げるときの設定（`pnpm-workspace.yaml`）は緩めない。利用者に渡すものに、インストール時のスクリプト・外部の import を足さない（[PLT-5](docs/decisions/platform.md#plt-5-サプライチェーンへの備え)）
  - `npm publish` は、ユーザーが行う。AI は行わない
