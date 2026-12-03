# Intay — プロジェクト全体計画・開発指示書

> 受領: 2026-12-03。§11・§12 の見出しから作業者名を外した以外は原文のまま。

## 1. プロジェクト概要

### プロジェクト名

**Intay**

### コンセプト

A Day.js-compatible date library powered by modern JavaScript APIs.

Intay は、Day.js に近い使いやすい API を提供しながら、内部実装に Temporal API や Intl API などのモダンな JavaScript 標準 API を活用する日時ライブラリである。

Day.js のソースコードや内部実装をコピーするのではなく、公開 API と利用体験を参考にした独自実装とする。

### 開発目的

- Day.js への依存をなくす。
- Day.js に近い API を維持し、移行コストを抑える。
- Temporal を活用した正確で一貫性のある日時処理を実現する。
- Intl API によるロケール対応を活用する。
- ランタイム依存をゼロにする。
- 小さく、保守しやすいライブラリを目指す。
- TypeScript で安全に利用できる API を提供する。

### 基本的な利用イメージ

```ts
import dayjs from 'intay'

const date = dayjs()

date
  .add(1, 'month')
  .startOf('month')
  .format('YYYY-MM-DD')
```

既存の Day.js 利用コードをできるだけ少ない変更で移行できることを目指す。

---

## 2. 最重要の設計方針

### 2.1 Day.js 互換 API

Day.js の API デザインを参考にする。

ただし、全機能の完全互換性を無条件に目指す必要はない。

以下を明確に分ける。

- Day.js と互換性を持たせる API
- Intay 独自の API
- 将来対応する API
- 対応しない API

既存プロジェクトで使用されている機能を最優先する。

### 2.2 Temporal を内部エンジンにする

日時の内部処理には原則として Temporal API を使用する。

主な対象：

- Temporal.Instant
- Temporal.PlainDate
- Temporal.PlainDateTime
- Temporal.ZonedDateTime
- Temporal.Duration

Date を中心に実装するのではなく、Temporal の日時モデルを基礎に設計する。

ただし、Day.js 互換 API と Temporal の概念は完全には一致しないため、適切な変換・抽象化レイヤーを設ける。

### 2.3 Intl API を活用する

以下の標準 API を積極的に活用する。

- Intl.DateTimeFormat
- Intl.RelativeTimeFormat
- Intl.DurationFormat
- Intl.Locale

用途：

| API | 用途 |
|---|---|
| Temporal | 日時・期間の保持、計算、比較 |
| Intl.DateTimeFormat | ロケール対応の日時表示 |
| Intl.RelativeTimeFormat | 相対時間表示 |
| Intl.DurationFormat | ロケール対応の期間表示 |
| Intl.Locale | ロケール情報の処理 |

Day.js 互換のフォーマットトークンは独自に解析する。

Intl API に Day.js のフォーマット文字列を直接渡せるとは考えないこと。

### 2.4 外部依存ゼロ

Intay 本体のランタイム依存はゼロを目指す。

開発・テスト用の依存は必要に応じて導入してよい。

Day.js は互換性テスト用にのみ利用可能とし、Intay のランタイム依存には含めない。

### 2.5 ブラウザ対応方針

Safari を含む主要ブラウザで、採用する標準 API が安定版として利用可能になった環境を正式なサポート対象とする。

現在の Baseline 状況だけを理由に Temporal などの採用を見送らない。

- Temporal を採用する。
- Intl.DurationFormat を採用する。
- ポリフィルを導入しない。
- 未対応ブラウザ向けのフォールバックを持たない。
- 複数エンジンの切り替えを基本設計に含めない。

開発開始時・リリース前に、Safari を含む各ブラウザの安定版で対応状況を確認する。

未対応環境が残る場合は、正式リリースの判断材料として報告する。

---

## 3. 開発開始時の調査

いきなり実装を始めないこと。

最初に既存プロジェクトと Day.js の利用状況を調査する。

### 3.1 既存プロジェクトの調査

対象：

- package.json
- tsconfig.json
- ビルド設定
- ESLint / Biome 設定
- テスト設定
- Day.js のインポート箇所
- Day.js のプラグイン設定
- フォーマット文字列
- ロケール設定
- UTC / timezone の利用状況

以下を調べる。

