// createIntay() の locales で足すロケール（API-5）
import { describe, expect, test } from "vitest";
import "dayjs/locale/de.js";
import "dayjs/locale/fr.js";
import "dayjs/locale/pl.js";
import "dayjs/locale/ru.js";
import { dayjs } from "../../example/reference.js";
import { createIntay, type LocaleRules, type RelativeTimeRules } from "../../src/index.js";
import "../../src/locale/ja.js";

const fr = {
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
} satisfies LocaleRules;

const intay = createIntay({ locale: "fr", locales: { fr } });
const BASE = "2026-07-17 12:00";

describe("足したロケール", () => {
  test("書式・相対時間・期間が、その言語で出る", () => {
    expect(intay.locale()).toBe("fr");
    const d = intay("2026-12-04");
    expect(d.locale()).toBe("fr");
    expect(d.format("dddd dd D MMMM")).toBe("vendredi ve 4 décembre");
    expect(d.from("2026-12-01")).toBe("dans 3 jours");
    expect(d.to("2026-12-01")).toBe("il y a 3 jours");
    expect(d.from("2026-12-01", true)).toBe("3 jours");
    expect(intay.duration(2, "hours").humanize()).toBe("2 heures");
    expect(intay.duration(2, "hours").humanize(true)).toBe("dans 2 heures");
    expect(intay.duration(2, "hours").toLocaleString({ style: "long" })).toMatch(/^2\sheures$/);
  });

  test("操作をしても引き継ぐ。日時の計算の道筋によらない", () => {
    const d = intay("2026-12-04 10:00");
    const results = [
      d.clone(),
      d.add(1, "hour"),
      d.add(1, "day"),
      d.add(1, "month"),
      d.add(intay.duration(1, "days")),
      d.subtract(1, "week"),
      d.startOf("month"),
      d.endOf("millisecond"),
      d.month(0),
      d.year(300000),
      d.locale("ja").locale("fr"),
      intay(d),
      intay("2026/12", "YYYY/MM"),
      intay("2026/12/04", "YYYY/MM/DD", true),
      intay(null).add(1, "day"),
      // 表せる範囲の端は、Temporal の手順を通る
      intay(-8.64e15).add(1, "month"),
      intay(-8.64e15).startOf("year"),
    ];
    for (const result of results) {
      expect(result.locale()).toBe("fr");
      expect(result.locale("fr").locale()).toBe("fr");
    }
    const length = intay.duration(2, "hours");
    for (const result of [length.add(1), length.subtract(1), length.clone(), length.locale("fr")]) {
      expect(result.humanize()).toBe("2 heures");
    }
  });

  test("用意してある ja と en に切り替えて、戻せる", () => {
    const f = createIntay({ locale: "ja", locales: { fr } });
    expect(f("2026-12-04").format("dddd")).toBe("金曜日");
    expect(f("2026-12-04").locale("fr").format("dddd")).toBe("vendredi");
    expect(f.locale("fr")).toBe("fr");
    expect(f("2026-12-04").format("dddd")).toBe("vendredi");
    expect(f("2026-12-04").locale("en").format("dddd")).toBe("Friday");
    expect(f.duration(2, "days").locale("ja").humanize()).toBe("2日");
  });

  test("厳密な解析は、足したロケールの名前で確かめる", () => {
    expect(intay("2026-12-04 (ve)", "YYYY-MM-DD (dd)", true).isValid()).toBe(true);
    expect(intay("2026-12-04 (lu)", "YYYY-MM-DD (dd)", true).isValid()).toBe(false);
  });

  test("関数どうしで共有しない。同じ名前で規則が違っても混ざらない", () => {
    const other = createIntay({
      locale: "fr",
      locales: { fr: { weekdayMin: () => "x", relativeTime: { ...fr.relativeTime, dd: "%d j" } } },
    });
    expect(intay("2026-12-04").format("dd")).toBe("ve");
    expect(other("2026-12-04").format("dd")).toBe("x");
    expect(other.duration(2, "days").humanize()).toBe("2 j");
    expect(intay.duration(2, "days").humanize()).toBe("2 jours");
    // 別の関数に渡したインスタンスは、元の規則のまま
    expect(createIntay({ locale: "ja" })(other("2026-12-04")).format("dd")).toBe("x");
    const plain = createIntay({ locale: "ja" });
    expect(() => plain.locale("fr" as "ja")).toThrow(TypeError);
    expect(() => plain().locale("fr" as "ja")).toThrow(TypeError);
  });

  test("渡したあとに規則を書き換えても、影響しない", () => {
    const relativeTime: Record<string, unknown> = { ...fr.relativeTime };
    const rules = { ...fr, relativeTime: relativeTime as unknown as RelativeTimeRules };
    const f = createIntay({ locale: "fr", locales: { fr: rules } });
    relativeTime["dd"] = "x";
    expect(f.duration(2, "days").humanize()).toBe("2 jours");
  });

  test("地域付きの名前も足せる。書いたとおりの名前だけを受ける", () => {
    const f = createIntay({ locale: "fr-CA", locales: { "fr-CA": fr } });
    expect(f("2026-12-04").format("dddd")).toBe("vendredi");
    expect(() => f.locale("fr" as "fr-CA")).toThrow(TypeError);
  });

  test("実行環境の言語タグは、言語の部分を取り出して渡す（docs/api.md §13 の例）", () => {
    const pick = (tag: string) => (new Intl.Locale(tag).language === "ja" ? "ja" : "en");
    expect(["ja", "ja-JP", "en-US", "fr-FR"].map(pick)).toEqual(["ja", "ja", "en", "en"]);
  });

  test("既定の暦が西暦でない言語でも、西暦の月の名前を出す", () => {
    const f = createIntay({ locale: "fa", locales: { fa: fr } });
    const name = new Intl.DateTimeFormat("fa", { calendar: "gregory", month: "long" });
    const d = f("2026-12-04");
    expect(d.format("MMMM")).toBe(name.format(d.toDate()));
  });

  test("Proxy で深く包んでも、写しても使える（API-3）", () => {
    const wrap = <T extends object>(target: T): T =>
      new Proxy(target, {
        get(object, key, receiver) {
          const value: unknown = Reflect.get(object, key, receiver);
          return typeof value === "object" && value !== null ? wrap(value) : value;
        },
      });
    const d = intay("2026-12-04");
    const copy = Object.assign(Object.create(Object.getPrototypeOf(d)) as typeof d, d);
    for (const target of [wrap(d), copy, wrap(copy)]) {
      expect(target.format("dddd dd")).toBe("vendredi ve");
      expect(target.add(1, "day").from(d)).toBe("dans un jour");
      expect(target.locale("ja").locale("fr").format("dddd")).toBe("vendredi");
    }
    expect(wrap(intay.duration(2, "days")).humanize(true)).toBe("dans 2 jours");
  });
});

