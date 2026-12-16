# 開発に参加する

## 開発

- コマンド・文書の地図・ルール: [AGENTS.md](AGENTS.md)
- 進め方: [docs/plan.md §4](docs/plan.md#4-作業ルール)
- 設計とテストの構成: [docs/architecture.md](docs/architecture.md)

## 依存を足す・上げる

理由と設定は [PLT-5](docs/decisions/platform.md#plt-5-サプライチェーンへの備え) にある。

- ランタイム依存は足さない
- 開発用の依存は、足す前に理由を説明して合意を得る。版はそのまま書く（`^` や `~` を付けない）
- 入れるときは `pnpm install --frozen-lockfile`。ロックファイルを変えるのは、依存を足す・上げるときだけ
- 公開から 7 日たっていない版は入らない。待つ
- インストール時のスクリプトを動かしたい依存が出たら、install が失敗する。そのまま許さず、要るかどうかを確かめる
- ロックファイルの差分は、足した・上げた依存のぶんだけになっているかを見る

## リリース

npm への公開は、取り消せない。順に行い、飛ばさない。

### 初回だけ

1. npm のアカウントで、2 要素認証を有効にする
2. `npm whoami` で、スコープ（`@piayo`）を持つアカウントでログインしていることを確かめる
3. 公開したあと、パッケージの設定の「Publishing access」を「Require two-factor authentication and disallow tokens」にする

トークンは作らない。作ったとしても、リポジトリ・`.npmrc`・CI に置かない。

### 毎回

1. `main` で、作業ツリーに変更がないことを確かめる（`git status`）。GitHub で、`main` の最新のコミットの CI が通っていることも確かめる（`gh run list --branch main --limit 1`）
2. `package.json` の `version` を上げ、[CHANGELOG.md](CHANGELOG.md) の節に公開日を書いて、コミットする
3. 依存をロックファイルどおりに入れ直す

   ```sh
   pnpm install --frozen-lockfile
   ```

4. 全部のチェックを通す

   ```sh
   pnpm typecheck && pnpm lint && pnpm format:check
   pnpm test && pnpm test:browser
   pnpm check:docs && pnpm check:examples
   ```

5. tarball を作って確かめ、残す。出てきた `integrity` を控える

   ```sh
   pnpm check:pack --keep
   ```

6. 公開する。作り直さず、5 の tarball をそのまま出す。先に `--dry-run` で、名前・版・ファイルの数を見る。スコープ付きの名前を誰でも入れられるようにする設定（`publishConfig.access`）は、`package.json` に書いてある

   ```sh
   npm publish ./piayo-intay-<版>.tgz --dry-run
   npm publish ./piayo-intay-<版>.tgz
   ```

   公開が 404（`E404`）で失敗したら、ログインが切れている。`--dry-run` はログインしていなくても通る。`npm whoami` で確かめ、`npm login` をやり直してから、同じ tarball を出す（0.2.0 のときに起きた。2026-12-09）

7. レジストリにあるものが、5 で確かめたものと同じことを確かめる。公開してから見えるようになるまで、数分かかることがある。0.1.0 のときは約 2 分で、その間は `npm view` が 404 を返し、npm のページには仮の版（`0.0.0-stage`）だけが出ていた（2026-12-08）

   ```sh
   npm view @piayo/intay@<版> dist.integrity
   ```

8. タグを打ち、tarball を消す

   ```sh
   git tag v<版>
   rm piayo-intay-<版>.tgz
   ```

### 問題のある版を出してしまったら

- `npm deprecate @piayo/intay@<版> "<理由>"` で知らせ、直した版を出す
- 身に覚えのない版が出ていたら、npm のパスワードと 2 要素認証を作り直し、npm のサポートに連絡する
