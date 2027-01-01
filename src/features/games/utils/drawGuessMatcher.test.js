import { describe, expect, it } from "vitest"

import {
  buildKeywordMask,
  containsSecretKeyword,
  evaluateGuess,
  pickHintIndexToReveal,
  pickRandomSuggestions,
} from "./drawGuessMatcher"

describe("drawGuessMatcher", () => {
  it("matches exact guesses case-insensitively and ignores punctuation", () => {
    expect(evaluateGuess("Con mèo", "  con mèo! ")).toBe("exact")
    expect(evaluateGuess("rainbow", "RAINBOW")).toBe("exact")
    expect(evaluateGuess("小猫", "小猫")).toBe("exact")
  })

  it("detects close guesses for missing diacritics or 1-char typo", () => {
    expect(evaluateGuess("con mèo", "con meo")).toBe("close")
    expect(evaluateGuess("bicycle", "bicycel")).toBe("close")
    expect(evaluateGuess("rainbow", "rainbo")).toBe("close")
    expect(evaluateGuess("rainbow", "elephant")).toBe("wrong")
    expect(evaluateGuess("rainbow", "   ")).toBe("empty")
  })

  it("blocks spoiler phrases containing the secret word", () => {
    expect(containsSecretKeyword("con mèo", "gợi ý là con meo nhé")).toBe(true)
    expect(containsSecretKeyword("rainbow", "look at the Rainbow!")).toBe(true)
    expect(containsSecretKeyword("rainbow", "it's colorful")).toBe(false)
  })

  it("builds masked word hints and picks safe reveal indices", () => {
    const initial = buildKeywordMask("con mèo", [])
    expect(initial.charCount).toBe(6)
    expect(initial.wordLengths).toEqual([3, 3])
    expect(initial.mask).toContain("_")

    const idx = pickHintIndexToReveal("con mèo", [])
    expect(idx).not.toBeNull()
    const revealed = buildKeywordMask("con mèo", [idx])
    expect(revealed.mask).toContain(Array.from("con mèo")[idx])
  })

  it("returns unique language-matched suggestion chips", () => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      const picks = pickRandomSuggestions(lang, 3)
      expect(picks).toHaveLength(3)
      expect(new Set(picks).size).toBe(3)
    }
  })
})
