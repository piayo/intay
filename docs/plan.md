# 計画

目的・原則・フェーズ・作業ルールを定める。

- 仕様: [api.md](api.md)（全 API）、[compatibility.md](compatibility.md)（Day.js との違い・未決・範囲の外）
- 設計: [architecture.md](architecture.md)
- 性能とサイズの記録、改善の調査: [performance.md](performance.md)
- 決定: [decisions/](decisions/)

## 1. 目的

- Day.js と同じ I/F を持ち、互換の範囲では同じ結果を返す日時ライブラリを作る
- 日時の保持・計算・比較は Temporal に、表示は Intl に任せ、正確で一貫した挙動にする
- ランタイム依存ゼロで、小さく保守しやすく、TypeScript で安全に使えるものにする

## 2. 原則

1. **範囲を明示する**
   - 作る API は [api.md](api.md) に書く。I/F の違いと「将来」「対象外」は [compatibility.md](compatibility.md) に書く
   - 全機能の完全な互換は目指さない。実際に必要な API を優先する
2. **写さない**: Day.js のソースは写さない。参考にするのは公開 I/F と挙動だけ
3. **内部は Temporal**
   - `Date` を中心にしない
   - I/F と Temporal の概念のずれは、生成と変換の層で吸収する
   - タイムゾーンの規則と、正しさの基準は Temporal。速くするための近道は、Temporal と同じ結果になると言えるときだけ通す（[BHV-12](decisions/behavior.md#bhv-12-temporal-のオブジェクトは要るときに作り作ったものは控える)・[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）
4. **書式は自前で解析する**
   - Intl に書式文字列を渡さない
   - Intl は、月名・曜日などの名前と期間の表示に使う
5. **代替経路を持たない**: ポリフィル・フォールバック・エンジンの切り替えは持たない（[PLT-1](decisions/platform.md#plt-1-temporal-は対象環境すべてで使える前提にする)）
6. **差は決めて書く**
   - Day.js と結果が違っても、無条件に合わせない
   - 理由を確かめて採る仕様を決め、記録する
7. **品質**
   - 不変であること
   - ESM で tree shaking が効くこと
   - 型定義を同梱すること
   - エラーがはっきりしていること
   - Intl の formatter はキャッシュする。キャッシュには上限を付ける
   - 性能の改善は、計測してから行う。基準と、試した案は [performance.md](performance.md)

## 3. フェーズ

| # | 名前 | 範囲 | 状態 |
|---|---|---|---|
| 0 | 調査・要件 | 対応範囲、互換の注意点、設計方針 | 完了 |
| 1 | 基盤 | package・TypeScript・ビルド・テスト（Node.js とブラウザ）・lint・整形・エクスポート・確認ページ | 完了 |
| 2 | Core | 全入力の生成、取得・設定、`add`・`subtract`、`startOf`・`endOf`、変換（`toDate` `toISOString` `unix` `clone` など）、数字と記号だけの書式トークン | 完了 |
| 3 | 書式 | 名前を出す書式トークン（月名・曜日・午前午後）、ロケール表、書式を指定した解析 | 完了 |
| 4 | 比較・差分 | `isBefore` などの比較、`isBetween`、`diff` | 完了 |
| 5 | 相対時間 | `from`・`to`・`fromNow`・`toNow` | 完了 |
| 6 | 期間 | `duration`、`as*`、`humanize`、`format`・`add` などの期間の API、インスタンスへの期間の加算、`Intl.DurationFormat` との連携 | 完了 |
| 7 | 追加機能 | 必要と分かったものだけ。足したのは、Proxy に包んでも使えるようにすること（[API-3](decisions/api.md#api-3-インスタンスと期間はproxy-に包んでも使える)）。週・四半期・Temporal 型との相互変換は、必要が分かっていないので足していない。UTC・タイムゾーンは Phase 10 で足した | 完了 |
| 8 | 置き換えの検証 | Day.js を使う実際のコードを Intay に置き換えて動かす。差の一覧、ブラウザでの確認、バンドルサイズの比較。置き換えは作業用のコピーで、移行の skill の手順どおりに行った。このリポジトリに足したのは、バンドルサイズと性能の比較（`pnpm size`・`pnpm bench`、[compatibility.md §4・§5](compatibility.md#4-バンドルサイズ)、全件の記録と改善の調査は [performance.md](performance.md)）と、skill の補足（公開している I/F の棚卸し、型の対応表など）。置き換えた先の差の一覧は、このリポジトリには書かない | 完了 |
| 9 | リリース準備 | README・API 文書・ブラウザ対応表・CHANGELOG・CONTRIBUTING・npm 公開の設定・ライセンス（[PLT-4](decisions/platform.md#plt-4-ライセンスと版)）・サプライチェーンへの備え（[PLT-5](decisions/platform.md#plt-5-サプライチェーンへの備え)）。npm への公開そのものは、この Phase に含めない。手順は `CONTRIBUTING.md` | 完了 |
| 10 | UTC・タイムゾーン | `utc`・`timezone` と同じ I/F（[API-8](decisions/api.md#api-8-utc-とタイムゾーンを本体に入れる)・[BHV-15](decisions/behavior.md#bhv-15-指定したタイムゾーンでの計算)）。利用側の評価（2026-12-29）を受けて足した | 完了（2026-12-29。0.5.0 で公開） |

完了条件:

- Phase 1: ビルドと全テストが通る
- Phase 2〜6:
  - 確認ページの該当する分類に、「不一致」と「未実装」が残っていない。違う結果にすると決めた事例は「決めた違い」にして、理由を [compatibility.md](compatibility.md) に書く
  - [api.md](api.md) の該当する「未実装」の印を外し、例の出力を確かめてある（`pnpm check:examples`）
- Phase 7〜8: Phase を始めるときに決める
- Phase 10: Phase 2〜6 と同じ。加えて、指定したタイムゾーンでの結果が、そのタイムゾーンで動かしたローカルの結果と同じこと
- Phase 9:
  - 全チェックと `pnpm check:pack` が通る
  - 確かめた tarball を空のプロジェクトに入れて、動作・型・同梱の文書のリンクを確かめてある
  - 利用者向けの文書に、「開発中」「未公開」の記述が残っていない

## 4. 作業ルール

- **進め方**
  - Phase ごとに、調査 → 整理 → 方針の提案 → 確認 → 実装 → テスト → 文書の更新 → 完了報告、の順で進める
  - 複数の Phase を同時に進めない
- **合意してから実装する**
  - 方針は提案し、合意を得てから実装する
  - 分からない仕様は推測で実装せず、確かめる
- **記録する**
  - 重要な判断は [decisions/](decisions/) に記録する
  - 公開 API の変更は、特に慎重に扱う
- **テストする**
  - 実装したら必ずテストを回す
  - 失敗したら原因を調べる
- **小さく保つ**
  - 大きな変更を 1 度にしない
  - 要らない抽象化やプラグインの仕組みを作らない
- **依存**
  - ランタイム依存は足さない
  - 開発用の依存は、先に理由を説明する
- **完了報告**には次を書く
  - 実施した内容
  - 変更したファイル
  - 実装した API
  - テストの結果
  - 未対応の事項
  - 既知の制約
  - 次の Phase の計画
