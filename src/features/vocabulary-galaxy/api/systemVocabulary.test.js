import { describe, expect, it } from "vitest"
import { mapSystemVocabulary } from "./systemVocabulary"

const item = (over = {}) => ({
  id: 1,
  word: "library",
  reading: "/ˈlaɪbrəri/",
  partOfSpeech: "n.",
  level: "A1",
  topic: "education",
  meaningVi: "",
  exampleSentence: "I borrowed three books from the library.",
  exampleSentenceVi: "我从图书馆借了三本书。",
  ...over,
})

describe("mapSystemVocabulary", () => {
  it("maps one API item to a Galaxy word", () => {
    const { words } = mapSystemVocabulary([item()])
    expect(words[0]).toEqual({
      id: "sv-1",
      slug: 1,
      word: "library",
      pinyin: "/ˈlaɪbrəri/ · n. · A1",
      reading: "/ˈlaɪbrəri/",
      partOfSpeech: "n.",
      meaning: "I borrowed three books from the library.",
      clusterId: "education",
      aState: 0,
      reviewedAt: null,
    })
  })

  it("prefers meaningVi and never uses the Chinese exampleSentenceVi", () => {
    expect(mapSystemVocabulary([item({ meaningVi: "thư viện" })]).words[0].meaning).toBe("thư viện")
    expect(mapSystemVocabulary([item({ exampleSentence: "" })]).words[0].meaning).toBe("")
  })

  it("builds one sorted cluster per topic and buckets missing topics", () => {
    const { clusters, words } = mapSystemVocabulary([
      item({ id: 1, topic: "travel" }),
      item({ id: 2, topic: "arts" }),
      item({ id: 3, topic: "travel" }),
      item({ id: 4, topic: "" }),
    ])
    expect(clusters).toEqual([
      { id: "arts", label: "Arts" },
      { id: "other", label: "Other" },
      { id: "travel", label: "Travel" },
    ])
    expect(words[3].clusterId).toBe("other")
  })

  it("merges the user's learning state by slug (item.id === state.sourceWordKey)", () => {
    const items = [
      item({ id: "library" }),
      item({ id: "o-clock" }),
      item({ id: "resilient" }),
      item({ id: "ephemeral" }),
      item({ id: "fresh" }),
    ]
    const states = [
      { sourceWordKey: "library", state: 1, stability: 0.5, reps: 1 }, // Learning
      { sourceWordKey: "O-Clock", state: 2, stability: 4, reps: 3 }, // Review, khác hoa thường
      { sourceWordKey: "resilient", state: 2, stability: 30, reps: 6 }, // Review lâu -> nhớ lâu dài
      { sourceWordKey: "ephemeral", state: 3, stability: 1, reps: 4 }, // Relearning
    ]
    const { words } = mapSystemVocabulary(items, states)
    expect(words.map((w) => w.aState)).toEqual([1, 2, 3, 1, 0])
    expect(words[1].slug).toBe("o-clock")
  })

  it("handles an empty page", () => {
    expect(mapSystemVocabulary([])).toEqual({ words: [], clusters: [] })
  })
})