1. Day.js の利用箇所をすべて抽出する。
2. 使用している API を分類する。
3. 使用しているフォーマットトークンを一覧化する。
4. プラグインの利用状況を確認する。
5. 既存のテストで期待されている日時の挙動を確認する。

### 3.2 互換性一覧を作る

以下のような一覧を作成する。

| API | 使用箇所 | Intay 対応 | 優先度 |
|---|---:|---|---|
| dayjs() | 調査 | 対応 | 高 |
| format() | 調査 | 対応 | 高 |
| add() | 調査 | 対応 | 高 |
| subtract() | 調査 | 対応 | 高 |
| startOf() | 調査 | 対応 | 高 |
| endOf() | 調査 | 対応 | 高 |
| isBefore() | 調査 | 対応 | 高 |
| isAfter() | 調査 | 対応 | 高 |
| isSame() | 調査 | 対応 | 高 |
| isBetween() | 調査 | 検討 | 中 |
| relativeTime | 調査 | 検討 | 中 |
| duration | 調査 | 検討 | 中 |
| timezone | 調査 | 検討 | 中 |
| customParseFormat | 調査 | 検討 | 中 |

実際の調査結果で更新する。

### 3.3 調査結果の報告

以下をまとめてから実装に進む。

- 既存利用状況
- 必要な API
- 必要なフォーマットトークン
- Day.js との互換性上の注意点
- Temporal で実現する方法
- Intl API の利用方法
- ブラウザ対応状況
- 推奨アーキテクチャ
- 想定される課題

不明点や重要な設計判断がある場合は、実装前に質問すること。

---

## 4. アーキテクチャ設計

以下は初期案であり、調査後に最適化する。

```text
src/
├── index.ts
├── core/
│   ├── create.ts
│   ├── instance.ts
│   ├── temporal.ts
│   ├── arithmetic.ts
│   ├── comparison.ts
│   ├── validation.ts
│   └── conversion.ts
├── format/
│   ├── format.ts
│   ├── parser.ts
│   ├── tokens.ts
│   └── locale.ts
├── locale/
│   ├── locale.ts
│   ├── relative.ts
│   └── duration.ts
├── plugins/
│   ├── index.ts
│   ├── relativeTime.ts
│   └── duration.ts
├── types/
│   └── index.ts
└── utils/
    └── ...
```

責務を分離し、循環依存を避ける。

### Core

日時インスタンスの生成・保持・算術演算・比較を担当する。

内部の日時表現には Temporal を使用する。

### Format

Day.js 互換フォーマットトークンを解析する。

`Intl.DateTimeFormat` と `formatToParts()` を必要に応じて利用する。

フォーマットトークンの解析と値の取得を分離する。

### Locale

ロケール情報と相対時間・期間のローカライズを担当する。

### Plugins

必要に応じて機能を追加できる仕組みを設ける。

Day.js の `extend()` を参考にするが、互換性のためだけに複雑な仕組みを導入しない。

---

## 5. API 設計

### 5.1 インスタンス生成

```ts
dayjs()
dayjs('2026-12-03')
dayjs(new Date())
dayjs(1796290000000)
```

Temporal オブジェクトからの生成も検討する。

```ts
dayjs(Temporal.Now.instant())
dayjs(Temporal.PlainDate.from('2026-12-03'))
```

入力形式ごとの意味とタイムゾーンの扱いを明確にする。

特に PlainDate を Instant に変換する際は、どのタイムゾーンを使用するかを定義する。

### 5.2 Getter / Setter

```ts
date.year()
date.month()
date.date()
date.day()
date.hour()
date.minute()
date.second()
date.millisecond()
```

Day.js と同じ単位・戻り値を基本とする。

Setter も必要性に応じて実装する。

### 5.3 算術演算

```ts
date.add(1, 'day')
date.subtract(1, 'month')
```

対応単位：

- year
- quarter
- month
- week
- day
- hour
- minute
- second
- millisecond

Temporal の演算を活用し、月末日や DST の挙動を明確にする。

### 5.4 開始・終了

```ts
date.startOf('month')
date.endOf('month')
date.startOf('day')
date.endOf('day')
```

Day.js 互換の境界値をテストで定義する。

### 5.5 比較

