import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getReelLanguageCommunity } from "./createReelUtils"

describe("getReelLanguageCommunity", () => {
  const values = new Map()

  beforeEach(() => {
    values.clear()
    vi.stubGlobal("localStorage", {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
      clear: () => values.clear(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("uses the language in a community route", () => {
    localStorage.setItem("communityLanguage", "en")

    expect(getReelLanguageCommunity("/vi/cat-speak/reels")).toBe("Vietnamese")
  })

  it("uses the saved community for the unprefixed personal reels workspace", () => {
    localStorage.setItem("communityLanguage", "ja")

    expect(getReelLanguageCommunity("/workspace/reels")).toBe("Japanese")
  })

  it("uses the default community when no language is selected", () => {
    localStorage.removeItem("communityLanguage")

    expect(getReelLanguageCommunity("/workspace/reels")).toBe("Chinese")
  })
})
