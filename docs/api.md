# API リファレンス

Intay の全 API。Day.js と同じ I/F で、互換の範囲では同じ入力に同じ結果を返す。Day.js との違いは [compatibility.md](compatibility.md) にまとめている。

- 例の出力は、タイムゾーン `Asia/Tokyo`、ロケール `ja` のとき
- 例は、[§2](#2-準備) の `intay.locale("ja")` を呼んだあとのもの。ロケールで変わるのは、曜日・月の名前と相対時間の言葉だけ

## 目次

1. [動作環境](#1-動作環境)
2. [準備](#2-準備)
3. [生成](#3-生成)
4. [取得・設定](#4-取得設定)
5. [算術](#5-算術)
6. [開始・終了](#6-開始終了)
7. [比較](#7-比較)
8. [差分](#8-差分)
9. [書式](#9-書式)
10. [変換](#10-変換)
11. [相対時間](#11-相対時間)
12. [期間](#12-期間)
13. [ロケール](#13-ロケール)
14. [単位](#14-単位)
15. [不正な日時](#15-不正な日時)
16. [型](#16-型)
17. [UTC とタイムゾーン](#17-utc-とタイムゾーン)

## 1. 動作環境

- `Temporal` と `Intl.DurationFormat` が必要。対応する版は [README](../README.md#動作環境)
- ポリフィルは同梱していない
- 日時は、指定しなければ、実行環境のローカルのタイムゾーンで扱う（指定のしかたは [§17](#17-utc-とタイムゾーン)）。夏時間で存在しない時刻・重複する時刻は、`Date` と同じ規則で決める
- インスタンスは不変。どの操作も新しいインスタンスを返す
- インスタンスと期間は、Proxy に包んでも使える。状態管理のライブラリやフレームワークの状態に、そのまま入れられる
  - 状態は、`$` で始まる通常のプロパティに持っている。このプロパティは公開の I/F ではない。読み書きしない

## 2. 準備

### `intay`

import して、そのまま使う。

```ts
import { intay } from "@piayo/intay";

intay("2026-12-04").format("ddd, MMM D"); // "Fri, Dec 4"
```

default export も同じ関数。`import intay from "@piayo/intay"` とも書ける。

### `intay.locale(name)`

既定のロケールは `en`。日本語にするには、アプリの最初に `@piayo/intay/locale/ja` を import して、1 度呼ぶ。詳しくは [§13](#13-ロケール)。

```ts
import { intay } from "@piayo/intay";
import "@piayo/intay/locale/ja";

intay.locale("ja");

intay("2026-12-04").format("M月D日(dd)"); // "12月4日(金)"
```

### ライブラリに組み込むとき

`Temporal` がない環境では、日時を作るとエラーになる。`import` と `createIntay()` では、エラーにならない。

- **モジュールの直下で日時を作らない。** 読み込んだだけでエラーになり、日付を使わない画面も止まる。関数の中で、使うときに作る
- 対応していない環境で日付の部品だけを止めたいときは、作る前に確かめる
- 関数は `createIntay()` で作る。アプリの `intay.locale(name)` に左右されない（[§13.1](#131-createintayoptions)）

```ts
import { createIntay } from "@piayo/intay";
import "@piayo/intay/locale/ja";

const intay = createIntay({ locale: "ja" }); // 直下に置いてよい

// const today = intay(); は、直下に置かない
export const today = () => intay().startOf("day");

/** 日付の部品を使えるか。 */
export const isSupported = "Temporal" in globalThis;
```

## 3. 生成

`intay(input?)` でインスタンスを作る。精度はミリ秒。

| 入力 | 結果 |
|---|---|
| なし / `undefined` | 現在時刻 |
| `null` | 不正な日時 |
| 文字列 | [§3.1](#31-文字列の読み方) の規則で読む |
| `Date` | その時点。Invalid Date なら不正な日時 |
| 数値 | エポックミリ秒。小数は切り捨てる。`NaN`・`Infinity`・`Date` で表せない値は不正な日時 |
| インスタンス | 同じ日時・同じロケール・同じタイムゾーンの別インスタンス |
| `toDate()` が `Date` を返すオブジェクト（ほかの日時ライブラリのインスタンスなど） | その時点。ロケールは関数の既定。元のタイムゾーンとロケールは引き継がない |
| 文字列と書式（`intay(text, format, strict?)`） | 書式を指定した解析（[§9.2](#92-書式を指定した解析)） |
| ほかの値（配列・オブジェクト・真偽値など） | 不正な日時 |

```ts
intay("2026-12-04").format();          // "2026-12-04T00:00:00+09:00"
intay("2026-12-04T10:20:30Z").hour();  // 19
intay("abc").isValid();                // false
```

| 関数 | 結果 |
|---|---|
| `intay.unix(seconds)` | エポック秒の時点のインスタンス。小数も渡せる。ミリ秒より下は切り捨てる |
| `intay.isIntay(value)` | 値がインスタンスなら `true`。不正な日時でも `true` |

```ts
intay.unix(1764824829).valueOf();  // 1764824829000
intay.isIntay(intay());            // true
intay.isIntay(new Date());         // false
```

### 3.1 文字列の読み方

**オフセットのない文字列**は、ローカル時刻として読む。

- 年（4 桁）・月・日・時・分・秒・小数秒の順に並べる。年のほかは省ける。月から秒までは 1 桁でもよい
- 区切りは、日付が `-` か `/`、日付と時刻の間が `T` か空白、時刻が `:`。区切りは省ける
- 省いた月と日は 1、省いた時刻は 0 になる
- 範囲外の値は、繰り上げ・繰り下げる
- 小数秒は秒の小数として読み、ミリ秒より下は切り捨てる

| 文字列 | 結果 |
|---|---|
| `"2026-12-04"` | 2026-12-04 00:00:00 |
| `"2026-12-04 10:20"`、`"2026-12-04T10:20:30.123"` | その日時 |
| `"2026/12/04"`、`"20261204"`、`"2026-12-4"` | 2026-12-04 00:00:00 |
| `"2026-12"`、`"2026"` | 2026-12-01、2026-01-01 |
| `"2026-02-30"` | 2026-03-02（繰り上がる） |
| `"2026-12-04 24:00"` | 2026-12-05 00:00:00（繰り上がる） |
| `"2026-12-04 10:20:30.5"` | 10 時 20 分 30.500 秒 |

**オフセット付きの文字列**（末尾が `Z`・`+09:00`・`+0900` など）は、ISO 8601 として読み、その時点にする。この形では、範囲外の値は繰り上げずに不正な日時にする。

どちらの形でもない文字列は、不正な日時になる。`"Dec 4 2026"`、`"abc"`、空文字列、先頭に空白がある文字列など。

## 4. 取得・設定

| メソッド | 値 |
|---|---|
| `year()` | 年 |
| `month()` | 月。**0 始まり**（1 月が 0） |
| `date()` | 日 |
| `day()` | 曜日。**日曜が 0** |
| `hour()` `minute()` `second()` `millisecond()` | 時・分・秒・ミリ秒 |
| `daysInMonth()` | その月の日数（取得だけ） |
| `get(unit)` | 単位を名前で指定して取得する。`get("month")` は `month()` と同じ |
| `set(unit, value)` | 単位を名前で指定して設定する。`set("month", 0)` は `month(0)` と同じ |

- 引数なしで取得する。引数を渡すと、その値に設定した新しいインスタンスを返す
- 範囲外の値は、繰り上げ・繰り下げる
- 月と年を変えたときは、日を月末に丸める
- `day(n)` は、同じ週（日曜から土曜）のその曜日にする。`day(7)` は次の日曜
- 小数は切り捨てる。`NaN` と `Infinity` は不正な日時になる
- `get`・`set` の単位は [§14](#14-単位)。`date`（`D`）は日、`day`（`d`）は曜日。週は使えない

```ts
intay("2026-12-04").month();                        // 11
intay("2026-12-04").month(12).format("YYYY-MM-DD"); // "2027-01-04"
intay("2026-12-04").date(0).format("YYYY-MM-DD");   // "2026-11-30"
intay("2026-01-31").month(1).format("YYYY-MM-DD");  // "2026-02-28"
intay("2026-12-04").get("day");                     // 5
intay("2024-02-10").daysInMonth();                  // 29
```

## 5. 算術

`add(n, unit?)` / `subtract(n, unit?)`。単位は [§14](#14-単位)。省くとミリ秒。

| 単位 | 足し方 | 小数の量 |
|---|---|---|
| 年・月 | 暦で足す。月末は丸める | 0 の方向へ切り捨てる |
| 週・日 | 暦で足す。夏時間の日も 1 日は 1 日 | 四捨五入する。週は 7 倍して日にしてから |
| 時・分・秒・ミリ秒 | 経過時間で足す | そのまま足す。ミリ秒より下は切り捨てる |

- `date`（`D`）は `day` と同じ
- `NaN` と `Infinity` を足すと、不正な日時になる
- 期間（[§12](#12-期間)）も渡せる。`add(duration)` は、期間の部分を年・月・日・時・分・秒・ミリ秒の順に、上の表の足し方で足す。週の欄は日に直す

```ts
intay("2026-01-31").add(1, "month").format("YYYY-MM-DD");   // "2026-02-28"
intay("2024-02-29").add(1, "year").format("YYYY-MM-DD");    // "2025-02-28"
intay("2026-12-04").subtract(90, "minute").format("HH:mm"); // "22:30"
intay("2026-12-04").add(1.5, "day").format("YYYY-MM-DD");   // "2026-12-06"
intay("2026-01-31").add(intay.duration({ months: 1, days: 1 })).format("YYYY-MM-DD");  // "2026-03-01"
intay("2026-12-04").subtract(intay.duration(90, "minutes")).format("HH:mm");           // "22:30"
```

## 6. 開始・終了

`startOf(unit)` / `endOf(unit)`。単位は [§14](#14-単位)。

- `startOf` は、その単位の最初の時点を返す
- `endOf` は、その単位の最後の時点を返す。次の単位が始まる 1 ミリ秒前で、時刻は `.999` で終わる
- `week` は日曜から始まり、土曜で終わる
- 単位は省けない。`startOf(unit, false)` の形も受けない（`TypeError`）。最後の時点には `endOf` を使う
- 夏時間で 0 時が存在しない日は、存在する最初の時刻から始まる

```ts
intay("2026-12-04 15:07").startOf("month").format("YYYY-MM-DD HH:mm"); // "2026-12-01 00:00"
intay("2026-12-04 15:07").endOf("day").format("HH:mm:ss.SSS");         // "23:59:59.999"
intay("2026-12-04").startOf("week").format("YYYY-MM-DD");              // "2026-11-29"
```

## 7. 比較

| メソッド | 真になるとき |
|---|---|
| `isBefore(other?, unit?)` | 前 |
| `isAfter(other?, unit?)` | 後 |
| `isSame(other?, unit?)` | 同じ |
| `isSameOrBefore(other?, unit?)` | 同じか前 |
| `isSameOrAfter(other?, unit?)` | 同じか後 |
| `isBetween(a, b, unit?, inclusivity?)` | `a` と `b` の間 |

- 比べる相手（`other`・`a`・`b`）には、[生成](#3-生成)と同じ入力を渡せる。省くと現在時刻
- 単位を省くか `null` を渡すと、ミリ秒まで比べる
- 単位を付けると、両方をその単位で `startOf` してから比べる。`isSame(other, "day")` は「同じ日か」になる
- 不正な日時が絡む比較は、常に `false`

```ts
intay("2026-12-04 10:00").isSame("2026-12-04 23:00");         // false
intay("2026-12-04 10:00").isSame("2026-12-04 23:00", "day");  // true
intay("2026-12-04 10:00").isBefore("2026-12-05", "month");    // false
intay("2026-12-04").isSameOrAfter("2026-12-04");              // true
```

### `isBetween` の両端

- `a` と `b` は、どちらが先でもよい
- `inclusivity` は、`a`・`b` と同じときの扱いを 2 文字で決める。1 文字目が `a`、2 文字目が `b`

| `inclusivity` | `a` と同じ | `b` と同じ |
|---|---|---|
| `"()"`（省くか `null` のとき） | 含まない | 含まない |
| `"[]"` | 含む | 含む |
| `"[)"` | 含む | 含まない |
| `"(]"` | 含まない | 含む |

この 4 つ以外を渡すと、`TypeError` を投げる。単位を省いて `inclusivity` だけを渡すときは、単位に `null` を渡す。

```ts
intay("2026-12-04").isBetween("2026-12-01", "2026-12-31");               // true
intay("2026-12-04").isBetween("2026-12-04", "2026-12-31");               // false
intay("2026-12-04").isBetween("2026-12-04", "2026-12-31", null, "[)");   // true
intay("2026-12-04").isBetween("2026-12-04", "2026-12-05", "day", "[]");  // true
```

## 8. 差分

`diff(other?, unit?, float?)`。`this - other` を、単位で数える。

- `other` には、[生成](#3-生成)と同じ入力を渡せる。省くと現在時刻
- 単位は [§14](#14-単位) のものと、四半期（`quarter`・`quarters`・`Q`）。省くか `null` を渡すと、ミリ秒
- 0 の方向へ切り捨てた整数を返す。`float` に `true` を渡すと、端数も返す
- 不正な日時が絡むと、`NaN`

```ts
intay("2026-12-04").diff("2026-12-01", "day");                    // 3
intay("2026-12-01").diff("2026-12-04", "day");                    // -3
intay("2026-12-04 10:00").diff("2026-12-03 11:00", "day");        // 0
intay("2026-12-04 10:00").diff("2026-12-03 11:00", "day", true);  // 0.9583333333333334
intay("2026-12-04 10:00").diff("2026-12-04 08:30", "minute");     // 90
```

数え方は、単位によって違う。[算術](#5-算術)の足し方と対になる。

| 単位 | 数え方 |
|---|---|
| 年・四半期・月 | 暦で数える。年は月の差の 12 分の 1、四半期は 3 分の 1 |
| 週・日 | 時計の時刻の差で数える。夏時間で 23 時間や 25 時間になる日も、1 日は 1 |
| 時・分・秒・ミリ秒 | 経過時間で数える |

月の差は、`add` の逆になる。月末は `add` と同じように丸める。

- `a` に n か月足して `b` になるなら、`b.diff(a, "month")` は n。1 月 31 日に 1 か月足すと 2 月 28 日なので、その差は 1 か月
- 端数は、ちょうどの月数からのずれを、その 1 か月の長さで割って出す

```ts
intay("2026-12-04").diff("2026-10-04", "month");        // 2
intay("2026-02-28").diff("2026-01-31", "month");        // 1
intay("2026-03-01").diff("2026-01-31", "month");        // 1
intay("2026-12-04").diff("2026-10-19", "month", true);  // 1.5
intay("2026-12-04").diff("2026-06-04", "quarter");      // 2
intay("2026-12-04").diff("2024-12-05", "year");         // 1
intay("2026-06-04").diff("2024-12-04", "year", true);   // 1.5
```

## 9. 書式

### 9.1 `format(template?)`

テンプレートを省くと `YYYY-MM-DDTHH:mm:ssZ`。空文字列も同じ。

| トークン | 出力（`2026-12-04 15:07:09.123`） | 意味 |
|---|---|---|
| `YYYY` / `YY` | `2026` / `26` | 年。`YYYY` は 4 桁に揃える |
| `M` / `MM` | `12` / `12` | 月 |
| `MMM` / `MMMM` | `12月` / `12月`（en: `Dec` / `December`） | 月の名前 |
| `D` / `DD` | `4` / `04` | 日 |
| `d` | `5` | 曜日の数。日曜が 0 |
| `dd` / `ddd` / `dddd` | `金` / `金` / `金曜日`（en: `Fr` / `Fri` / `Friday`） | 曜日の名前 |
| `H` / `HH` | `15` / `15` | 時（24 時間） |
| `h` / `hh` | `3` / `03` | 時（12 時間）。0 時は `12` |
| `m` / `mm` | `7` / `07` | 分 |
| `s` / `ss` | `9` / `09` | 秒 |
| `SSS` | `123` | ミリ秒 |
| `A` / `a` | `午後` / `午後`（en: `PM` / `pm`） | 午前・午後。12 時からが午後 |
| `Z` / `ZZ` | `+09:00` / `+0900` | オフセット |
| `[...]` | 括弧の中の文字 | エスケープ |

- ほかの文字は、そのまま出す
- 長いトークンから先に当てる。`YYY` は `YY` と文字 `Y` になる
- 名前は、インスタンスのロケール（[§13](#13-ロケール)）で出す

```ts
intay("2026-12-04").format("YYYY年M月D日(dd)");            // "2026年12月4日(金)"
intay("2026-12-04 15:07").format("M月D日 dddd A h時m分"); // "12月4日 金曜日 午後 3時7分"
intay("2026-12-04").format("[YYYY] YYYY");                // "YYYY 2026"
```

### 9.2 書式を指定した解析

`intay(text, format, strict?)`。文字列を、書式に従ってローカル時刻として読む。

```ts
intay("2026-12-04 10:20", "YYYY-MM-DD HH:mm").format(); // "2026-12-04T10:20:00+09:00"
intay("2026/12/04", "YYYY-MM-DD").format("YYYY-MM-DD"); // "2026-12-04"
intay("2026/12/04", "YYYY-MM-DD", true).isValid();      // false
intay("2026-02-30", "YYYY-MM-DD", true).isValid();      // false
intay("午後3:05", "Ah:mm").format("HH:mm");             // "15:05"
```

入力を検証するときは、`strict` に `true` を渡す。厳密でない解析は、書式と違う入力も読む。

#### 書式

| 書式の部品 | 読み方 |
|---|---|
| `YYYY` | 4 桁の年 |
| `YY` | 2 桁の年。`69`〜`99` は 1900 年代、`00`〜`68` は 2000 年代 |
| `MM` / `DD` | 2 桁の月・日 |
| `M` / `D` | 1〜2 桁の月・日 |
| `HH` `H` `hh` `h` / `mm` `m` / `ss` `s` | 1〜2 桁の時・分・秒 |
| `A` / `a` | 午前・午後。関数のロケールの名前（`午前`・`午後`、en は `AM`・`PM`）で読む。大文字と小文字は区別しない |
| `SSS` | 3 桁のミリ秒 |
| 区切り（`-` `_` `:` `/` `.` `,` `(` `)` と空白） | 入力を、同じ文字数だけ読み飛ばす。文字は比べない |
| `[...]` | 入力を、括弧の中の文字数だけ読み飛ばす。文字は比べない |
| ほかの文字（`年`、`T`、`dddd` など） | 何も読まず、読み飛ばしもしない |

- 次のトークンは読めない。書式に入れると `TypeError` を投げる: `Y` `MMM` `MMMM` `Do` `S` `SS` `Z` `ZZ` `Q` `w` `ww` `z` `X` `x`、`L` と `l` で始まるもの
- 部品が 1 つもない書式（空文字列、`"年"` など）では、不正な日時になる

#### 読み方

- トークンは、今の位置から後ろで最初に合う数字か、午前・午後の名前を読む。合うものがなければ、不正な日時になる
- `A`・`a` があれば、時を 24 時間の時に直す。午前 12 時は 0 時、午後 1〜11 時は 13〜23 時。13 以上の時は、そのまま
- 最後のトークンより後ろに残った文字は見ない
- 範囲外の値は、繰り上げる
- 書式にない欄は、今日の日付から補う。値が 0 の年・月・日も、ない欄として扱う

  | ない欄 | 補う値 |
  |---|---|
  | 年 | 今年 |
  | 月 | 年があれば 1 月。年もなければ今月 |
  | 日 | 年か月があれば 1 日。どちらもなければ今日 |
  | 時刻 | 0 |

- `strict` が `true` のときは、読んだ日時を同じ書式で `format` した文字列が、入力と一致する場合だけ正しい日時にする。名前のトークンは、関数のロケールで出す

| 例 | 厳密でない | 厳密（`strict = true`） |
|---|---|---|
| `intay("2026-12-04", "YYYY-MM-DD")` | 2026-12-04 | 2026-12-04 |
| `intay("2026-9-8", "YYYY-MM-DD")` | 不正（`MM` と `DD` は 2 桁が要る） | 不正 |
| `intay("2026-12-04 9:05", "YYYY-MM-DD HH:mm")` | 2026-12-04 09:05 | 不正（`HH` は `09` と出す） |
| `intay("2026-02-30", "YYYY-MM-DD")` | 2026-03-02（繰り上がる） | 不正 |
| `intay("2026/12/04", "YYYY-MM-DD")` | 2026-12-04（区切りの文字は比べない） | 不正 |
| `intay("2026-12-04xyz", "YYYY-MM-DD")` | 2026-12-04（後ろは見ない） | 不正 |
| `intay("2026-12", "YYYY-MM-DD")` | 不正（`DD` に合う数字がない） | 不正 |
| `intay("10:20", "HH:mm")` | 今日の 10:20 | 今日の 10:20 |
| `intay("2026-12", "YYYY-MM")` | 2026-12-01 | 2026-12-01 |
| `intay("26/12/04 午後3:05", "YY/MM/DD Ah:mm")` | 2026-12-04 15:05 | 2026-12-04 15:05（ロケールが `ja` のとき） |
| `intay("15:05", "hh:mm")` | 今日の 15:05 | 不正（`hh` は `03` と出す） |
| `intay("2026年12月4日(金)", "YYYY年M月D日(dd)")` | 2026-12-04 | 2026-12-04（ロケールが `ja` のとき） |

#### 引数

| 引数 | 結果 |
|---|---|
| `text` が文字列でない（数値・`Date`・`toDate()` を持つオブジェクト・`null`・`undefined` など） | 不正な日時 |
| `text` がインスタンス | 同じ日時・同じロケールの別インスタンス。書式は使わない |
| `format` が `undefined` か `null` | 書式なしで読む（[§3](#3-生成)） |
| `format` が文字列でない（配列など） | `TypeError` を投げる |
| `strict` が真偽値でない（ロケール名など） | `TypeError` を投げる |

## 10. 変換

| メソッド | 戻り値 |
|---|---|
| `valueOf()` | エポックミリ秒。不正な日時なら `NaN` |
| `isValid()` | 正しい日時なら `true` |
| `toDate()` | `Date` |
| `unix()` | エポック秒（切り捨て） |
| `toISOString()` | UTC の ISO 8601（`2026-12-04T06:07:09.123Z`）。不正な日時なら `RangeError` を投げる |
| `toJSON()` | `toISOString()` と同じ。不正な日時なら `null` |
| `toString()` | `Date#toUTCString()` と同じ形（`Fri, 04 Dec 2026 06:07:09 GMT`） |
| `clone()` | 同じ日時・同じロケール・同じタイムゾーンの別インスタンス |

## 11. 相対時間

| メソッド | 意味 |
|---|---|
| `from(other?, withoutSuffix?)` | `other` から見たこの日時 |
| `to(other?, withoutSuffix?)` | この日時から見た `other` |
| `fromNow(withoutSuffix?)` | 現在時刻から見たこの日時 |
| `toNow(withoutSuffix?)` | この日時から見た現在時刻 |

- `other` には、[生成](#3-生成)と同じ入力を渡せる。省くと現在時刻
- 過去は `〜前` / `… ago`、未来は `〜後` / `in …`。差が 0 のときは過去として扱う
- `withoutSuffix` に `true` を渡すと、「前」「後」を付けない
- 言葉は、このインスタンスのロケールで決まる。`other` のロケールは見ない
- 不正な日時が絡むと、`"Invalid Date"`

```ts
intay("2026-12-01").from("2026-12-04");               // "3日前"
intay("2026-12-04 00:01:30").from("2026-12-04");      // "2分後"
intay("2026-12-04").to("2026-12-07");                 // "3日後"
intay("2026-12-04").to("2026-12-07", true);           // "3日"
intay("2026-12-04").locale("en").from("2026-12-01");  // "in 3 days"
```

差は、次の表で言い表す。N は、差をその単位で数えて四捨五入した数（数え方は [§8](#8-差分)）。

| 差 | ja | en |
|---|---|---|
| 44.5 秒未満 | `数秒` | `a few seconds` |
| 44.5 秒〜90 秒未満 | `1分` | `a minute` |
| 90 秒〜44.5 分未満 | `N分` | `N minutes` |
| 44.5 分〜90 分未満 | `1時間` | `an hour` |
| 90 分〜21.5 時間未満 | `N時間` | `N hours` |
| 21.5 時間〜36 時間未満 | `1日` | `a day` |
| 36 時間〜25.5 日未満 | `N日` | `N days` |
| 25.5 日〜45.5 日未満 | `1ヶ月` | `a month` |
| 45.5 日〜10.5 か月未満 | `Nヶ月`（N が 1 なら `1ヶ月`） | `N months`（`a month`） |
| 10.5 か月〜18 か月未満 | `1年` | `a year` |
| 18 か月〜 | `N年` | `N years` |

45.5 日以上の差は、月の差を四捨五入して数える。月の長さによって、46 日の差が `1ヶ月` にも `2ヶ月` にもなる。

```ts
intay("2026-09-01").from("2026-07-17");  // "1ヶ月後"
intay("2027-01-19").from("2026-12-04");  // "2ヶ月後"
```

## 12. 期間

`intay.duration(...)` で期間を作る。期間は不変。

| 生成 | 例 |
|---|---|
| `duration(n, unit)` | `intay.duration(90, "minutes")` |
| `duration(object)` | `intay.duration({ hours: 1, minutes: 30 })` |
| `duration(ms)` | `intay.duration(5400000)` |
| `duration()` | 長さ 0 |

- 単位は [§14](#14-単位) の名前。`date` と `D` は `day` と同じ
- オブジェクトのキーは、`years`・`months`・`weeks`・`days`・`hours`・`minutes`・`seconds`・`milliseconds` の 8 つ。ほかのキーは `TypeError`
- 正の数と負の数を混ぜたオブジェクトは、`TypeError`
- 数値でもオブジェクトでもない入力（文字列・`null` など）は、`TypeError`

| メソッド | 戻り値 |
|---|---|
| `asMilliseconds()` `asSeconds()` `asMinutes()` `asHours()` `asDays()` `asWeeks()` `asMonths()` `asYears()` | 期間全体をその単位で表した数 |
| `milliseconds()` `seconds()` `minutes()` `hours()` `days()` `weeks()` `months()` `years()` | その単位の部分 |
| `as(unit)` / `get(unit)` | 単位を名前で指定する。`as("hours")` は `asHours()`、`get("hours")` は `hours()` と同じ |
| `valueOf()` | `asMilliseconds()` と同じ |
| `humanize(withSuffix?)` | 長さの言い表し（[§12.3](#123-humanize)） |
| `format(template?)` | 部分を書式で出す（[§12.4](#124-formattemplate)） |
| `toLocaleString(options?)` | 部分を `Intl.DurationFormat` で出す（[§12.6](#126-tolocalestringoptions)） |
| `toISOString()` / `toJSON()` | ISO 8601 の期間（`PT1H30M`） |
| `add(input, unit?)` / `subtract(input, unit?)` | 長さを足した・引いた新しい期間（[§12.5](#125-addsubtract)） |
| `clone()` | 同じ長さ・同じ部分・同じロケールの別の期間 |
| `locale()` / `locale(name)` | ロケールを返す。名前を渡すと、ロケールだけを変えた新しい期間を返す |

`intay.isDuration(value)` は、値が期間なら `true` を返す。期間は、日時に足すこともできる（[§5](#5-算術)）。

```ts
intay.duration(90, "minutes").asHours();       // 1.5
intay.duration(90, "minutes").hours();         // 1
intay.duration(90, "minutes").minutes();       // 30
intay.duration(90, "minutes").toISOString();   // "PT1H30M"
intay.duration(90, "minutes").humanize();      // "2時間"
```

### 12.1 長さと部分

期間は、全体の長さ（ミリ秒）と、部分（年・月・日・時・分・秒・ミリ秒）を持つ。暦の上の日付には結び付かない。

- 長さは固定で数える。1 日は 24 時間、1 週は 7 日、1 年は 365 日、1 か月は 365 日の 12 分の 1（30 日と 10 時間）
- `as*` は、全体の長さを単位の長さで割る
- 数値から作ると、全体の長さを年から順に割って部分にする。0 の方向へ切り捨てる
- オブジェクトから作ると、書いた欄をそのまま部分にする。繰り上げない
- `weeks()` と `milliseconds()` は部分ではなく、全体の長さから求める。`weeks()` は全体を週で数えて切り捨てた数、`milliseconds()` は 1000 で割った余り

```ts
intay.duration(1, "month").asDays();           // 30.416666666666668
intay.duration(45, "days").months();           // 1
intay.duration(45, "days").days();             // 14
intay.duration(45, "days").hours();            // 14
intay.duration({ minutes: 90 }).minutes();     // 90
intay.duration({ minutes: 90 }).hours();       // 0
intay.duration({ minutes: 90 }).asHours();     // 1.5
intay.duration({ days: 20 }).weeks();          // 2
```

### 12.2 `toISOString()`

部分から作る。

- 週は日に直す。ミリ秒は秒の小数にして、3 桁に丸める
- 負の長さは、先頭に `-` を付ける
- 長さが 0 なら `P0D`

```ts
intay.duration({ minutes: 90 }).toISOString();          // "PT90M"
intay.duration({ weeks: 2, days: 3 }).toISOString();    // "P17D"
intay.duration(1500).toISOString();                     // "PT1.5S"
intay.duration(-90, "minutes").toISOString();           // "-PT1H30M"
```

### 12.3 `humanize()`

長さを、相対時間と同じ表（[§11](#11-相対時間)）で言い表す。言葉は、期間のロケールで決まる。期間は、作った関数のロケールを持つ。

- 期間そのものの長さだけで決まる。現在時刻は見ない。月と年は、[§12.1](#121-長さと部分) の固定の長さで数える
- 既定では「前」「後」を付けない。`withSuffix` に `true` を渡すと付ける。正の長さは「後」、0 と負の長さは「前」

```ts
intay.duration(90, "minutes").humanize();       // "2時間"
intay.duration(90, "minutes").humanize(true);   // "2時間後"
intay.duration(-90, "minutes").humanize(true);  // "2時間前"
intay.duration(46, "days").humanize();          // "2ヶ月"
intay.duration(18, "months").humanize();        // "2年"
```

### 12.4 `format(template?)`

部分を、書式テンプレートに従って文字列にする。省くと `YYYY-MM-DDTHH:mm:ss`。

| トークン | 出力 |
|---|---|
| `Y` `YY` `YYYY` | 年の部分。`YY` は 2 桁、`YYYY` は 4 桁に 0 で埋める |
| `M` `MM` | 月の部分 |
| `D` `DD` | 日の部分。週の欄があれば、日に直して足す |
| `H` `HH` | 時の部分 |
| `m` `mm` | 分の部分 |
| `s` `ss` | 秒の部分 |
| `SSS` | ミリ秒の部分。3 桁に 0 で埋める |

- 出すのは部分で、全体の長さではない。25 時間の `H` は 1 になる（日の部分が 1）
- `[...]` の中と、トークンでない文字は、そのまま出す
- 負の長さは、部分ごとに `-` が付く

```ts
intay.duration(90, "minutes").format("HH:mm:ss");     // "01:30:00"
intay.duration(90, "minutes").format("H時間m分");      // "1時間30分"
intay.duration(25, "hours").format("D[日] H[時間]");   // "1日 1時間"
intay.duration({ minutes: 90 }).format("HH:mm");      // "00:90"
intay.duration(90, "minutes").format();               // "0000-00-00T01:30:00"
```

### 12.5 `add`・`subtract`

相手の長さを足した（引いた）新しい期間を返す。相手には、期間か、生成と同じ入力（数値・単位付きの数・オブジェクト）を渡せる。

- 結果の部分は、全体の長さから割り出す。オブジェクトから作った期間に足しても、結果は繰り上がる
- ロケールは引き継ぐ

```ts
intay.duration(90, "minutes").add(30, "minutes").asHours();                 // 2
intay.duration({ minutes: 90 }).add(30, "minutes").toISOString();           // "PT2H"
intay.duration(1, "day").subtract(intay.duration(6, "hours")).asHours();    // 18
```

### 12.6 `toLocaleString(options?)`

部分を、`Intl.DurationFormat` で文字列にする。単位の言葉と区切りは、期間のロケールで決まる。

- `options` は、`Intl.DurationFormat` にそのまま渡す。省くと `Intl.DurationFormat` の既定（`style` は `"short"`）
- ロケールは引数で渡せない。`locale(name)` で変える。オブジェクトでない引数（ロケール名の文字列や配列）は `TypeError`
- 出すのは部分で、`format()` と同じ。オブジェクトから作った期間は、書いた欄のまま出す
- 小数の欄があるときは、全体の長さから割り出した部分を出す。1 ミリ秒より下は切り捨てる
- 長さ 0 の結果は、`Intl.DurationFormat` のまま。空文字列になる（`style: "digital"` では `"0:00:00"`）。0 を出したいときは `{ secondsDisplay: "always" }` などを渡す
- `options` の値の誤りと、`Intl.DurationFormat` が扱えない大きさの欄は、`Intl.DurationFormat` の `RangeError` のまま
- 文字列は、実行環境の `Intl` が決める。下の例は Node.js 26 での出力

```ts
intay.duration(90, "minutes").toLocaleString();                                 // "1 時間 30 分"
intay.duration(90, "minutes").toLocaleString({ style: "digital" });             // "1:30:00"
intay.duration(90, "minutes").toLocaleString({ style: "narrow" });              // "1h30m"
intay.duration(90, "minutes").locale("en").toLocaleString({ style: "long" });   // "1 hour, 30 minutes"
intay.duration({ minutes: 90 }).toLocaleString();                               // "90 分"
intay.duration({ hours: 1.5 }).toLocaleString();                                // "1 時間 30 分"
intay.duration({ weeks: 2, days: 3 }).toLocaleString();                         // "2 週間 3 日"
intay.duration(-90, "minutes").toLocaleString();                                // "-1 時間 30 分"
intay.duration(0).toLocaleString();                                             // ""
intay.duration(0).toLocaleString({ secondsDisplay: "always" });                 // "0 秒"
```

### 12.7 不正な期間

長さが有限の数にならないとき（`NaN`・`Infinity`）は、不正な期間になる。不正な日時どうしの `diff` を渡したときなど。

| 操作 | 結果 |
|---|---|
| `as*`・`as()`・部分・`get()`・`valueOf()` | `NaN` |
| `humanize()`・`format()`・`toLocaleString()` | `"Invalid Date"` |
| `toISOString()` | `RangeError` を投げる |
| `toJSON()` | `null` |
| `add`・`subtract` | 不正な期間のまま |
| 日時に足す | 不正な日時 |

## 13. ロケール

用意してあるロケールは `en` と `ja`。ほかの言語は、規則を渡して足せる（[§13.2](#132-ロケールを足す)）。

| ロケール | 使い方 |
|---|---|
| `en` | 最初から入っている。既定のロケール |
| `ja` | `import "@piayo/intay/locale/ja"` で読み込むと使える |

- 読み込むのは、アプリで 1 か所だけでよい。`createIntay()` で作った関数と、読み込む前に作った日時でも使える
- 読み込んだだけでは、既定のロケールは変わらない
- 読み込まずに `"ja"` を渡すと、`TypeError` を投げる。型では見つからない

| API | 意味 |
|---|---|
| `intay.locale()` | 関数の既定のロケールを返す |
| `intay.locale(name)` | 関数の既定のロケールを変えて、その名前を返す |
| `instance.locale()` | インスタンスのロケールを返す |
| `instance.locale(name)` | ロケールだけを変えた新しいインスタンスを返す |

- ロケールで変わるのは、名前を出す書式トークン（[§9.1](#91-formattemplate)）と相対時間（[§11](#11-相対時間)）・期間（[§12](#12-期間)）の言葉
- インスタンスと期間は、作ったときの既定のロケールを持つ。その後で `intay.locale(name)` を呼んでも、すでに作ったものは変わらない
- インスタンスのロケールは、`add` や `startOf` などの結果にも引き継ぐ
- 名前は `"en"`、読み込んだ `"ja"`、足したロケールの名前だけを受ける。`"ja-JP"` などを渡すと、`TypeError` を投げる
- `intay.locale(name)` は、同じ `intay` を import しているすべての場所に効く。アプリの最初に呼ぶか、言語を切り替えるときに呼ぶ

```ts
intay.locale();                                           // "ja"
intay("2026-12-04").locale("en").format("dddd, MMMM D");  // "Friday, December 4"
```

```ts
import { intay } from "@piayo/intay";
import "@piayo/intay/locale/ja";

const before = intay("2026-12-04");
intay.locale("ja");                  // "ja"
intay("2026-12-04").format("dddd");  // "金曜日"
before.format("dddd");               // "Friday"（先に作ったものは変わらない）
```

`navigator.language` や `<html lang="ja-JP">` の値は、地域が付いていることがある。言語の部分を取り出し、対応していない言語のときの既定を決めて渡す。

```ts
const { language } = new Intl.Locale(navigator.language); // "ja-JP" なら "ja"
intay.locale(language === "ja" ? "ja" : "en");            // ja でなければ en
```

### 13.1 `createIntay(options)`

既定のロケールを決めた、別の関数を作る。既定のロケールは関数ごとに持ち、関数どうしでは共有しない。`intay` は、`createIntay({ locale: "en" })` で作った関数に当たる。

```ts
import { createIntay } from "@piayo/intay";
import "@piayo/intay/locale/ja";

const ja = createIntay({ locale: "ja" }); // locale: "ja" | "en"
const en = createIntay({ locale: "en" });

ja("2026-12-04").format("dddd"); // "金曜日"
en("2026-12-04").format("dddd"); // "Friday"
```

次のようなときに使う。

- ライブラリの中で使う。アプリが呼ぶ `intay.locale(name)` に左右されたくない
- サーバーで、リクエストごとに言語が違う。1 つの既定を共有すると、ほかのリクエストの設定が混ざる
- テストで、設定をテストごとに分けたい

作った関数も `locale(name)` を持つ。変わるのは、その関数の既定だけ。

### 13.2 ロケールを足す

`createIntay()` の `locales` に、名前と規則を渡す。使えるのは、その関数と、それで作ったインスタンス・期間だけ。

```ts
import { createIntay, type LocaleRules } from "@piayo/intay";
import "@piayo/intay/locale/ja";

const fr: LocaleRules = {
  weekdayMin: ({ long }) => long.slice(0, 2),
  relativeTime: {
    future: "dans %s",
    past: "il y a %s",
    s: "quelques secondes",
    m: "une minute",
    mm: "%d minutes",
    h: "une heure",
    hh: "%d heures",
    d: "un jour",
    dd: "%d jours",
    M: "un mois",
    MM: "%d mois",
    y: "un an",
    yy: "%d ans",
  },
};

const intayFr = createIntay({ locale: "fr", locales: { fr } });

intayFr("2026-12-04").format("dddd D MMMM");       // "vendredi 4 décembre"
intayFr("2026-12-04").from("2026-12-01");          // "dans 3 jours"
intayFr("2026-12-04").locale("ja").format("dddd"); // "金曜日"（en と、読み込んだ ja も使える）
```

| 規則 | 意味 |
|---|---|
| `weekdayMin` | いちばん短い曜日名（`dd`）を、長い名前 `long` と短い名前 `short` から作る関数 |
| `relativeTime` | 相対時間（[§11](#11-相対時間)）と期間の `humanize()` の表。`%d` は数、`%s` は言い表しに置き換わる。1 文字の欄は 1 つぶん、2 文字の欄は 2 つ以上 |

- 月・曜日・午前午後の名前は、`Intl` から作る。渡さなくてよい。月の名前は単独で使う形なので、日付の中で形が変わる言語（ロシア語など）では、合わないことがある
- 名前は、`fr` や `pt-BR` のような言語タグにする。渡すときも、書いたとおりの名前だけを受ける
- `relativeTime` の欄は、関数にもできる。`(count, withoutSuffix, key, isFuture) => string` の形で、複数形が 3 通り以上ある言語や、「前」「後」の有無で形が変わる言語に使う。`count` は、1 文字の欄（`s` を除く）では 1。`future` と `past` は `(text) => string`
- 次のときは、`createIntay()` が `TypeError` を投げる
  - `ja` か `en` を上書きしようとした（`ja` は、読み込んでいなくても）
  - 規則が足りない
  - 実行環境の `Intl` が、その言語のデータを持っていない

ロシア語のように、数で形が変わる言語の例:

```ts
const plural = new Intl.PluralRules("ru");
const days = { one: "день", few: "дня", many: "дней", other: "дня", zero: "дней", two: "дня" };
const dd = (count: number) => `${count} ${days[plural.select(count)]}`; // 3 дня、5 дней、21 день
```

## 14. 単位

| 単位 | 別名 |
|---|---|
| `year` | `years` `y` |
| `month` | `months` `M` |
| `week` | `weeks` `w` |
| `day` | `days` `d` |
| `date` | `dates` `D` |
| `hour` | `hours` `h` |
| `minute` | `minutes` `m` |
| `second` | `seconds` `s` |
| `millisecond` | `milliseconds` `ms` |

- 大文字と小文字を区別する。`M` は月、`m` は分
- `date` と `day` の違いがあるのは `get`・`set` だけ（`date` は日、`day` は曜日）。ほかのメソッドでは、どちらも日を指す
- `get`・`set` では週を使えない
- 四半期（`quarter`・`quarters`・`Q`）は、日時の `diff` でだけ使える（[§8](#8-差分)）
- この表にない名前を渡すと、`TypeError` を投げる

## 15. 不正な日時

`intay(null)`、解析できない文字列、厳密な解析の失敗などで、不正な日時ができる。

| 操作 | 結果 |
|---|---|
| `isValid()` | `false` |
| `format()` | `"Invalid Date"` |
| `valueOf()`・取得系 | `NaN` |
| 比較 | `false` |
| `from`・`to`・`fromNow`・`toNow` | `"Invalid Date"` |
| `add`・`startOf` など | 不正な日時のまま |
| `diff` | `NaN` |
| `toJSON()` | `null` |
| `toString()` | `"Invalid Date"` |
| `toISOString()` | `RangeError` を投げる |

## 16. 型

| 型 | 意味 |
|---|---|
| `Intay` | インスタンス（クラス） |
| `IntayStatic` | `createIntay()` が返す関数 |
| `IntayTimezone` | `intay.tz`（[§17](#17-utc-とタイムゾーン)） |
| `IntayInput` | 生成・比較・`diff` に渡せる入力 |
| `IntayOptions` | `createIntay()` の設定 |
| `LocaleName` | 用意してあるロケールの名前（`"ja" \| "en"`）。`ja` は、読み込むと使える（[§13](#13-ロケール)） |
| `LocaleRules` | 足すロケールの規則（[§13.2](#132-ロケールを足す)） |
| `RelativeTimeRules`・`RelativeTimeText`・`RelativeTimeKey` | 規則の `relativeTime` の表・1 つの欄・欄の名前 |
| `Unit` | 単位の正式名 |
| `UnitType` | `get`・`set` に渡せる単位（別名を含む。週はない） |
| `OpUnitType` | `add`・`startOf` などに渡せる単位（別名を含む） |
| `QUnitType` | `diff` に渡せる単位（`OpUnitType` に四半期を足したもの） |
| `Duration` | 期間（クラス） |
| `DurationParts` | 期間を作るオブジェクト（`{ hours: 1, minutes: 30 }`） |

ロケールを足した関数のインスタンスと期間は、`Intay<"fr">`・`Duration<"fr">` のように、足した名前を型引数に持つ。

`intay` は、型の名前空間 `Intay` と `OpUnitType` も持つ。

```ts
import { intay } from "@piayo/intay";

const d: intay.Intay = intay();
```

`createIntay()`（[§13.1](#131-createintayoptions)）で作った関数でも `<関数名>.<型名>` の形で型を使いたいときは、型だけの名前空間を重ねる。重ねなくても、`import type { Intay } from "@piayo/intay"` で同じ型を使える。

```ts
import { createIntay } from "@piayo/intay";
import type * as types from "@piayo/intay";
import "@piayo/intay/locale/ja";

const intay = createIntay({ locale: "ja" });
declare namespace intay {
  type Instance = types.Intay;
  type OpUnitType = types.OpUnitType;
}
export default intay;
```

## 17. UTC とタイムゾーン

プラグインは要らない。

```ts
import { intay } from "@piayo/intay";

intay.utc("2026-12-04 10:00").format();                                   // "2026-12-04T10:00:00Z"
intay.tz("2026-12-04 10:00", "America/New_York").format();                // "2026-12-04T10:00:00-05:00"
intay.utc("2026-12-04 10:00").tz("Asia/Tokyo").format("YYYY-MM-DD HH:mm"); // "2026-12-04 19:00"
```

### 17.1 作る

| API | 結果 |
|---|---|
| `intay.utc(input?, format?, strict?)` | UTC の日時 |
| `intay.tz(input?, timezone?)` | 指定したタイムゾーンの日時 |
| `intay.tz(text, format, timezone)` | 書式を指定して読む（[§9.2](#92-書式を指定した解析)） |

- **オフセットのない文字列**は、そのタイムゾーンの時計の時刻として読む
- **オフセット付きの文字列・数値・`Date`・インスタンス**は、その時点を、そのタイムゾーンで表す
- 書式にない年・月・日は、そのタイムゾーンの今日から補う

### 17.2 変える

どれも新しいインスタンスを返す。

| メソッド | 結果 |
|---|---|
| `utc(keepLocalTime?)` | UTC の日時 |
| `local()` | ローカルのタイムゾーンの日時 |
| `tz(timezone?, keepLocalTime?)` | 指定したタイムゾーンの日時 |
| `utcOffset(offset, keepLocalTime?)` | オフセットを固定した日時。夏時間はない |

- ふつうは、時点を変えない。`keepLocalTime` に `true` を渡すと、時計の時刻を保ち、時点のほうを変える
- `utcOffset` の数値は分。`-16`〜`16` は時間として読む。文字列は `"+09:00"`・`"+0900"`・`"+09"` の形

```ts
intay.utc("2026-12-04 10:00").tz("Asia/Tokyo", true).format(); // "2026-12-04T10:00:00+09:00"
intay.utc("2026-12-04 10:00").utcOffset(-8).format();          // "2026-12-04T02:00:00-08:00"
```

### 17.3 調べる

| API | 戻り値 |
|---|---|
| `isUTC()` | UTC を指定した日時なら `true`。ローカルのタイムゾーンが UTC なだけなら `false` |
| `utcOffset()` | オフセット（分）。UTC より進んでいれば正。不正な日時なら `NaN` |
| `offsetName(type?)` | タイムゾーンの英語の名前。`"short"`（既定）は `EST`、`"long"` は `Eastern Standard Time`。不正な日時なら `undefined` |
| `intay.tz.guess()` | 実行環境のタイムゾーンの名前 |

### 17.4 計算と比較

- 指定したタイムゾーンは、`add`・`startOf`・`locale` などの結果にも引き継ぐ。取得・設定・算術・開始と終了・書式は、そのタイムゾーンの時計で行う
- 夏時間をまたぐと、オフセットも変わる
- 比較・差分・相対時間で日や月を数えるときは、相手を自分のタイムゾーンに直してから数える
- `format()` の書式を省くと、UTC の日時は末尾が `Z` になる

```ts
intay.tz("2026-03-07 12:00", "America/New_York").add(1, "day").format(); // "2026-03-08T12:00:00-04:00"
```

### 17.5 タイムゾーンの名前

`"America/New_York"` のような IANA の名前か、`"+09:00"` のようなオフセット、`"UTC"` を渡す。大文字と小文字は区別しない。使えない名前は `RangeError` を投げる。

省いたときに使うタイムゾーンは、`intay.tz.setDefault(timezone)` で決める。決めていなければ、ローカルのタイムゾーン。引数なしで呼ぶと、決めていない状態に戻る。

- 効くのは `intay.tz()` と、決めたあとに作ったインスタンスの `tz()`。`intay()` には効かない
- 関数ごとに持つ（[§13.1](#131-createintayoptions)）