describe("Day.js のロケールの相対時間の表", () => {
  const SECOND = 1000;
  const HOUR = 3600 * SECOND;
  const DAY = 24 * HOUR;
  // 複数形が 3 通りある言語と、「前」「後」の有無で形が変わる言語を含む
  test.each(["fr", "de", "ru", "pl"] as const)("%s は、同じ言い表しになる", (name) => {
    const { relativeTime } = dayjs.Ls[name] as unknown as LocaleRules;
    const f = createIntay({ locale: name, locales: { [name]: { ...fr, relativeTime } } });
    const steps = [
      ...[0, 1, 30, 44, 45, 89, 90, 120, 180, 300, 1260, 1320, 1500, 2640].map((n) => n * SECOND),
      ...[1, 2, 3, 5, 11, 12, 21, 22, 30].map((n) => n * HOUR),
      ...[2, 3, 5, 12, 21, 22, 25, 30, 62, 95, 160, 300, 400, 740, 1900, 8000].map((n) => n * DAY),
    ];
    for (const step of steps) {
      for (const ms of [step, -step]) {
        for (const withoutSuffix of [false, true]) {
          const time = dayjs(BASE).valueOf() + ms;
          expect(f(time).from(f(BASE), withoutSuffix), `${name} ${ms} ${withoutSuffix}`).toBe(
            dayjs(time).locale(name).from(dayjs(BASE), withoutSuffix),
          );
        }
      }
    }
  });
});

describe("規則の誤りは TypeError", () => {
  const { dd: _, ...lacking } = fr.relativeTime;
  test.each([
    ["ja の上書き", { ja: fr }],
    ["言語タグでない名前", { "not a tag": fr }],
    ["Intl にデータがない言語", { zxx: fr }],
    ["規則がない", { fr: undefined }],
    ["規則が null", { fr: null }],
    ["weekdayMin がない", { fr: { relativeTime: fr.relativeTime } }],
    ["relativeTime がない", { fr: { weekdayMin: fr.weekdayMin } }],
    ["relativeTime の欄が足りない", { fr: { ...fr, relativeTime: lacking } }],
    [
      "relativeTime の欄が文字列でも関数でもない",
      { fr: { ...fr, relativeTime: { ...fr.relativeTime, dd: 1 } } },
    ],
    ["オブジェクトでない", "fr"],
    ["null", null],
  ])("%s", (_label, locales) => {
    expect(() =>
      createIntay({ locale: "ja", locales: locales as unknown as { fr: LocaleRules } }),
    ).toThrow(TypeError);
  });

  test("空の locales は、渡さないのと同じ", () => {
    const f = createIntay({ locale: "ja", locales: {} });
    expect(Object.keys(f())).toEqual(["$ms", "$L"]);
  });
});