```ts
date.isBefore(other)
date.isAfter(other)
date.isSame(other)
date.isBetween(start, end)
date.isSameOrAfter(other)
date.isSameOrBefore(other)
```

単位指定と境界条件を考慮する。

### 5.6 Format

```ts
date.format('YYYY-MM-DD')
date.format('YYYY年M月D日')
date.format('dddd, MMMM D')
```

初期対応トークン：

```text
YYYY
YY
MMMM
MMM
MM
M
DD
D
dddd
ddd
dd
d
HH
H
hh
h
mm
m
ss
s
SSS
A
a
Z
ZZ
```

必要なトークンは既存プロジェクトの調査結果を優先して追加する。

リテラル文字列の処理も実装する。

Day.js のフォーマット仕様と異なる部分はドキュメントに明記する。

### 5.7 Relative Time

```ts
date.fromNow()
date.toNow()
date.from(other)
date.to(other)
```

`Intl.RelativeTimeFormat` を利用する。

Day.js の閾値や表現との互換性を確認し、必要なら独自の閾値設定を行う。

### 5.8 Duration

```ts
dayjs.duration(1000)
dayjs.duration({ hours: 2, minutes: 30 })
```

想定 API：

```ts
duration.asMilliseconds()
duration.asSeconds()
duration.asMinutes()
duration.asHours()
duration.asDays()
duration.asWeeks()
duration.asMonths()
duration.asYears()
duration.humanize()
```

`Temporal.Duration` を内部処理に利用する。

`Intl.DurationFormat` はローカライズされた期間表示に利用する。

ただし、Day.js Duration の算術・フォーマット API と Intl.DurationFormat は役割が異なるため、必要な互換 API は独自に提供する。

---

## 6. Temporal を利用する際の重要事項

Temporal の各型の役割を理解して実装する。

| 型 | 用途 |
|---|---|
| Instant | 絶対的な時点 |
| PlainDate | タイムゾーンを持たない日付 |
| PlainDateTime | タイムゾーンを持たない日時 |
| ZonedDateTime | タイムゾーンを持つ日時 |
| Duration | 期間・日時差 |

特に以下を慎重に設計する。

### タイムゾーン

- ローカルタイムの定義
- UTC
- IANA タイムゾーン
- ZonedDateTime への変換
- DST による存在しない時刻・重複する時刻

### 月末日

1月31日に1か月を加算した場合など、Temporal の演算オプションと Day.js の挙動を比較する。

### 日時と期間の違い

1日と24時間は常に同じではない。

DST のある環境では日付単位の加算と時間単位の加算を区別する。

### 不正な日時

Invalid Date 相当の挙動をどのように表現するか決める。

Temporal は不正な値に対して例外を投げる場合があるため、Day.js 互換の `isValid()` をどのように提供するか検討する。

---

## 7. 実装フェーズ

### Phase 0：調査・要件定義

- 既存 Day.js 利用状況の調査
- API 一覧作成
- フォーマットトークン一覧作成
- ブラウザ対応状況調査
- Temporal の仕様確認
- アーキテクチャ設計

成果物：

- `docs/requirements.md`
- `docs/compatibility.md`
- `docs/architecture.md`

このフェーズの結果を報告し、合意を得てから実装する。

### Phase 1：プロジェクト基盤

- package.json
- TypeScript 設定
- ESM 設定
- ビルド環境
- テスト環境
- Lint / Format
- 型定義
- エクスポート設計

成果物：

- 最小限のビルド可能なライブラリ
- テスト実行環境

### Phase 2：Core

- インスタンス生成
- Temporal 変換
- Getter
- Setter
- add / subtract
- startOf / endOf
- isValid
- toDate / toISOString / valueOf

### Phase 3：Format

- トークンパーサー
- Intl.DateTimeFormat 連携
- ロケール対応
- リテラル処理
- Day.js 互換テスト

### Phase 4：Comparison

- isBefore
- isAfter
- isSame
- isBetween
- isSameOrAfter
- isSameOrBefore

### Phase 5：Locale / Relative Time

- ロケール設定
- Intl.RelativeTimeFormat
- from / to
- fromNow / toNow

### Phase 6：Duration

- Temporal.Duration 連携
- 期間の生成
- 単位変換
- Intl.DurationFormat 連携
- Day.js 互換 API

### Phase 7：追加機能

