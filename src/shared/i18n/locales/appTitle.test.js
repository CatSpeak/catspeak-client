import { describe, expect, it } from "vitest"
import en from "./en/common"
import ja from "./ja/common"
import vi from "./vi/common"
import zh from "./zh/common"

const EXPECTED_TITLES = {
  vi: "Cat Speak - Nền tảng giao tiếp cộng đồng đa ngôn ngữ",
  en: "Cat Speak - Multilingual Community Speaking Platform",
  zh: "Cat Speak - 多语言社区交流平台",
  ja: "Cat Speak - 多言語コミュニティ交流プラットフォーム",
}

describe("localized app titles", () => {
  it("ships a distinct native meta.appTitle for every locale", () => {
    expect(vi.meta.appTitle).toBe(EXPECTED_TITLES.vi)
    expect(en.meta.appTitle).toBe(EXPECTED_TITLES.en)
    expect(zh.meta.appTitle).toBe(EXPECTED_TITLES.zh)
    expect(ja.meta.appTitle).toBe(EXPECTED_TITLES.ja)

    const actualTitles = [vi, en, zh, ja].map(
      (locale) => locale.meta.appTitle,
    )
    expect(new Set(actualTitles).size).toBe(4)
  })
})
