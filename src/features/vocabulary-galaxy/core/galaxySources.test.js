import { describe, expect, it } from "vitest"
import {
  GALAXY_SOURCE,
  isFlashcardSource,
  resolveGalaxySource,
} from "./galaxySources"

const flags = (overrides = {}) => ({
  galaxySystemVocab: false,
  galaxyApi: false,
  ...overrides,
})

describe("resolveGalaxySource (chia Ngân hà theo cộng đồng)", () => {
  it("cộng đồng en đọc kho Word Atlas khi bật cờ", () => {
    expect(resolveGalaxySource("en", flags({ galaxySystemVocab: true }))).toBe(
      GALAXY_SOURCE.SYSTEM,
    )
  })

  it("cộng đồng en không có nguồn khi tắt cờ Word Atlas (không lấy thẻ tiếng Trung)", () => {
    expect(resolveGalaxySource("en", flags())).toBe(GALAXY_SOURCE.NONE)
  })

  it("cộng đồng zh luôn dùng thẻ Gia sư AI, kể cả khi bật Word Atlas", () => {
    expect(resolveGalaxySource("zh", flags({ galaxySystemVocab: true }))).toBe(
      GALAXY_SOURCE.DECKS,
    )
    expect(
      resolveGalaxySource(
        "zh",
        flags({ galaxySystemVocab: true, galaxyApi: true }),
      ),
    ).toBe(GALAXY_SOURCE.COMPACT)
  })

  it.each(["ja", "vi", undefined])("cộng đồng %s chưa có nguồn", (code) => {
    expect(
      resolveGalaxySource(code, flags({ galaxySystemVocab: true, galaxyApi: true })),
    ).toBe(GALAXY_SOURCE.NONE)
  })

  it("chỉ nguồn flashcard mới có thẻ đến hạn ôn", () => {
    expect(isFlashcardSource(GALAXY_SOURCE.DECKS)).toBe(true)
    expect(isFlashcardSource(GALAXY_SOURCE.COMPACT)).toBe(true)
    expect(isFlashcardSource(GALAXY_SOURCE.SYSTEM)).toBe(false)
    expect(isFlashcardSource(GALAXY_SOURCE.NONE)).toBe(false)
  })
})
