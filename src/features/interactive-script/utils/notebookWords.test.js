import { describe, expect, it } from "vitest"
import { dedupeWords, learnedNotebookWords } from "./notebookWords"

describe("notebookWords", () => {
  it("bỏ bản trùng (cùng từ + loại từ), cùng từ khác loại từ thì giữ riêng", () => {
    const words = [
      { id: 1, word: "light", partOfSpeech: "noun" },
      { id: 2, word: "Light", partOfSpeech: "noun" },
      { id: 3, word: "light", partOfSpeech: "adjective" },
      { id: 4, word: "cat", type: "noun" },
    ]
    expect(dedupeWords(words).map((w) => w.id)).toEqual([1, 3, 4])
  })

  it("chỉ lấy từ đã học trên Ngân hà và đổi sang dạng thẻ của Sổ", () => {
    const galaxyWords = [
      { id: "sv-library", slug: "library", word: "library", meaning: "thư viện", reading: "/ˈlaɪbrəri/", partOfSpeech: "n.", clusterId: "education", aState: 1 },
      { id: "sv-apple", slug: "apple", word: "apple", clusterId: "food", aState: 0 },
      { id: "sv-brave", slug: "brave", word: "brave", clusterId: "mind", aState: 3 },
    ]
    const clusters = [
      { id: "education", label: "Education" },
      { id: "mind", label: "Mind" },
    ]
    const words = learnedNotebookWords(galaxyWords, clusters, "en")

    expect(words.map((w) => w.word)).toEqual(["library", "brave"])
    expect(words[0]).toEqual({
      id: "sv-library",
      slug: "library",
      word: "library",
      meaning: "thư viện",
      partOfSpeech: "n.",
      phonetic: "/ˈlaɪbrəri/",
      scriptId: "education",
      scriptName: "Education",
      sourceLanguage: "English",
      learnState: 1,
      createdAt: null,
    })
    expect(words[1].learnState).toBe(3)
  })
})
