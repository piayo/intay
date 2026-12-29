# 設計

内部の作りと開発環境を定める。決定の理由は [decisions/](decisions/) に置き、ここには結論だけを書く。

## 1. 内部表現

- インスタンスは、ローカルか、指定したタイムゾーン（[BHV-15](decisions/behavior.md#bhv-15-指定したタイムゾーンでの計算)）の `Temporal.ZonedDateTime` 1 つと、ロケールを表す。不正な日時は `null`（[BHV-2](decisions/behavior.md#bhv-2-日時はローカルのタイムゾーンの-zoneddatetime-で持つ)）
- 実際に必ず持つのは、エポックミリ秒とロケールだけ。Temporal のオブジェクトは、要るときに作って控える（[BHV-12](decisions/behavior.md#bhv-12-temporal-のオブジェクトは要るときに作り作ったものは控える)）
  - `ZonedDateTime`: 初めて要るときに作る。エポックミリ秒だけで決まる操作では、作らない
  - `PlainDateTime`: 欄を初めて読むときに、`ZonedDateTime` から作る。整数で計算できないときの欄は、ここから読む
  - 整数で計算した時計の日時: 欄を初めて読むときに、エポックミリ秒から計算して控える。Temporal のオブジェクトは作らない（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）
  - 日付の整数（年・月・日を 1 つに詰めたもの）: 日・月・年を単位にした比較で、初めて使うときに作る
  - タイムゾーンの名前: インスタンスごとに 1 つに決めて持つ。上の控えは、どれもこのタイムゾーンで作る。文字列からの生成では生成のときに、数値・`Date`・今の日時からの生成では初めて要るときに決まる。インスタンスから作るインスタンスは、決まっていれば引き継ぐ
- 状態は、通常のプロパティに数値と文字列で持つ（インスタンスは `$ms`・`$L`、期間は `$ms`・`$d`・`$L`）。`ZonedDateTime` は、その控えとして private なフィールドに持つ。Proxy に包まれたものや写しには控えがないので、`$ms` から作り直す（[API-3](decisions/api.md#api-3-インスタンスと期間はproxy-に包んでも使える)）
- クラスに private なメソッドは置かない。`this` を受け取るモジュール内の関数にする（Proxy 越しに呼べるようにするため）
- 精度はミリ秒。生成のときにミリ秒より下を切り捨てる
- 期間は、全体の長さ（ミリ秒）と部分を数値で持つ。`Temporal.Duration` は包まない（[BHV-10](decisions/behavior.md#bhv-10-期間の持ち方)）

### 入力ごとの解釈

| 入力 | 解釈 |
|---|---|
| なし / `undefined` | `Date.now()` をエポックミリ秒として持つ |
| `null` / 解析できない値 | 不正 |
| `Date` / 数値 | エポックミリ秒として持つ。数値の小数は切り捨てる。表せない値は不正 |
| オフセット付きの文字列 | その時点のエポックミリ秒として持つ。よくある形（`…:ss` か `…:ss.SSS` に、`Z` か `±HH:mm`）は整数の計算で読み（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）、ほかは `Instant` として読む |
| オフセットなしの文字列 | 欄から、整数の計算でエポックミリ秒にする（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）。できないときは、欄から `PlainDateTime` を作り、ローカルの `ZonedDateTime` にする。範囲外の値があるときは、1 月 1 日 0 時の `PlainDateTime` に各欄を足す（[BHV-3](decisions/behavior.md#bhv-3-文字列は決まった形だけを読む)） |
| インスタンス | 同じ日時とロケールとタイムゾーン |
| `toDate()` を持つオブジェクト | 返された `Date` と同じ（[BHV-14](decisions/behavior.md#bhv-14-todate-を持つオブジェクトを入力に受ける)） |
| 文字列と書式 | 書式に従って欄を読み、ない欄を今日の日付から補ってから、オフセットなしの文字列と同じ手順で時点にする（[BHV-6](decisions/behavior.md#bhv-6-書式を指定した解析の規則)） |

Temporal は、範囲外の値と読めない文字列で `RangeError` を投げる。これを捕まえて不正な日時にする。`TypeError` は捕まえない。

## 2. モジュール構成

```text
src/
├── index.ts       # 公開する名前と default export（済）
├── create.ts      # createIntay()（済）
├── input.ts       # 入力 → エポックミリ秒か、ZonedDateTime | null（済）
├── instance.ts    # Intay クラス: 取得・設定・算術・境界・比較・diff・変換（済）
├── types.ts       # 公開する型（済）
├── units.ts       # 単位名の正規化（済）
├── format.ts      # 書式テンプレートの出力（済）
├── civil.ts       # 暦の計算を整数で行う近道: オフセットが変わらない区間の控えと、その中の計算（済）
├── zone.ts        # 指定したタイムゾーンの名前とオフセットを確かめる。英語の名前（済）
├── parse.ts       # 書式を指定した解析（済）
├── relative.ts    # 相対時間の言い表し: 差を数える関数を受け取り、文字列にする（済）
├── duration.ts    # 期間: 生成・as*・部分・humanize・format・toLocaleString・add など（済）
└── locale/        # ロケール表: 名前は Intl から作る。相対時間の文字列表は自前で持つ（済）
    ├── index.ts   # 名前の表を作って持つ。ロケール名と、足すロケールの規則を確かめる
    ├── ja.ts      # 読み込むと ja を使えるようにする入口（@piayo/intay/locale/ja）。ja だけの規則と、相対時間の文字列表
    └── en.ts      # en だけの規則と、相対時間の文字列表
```

- 依存の向き: `index → create → (instance, parse) → duration → (input, format, relative) → (civil, units, locale)`
- `locale/ja` は、`index` からは読まない。利用者が読み込むと、`locale/index` に規則を入れる（[API-7](decisions/api.md#api-7-ja-を本体から分け読み込んで使う)）
- `duration` は、日時（`instance`・`input`）に依存しない。`humanize` は `relative` に、固定の長さで数える関数を渡す
- `instance` は、期間を足すために `duration` に依存する。期間の部分は、`duration.ts` が出す関数（`addendsOf`）を通して読む。公開の API には出さない
- `duration` の `toLocaleString` は、`Intl.DurationFormat` をロケールとオプションの組ごとに持つ。上限は 50 個で、超えたら空にする（[BHV-11](decisions/behavior.md#bhv-11-期間の-tolocalestring)）
- `civil` は、ほかのモジュールに依存しない。今のタイムゾーンは読まず、呼び出し側からタイムゾーンの名前を受け取る。Temporal と同じ結果になると言えないときは `undefined` を返し、呼び出し側が Temporal の手順に回す（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）
  - 区間の控えは、タイムゾーンごとに 512 個、タイムゾーンは 8 個まで。超えたら空にする
- `input` は、よくある形の文字列を、正規表現を使わずに文字コードで読む。ほかの形は、正規表現か Temporal で読む
- `parse` は、書式を分けた結果を 100 個まで控える。超えたら空にする
- 循環を作らない

## 3. 実装方針

| 対象 | 方針 |
|---|---|
| 算術 | 日以上は、暦どおりに足す。夏時間の日も 1 日は 1 日。整数の計算で足し（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）、できないときは `ZonedDateTime.add()` で足す。時以下は経過時間で足す（エポックミリ秒に足すだけで、`ZonedDateTime` は作らない） |
| 設定 | 今の値との差を、時計の日時に足す。整数の計算で足し（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）、できないときは、`PlainDateTime` の上で差を足してから `ZonedDateTime` に戻す。同じ日の中の変更は `with()` で戻し、今のオフセットを保つ |
| 境界 | 整数の計算で求める（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）。できないときは、Temporal で求める: 日以上の `startOf` は、`PlainDate` を丸めてから `toZonedDateTime()` でその日の最初の時点にする。`endOf` は次の境界から 1 ミリ秒引く。時以下は `with()` で下の欄を 0 または最大にする |
| 比較 | 両方を `startOf(unit)` してから時点を比べるのと、同じ結果にする（[BHV-7](decisions/behavior.md#bhv-7-比較の規則)）。単位がなければ、エポックミリ秒どうしを比べる。日・月・年は、日付の整数どうしを比べる（[BHV-12](decisions/behavior.md#bhv-12-temporal-のオブジェクトは要るときに作り作ったものは控える)）。週・時・分・秒は、両方を `startOf` する。比べた結果は負・0・正の数で持ち、不正な日時は `NaN` にする。`NaN` との比較はどれも偽になるので、不正な日時の分岐が要らない |
| 差分 | 時以下はエポックミリ秒の差（`ZonedDateTime` は作らない）、日と週はそれにオフセットの差を足したものを、単位の長さで割る。月と年は、`ZonedDateTime.add()` で月を足した日時を基準にして数える（[BHV-8](decisions/behavior.md#bhv-8-差分の数え方)）。Temporal の `until()` は使わない |
| 相対時間 | `relative.ts` は日時を知らない。差を単位ごとに数える関数を `instance.ts` から受け取り、[BHV-9](decisions/behavior.md#bhv-9-相対時間の判定) の表で言い表す。`instance → relative` の向きを保つため |
| 取得 | 欄は、整数で計算した時計の日時から読む（[BHV-13](decisions/behavior.md#bhv-13-暦の計算はtemporal-と同じ結果になると言えるときだけ整数で行う)）。できないときは、控えた `PlainDateTime` から読む。`ZonedDateTime` から読むより速い |
| 書式 | テンプレートを 1 つの正規表現で置き換える。長いトークンから先に当てる。欄は、取得と同じところから読む。字句解析の結果はキャッシュしていない（遅いと計測で分かったら足す） |
| 書式を指定した解析 | 書式を、数字を読むトークンと、読み飛ばす文字数の並びにしてから、入力に左から当てる。並びは、書式ごとに控える。厳密なときは、書式の出力と入力を比べる |
| ロケール表 | 月名・曜日・午前午後を、ロケールごとに `Intl.DateTimeFormat` から 1 度だけ作る（[BHV-5](decisions/behavior.md#bhv-5-月名曜日午前午後は-intl-から作る)）。名前を出すトークンを初めて使ったときに作る。足したロケールの規則は、関数と、それで作ったインスタンス・期間が持つ（[API-5](decisions/api.md#api-5-ロケールを関数ごとに足せるようにする)） |
| 変換 | `toISOString()` は、エポックミリ秒から `Date` で作る。Temporal の `Instant` をミリ秒まで出した形と同じになる |
| 不正な日時 | Temporal の例外は生成の段階で捕まえて、`null` にする。エポックミリ秒は `NaN` にする。以降の操作は、それを伝える |

## 4. 開発環境

ツールの選択と理由は [PLT-3](decisions/platform.md#plt-3-開発ツール)。

| 場所 | 役割 |
|---|---|
| `tsconfig.json` | 型検査。`src`・`test`・`vitest.config.ts` が対象 |
| `tsconfig.build.json` | `src` から `dist/` を作る |
| `example/tsconfig.json` | 確認ページの型検査。DOM とモジュール解決 `Bundler` を足す |
| `vitest.config.ts` | テストのプロジェクト（§5） |
| `.oxfmtrc.json` | 整形の設定。Markdown を外す |
| `scripts/check-docs.mjs` | 文書のリンク・アンカー・同梱の範囲を確かめる（`pnpm check:docs`） |
| `scripts/check-examples.mjs` | README と `docs/api.md` に載せた例の出力を、ビルドした `dist/` で確かめる（`pnpm check:examples`） |
| `scripts/check-pack.mjs` | npm に出す tarball を実際に作り、`package.json`・ファイルの一覧・`dist/` の JS を確かめる（`pnpm check:pack`、[PLT-5](decisions/platform.md#plt-5-サプライチェーンへの備え)） |
| `pnpm-workspace.yaml` | 開発用の依存を入れるときの、安全側の設定（PLT-5） |
| `.github/workflows/ci.yml` | CI。push とプルリクエストのときに、`size`・`bench` を除くチェックを回す（[PLT-7](decisions/platform.md#plt-7-ci)） |
| `scripts/size.mjs` | バンドルサイズを測り、Day.js と比べる（`pnpm size`）。ビルドした `dist/` と Day.js を、入口ごとに 1 つのファイルにまとめて縮める。結果は [compatibility.md §4](compatibility.md#4-バンドルサイズ) に書く。パッケージの大きさは [performance.md §2](performance.md#2-サイズ) |
| `scripts/bench.mjs` | 性能を測り、Day.js と比べる（`pnpm bench`）。引数で実行環境を選ぶ（`node`・`chromium`・`firefox`。省くと `node`）。ブラウザは Playwright で動かす。倍率に目印（🟢⚪🟡🔴）を付けて出す。全件の結果は [performance.md §3](performance.md#3-性能) に、利用者向けの要約は [compatibility.md §5](compatibility.md#5-性能) に書く |
| `scripts/bench-cases.mjs` | 性能を比べる事例と、測り方。事例ごとに、くり返しの回数を決めてから 7 回測り、中央値を採る。ライブラリごとに別の関数を作り、交互に測る |
| `scripts/bundle.mjs` | 上の 2 つが使う。コードを Vite で 1 つのファイルにまとめる。Intay と同じ機能にした Day.js の入口も持つ |
| `AGENTS.md` / `CLAUDE.md` | AI エージェント向けの入口。`CLAUDE.md` は `AGENTS.md` を読み込むだけ |

## 5. テスト

| 種類 | 場所 | 実行 |
|---|---|---|
| 単体（Node.js） | `test/node/` | `pnpm test`。`Asia/Tokyo`・`America/New_York`・`America/Santiago` の 3 つのプロジェクトで回す。Santiago は夏時間が 0 時に切り替わる |
| ブラウザ | `test/browser/` と `test/node/` | `pnpm test:browser`。Chromium・Firefox・WebKit で回す。`timezone.test.ts` は除く |
| 型 | `test/types/` | `pnpm typecheck`。実行はしない。文書と skill に載せた型の例も、ここに同じ形で置いて検査する |
| Day.js との突き合わせ | `example/cases.ts` | `pnpm dev` で結果を並べて見る。同じ事例を `test/node/reference.test.ts` でも回す。実装が済んだ分類は全件の一致を、ほかの分類は「不一致」がないことを確かめる |

- タイムゾーンは Vitest の `env.TZ` で固定する。Temporal と Intl の両方に効くことを、`timezone.test.ts` で確かめている
- 必ず確かめるケース: 月末、うるう年、年末年始、0 時付近、夏時間、オフセットの切り替えの前後、実行中のタイムゾーンの変更、表せる範囲の端、不正な日時、各書式トークン、ロケール、比較の単位、期間、Proxy に包んだインスタンスと期間
- Day.js と結果が違うときは、無条件に合わせない。理由を確かめて仕様を決める。決まったら [api.md](api.md) に、決まるまでは [compatibility.md](compatibility.md) の「未決の挙動」に書く