既存利用状況と必要性に基づき、以下を検討する。

- UTC
- Timezone
- Custom Parse Format
- Week of Year
- Quarter
- LocaleData
- Temporal 型との相互変換

不要な機能を増やさない。

### Phase 8：既存プロジェクトへの移行

- Day.js のインポート置換
- プラグイン置換
- フォーマット文字列確認
- 既存テスト実行
- UI 表示確認
- Safari を含むブラウザ検証
- バンドルサイズ比較

移行時に互換性がない箇所は一覧化し、個別に対応する。

### Phase 9：リリース準備

- README
- API ドキュメント
- 互換性ドキュメント
- ブラウザ対応表
- CHANGELOG
- npm 公開設定
- ライセンス確認
- バンドルサイズ確認
- リリーステスト

---

## 8. テスト方針

テストを開発の中心に置く。

### Day.js との比較テスト

同じ入力を Day.js と Intay に渡して結果を比較する。

ただし、差異がある場合は無条件に Day.js に合わせない。

差異の理由を確認し、採用する仕様を決定する。

### 必須テストケース

- 月末日
- うるう年
- 年末年始
- 0時付近
- DST
- UTC
- 異なるタイムゾーン
- Invalid Date
- フォーマットトークン
- ロケール
- 比較単位
- Duration
- Temporal 型との変換

### テスト環境

可能な限り実際のブラウザでテストする。

特に Safari の検証を重視する。

タイムゾーンに依存するテストは、環境を固定して再現性を確保する。

---

## 9. パフォーマンス・品質

以下を重視する。

- ランタイム依存ゼロ
- 小さいバンドルサイズ
- Tree Shaking
- ESM
- TypeScript 型定義
- 不変性
- 明確なエラーハンドリング
- 保守性
- テストカバレッジ

Intl formatter のインスタンス生成コストを考慮し、必要に応じてキャッシュする。

キャッシュには上限を設け、無制限に増えないようにする。

パフォーマンス改善は計測結果に基づいて行う。

---

## 10. ドキュメント

以下を整備する。

```text
README.md
CHANGELOG.md
CONTRIBUTING.md
docs/
├── requirements.md
├── architecture.md
├── compatibility.md
├── browser-support.md
└── api.md
```

README には以下を記載する。

- Intay のコンセプト
- Day.js との関係
- Temporal / Intl の活用
- インストール方法
- 基本的な使い方
- API 一覧
- Day.js との互換性
- ブラウザ対応状況
- 非対応機能

---

## 11. 作業ルール

### 基本ルール

- 既存コードを最初に調査する。
- 既存の設計・規約を尊重する。
- 大規模な変更を一度に行わない。
- 不明な仕様を推測して実装しない。
- 実装前に設計を提示する。
- 重要な設計判断は ADR として記録する。
- 実装後は必ずテストを実行する。
- テストが失敗した場合は原因を調査する。
- 不要な抽象化を作らない。
- 過剰なプラグイン化をしない。
- 外部依存を追加する場合は事前に理由を説明する。
- 公開 API の変更は特に慎重に扱う。

### 作業の進め方

各 Phase で以下の順番を守る。

1. 対象範囲の調査
2. 現状と課題の整理
3. 実装方針の提案
4. 必要な設計判断の確認
5. 実装
6. テスト
7. ドキュメント更新
8. 完了報告

一度に複数の Phase を進めず、各 Phase の完了条件を満たしてから次に進む。

### 完了報告

各 Phase の終了時には以下を報告する。

- 実施内容
- 変更ファイル
- 実装した API
- テスト結果
- 未対応事項
- 既知の制約
- 次の Phase の計画

---

## 12. 最初に実施すること

この指示書を受け取ったら、すぐに実装を始めないでください。

まず Phase 0 の調査を実施してください。

1. 現在のワークスペース構成を確認する。
2. Day.js の依存と利用箇所を調査する。
3. 使用 API とフォーマットトークンを抽出する。
4. 既存の開発・テスト環境を調査する。
5. Temporal / Intl の設計上の注意点を整理する。
6. Intay の推奨アーキテクチャを提案する。
7. Phase 0 の成果物を作成する。

調査結果を提示し、設計上の確認事項があれば質問してください。

**ユーザーの確認を得るまでは、本格的な実装に進まないでください。**
