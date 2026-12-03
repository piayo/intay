# CLAUDE.md（Intay）

Day.js 互換の日時ライブラリ。内部は Temporal と Intl。計画の全文は [docs/plan.md](docs/plan.md)。

## 現在の状態（2026-12-03）

- **Phase 0（調査・要件定義）: Q1〜Q6 回答済み。利用側アプリのリポジトリ待ち**
  - [docs/requirements.md](docs/requirements.md) — 利用状況・必須 API・実行環境
  - [docs/compatibility.md](docs/compatibility.md) — API / トークン互換表、Intl との差
  - [docs/architecture.md](docs/architecture.md) — 内部表現・構成案・回答の一覧・**残っている確認事項**
  - [docs/decisions/](docs/decisions/) — ADR 0001〜0003（Temporal 前提・ロケールはインスタンス単位・相対時間は文字列表）
- 残り: 利用側アプリのリポジトリの場所を教えてもらい、使われている書式とメソッドを compatibility.md に反映する
- 合意後に Phase 1（プロジェクト基盤）へ
- **合意を得るまで実装を始めない**（計画書 §12）

## 作業ルール

- 計画書 §11 の順番（調査 → 整理 → 提案 → 確認 → 実装 → テスト → 文書 → 報告）を守る。Phase を同時に進めない
- 重要な設計判断は `docs/decisions/` に ADR として残す
- **移行対象プロジェクトや利用側アプリの実名・パスを、このリポジトリのファイル・コミット・PR に書かない。** 「移行対象プロジェクト」「利用側アプリ」と書く。実名とパスは `CLAUDE.local.md`（git 管理外）にだけ置く
- ランタイム依存は追加しない。開発用の依存も追加前に理由を説明する
- 手元の既定は Node.js 24 で Temporal がない。nvm で Node.js 26.14.0 を導入済み（`nvm use 26`）。既定（`nvm alias default`）は変えていない
