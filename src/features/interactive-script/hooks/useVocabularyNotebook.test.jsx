// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { useVocabularyNotebook } from "./useVocabularyNotebook"

// Sổ dùng chung nguồn với Ngân hà: danh sách từ + trạng thái học (aState).
const state = {
  galaxy: { status: "ready", words: [], clusters: [] },
  lastArgs: null,
}

vi.mock("@/features/vocabulary-galaxy/hooks/useGalaxyWords", () => ({
  useGalaxyWords: (args) => {
    state.lastArgs = args
    return state.galaxy
  },
}))

const notebookRef = { current: null }

const Probe = () => {
  const value = useVocabularyNotebook()
  useEffect(() => {
    notebookRef.current = value
  })
  return null
}

let root = null
let container = null

const mount = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<Probe />)
  })
}

const unmount = () => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
}

const galaxyWord = (n, aState, extra = {}) => ({
  id: `sv-w${n}`,
  slug: `w${n}`,
  word: `word-${n}`,
  meaning: `meaning-${n}`,
  clusterId: n % 2 ? "odd" : "even",
  aState,
  reviewedAt: new Date(2026, 0, n).toISOString(),
  ...extra,
})

const clusters = [
  { id: "odd", label: "Odd topic" },
  { id: "even", label: "Even topic" },
]

beforeEach(() => {
  unmount()
  state.galaxy = {
    status: "ready",
    words: Array.from({ length: 10 }, (_, i) => galaxyWord(i + 1, 1)),
    clusters,
  }
  notebookRef.current = null
  localStorage.setItem("communityLanguage", "en")
})

describe("useVocabularyNotebook: từ đã học trên Ngân hà", () => {
  it("lấy dữ liệu Ngân hà của cộng đồng hiện tại", () => {
    localStorage.setItem("communityLanguage", "zh")
    mount()

    expect(state.lastArgs).toEqual({ community: "zh" })
    expect(notebookRef.current.community).toBe("zh")
  })

  it("chỉ hiện từ có trạng thái khác Chưa học, kèm nhãn trạng thái", () => {
    state.galaxy.words = [
      galaxyWord(1, 0),
      galaxyWord(2, 1),
      galaxyWord(3, 2),
      galaxyWord(4, 3),
      galaxyWord(5, 0),
    ]
    mount()

    const byWord = Object.fromEntries(
      notebookRef.current.allWords.map((w) => [w.word, w.learnState]),
    )
    expect(byWord).toEqual({ "word-2": 1, "word-3": 2, "word-4": 3 })
    expect(notebookRef.current.allWordsCount).toBe(3)
  })

  it("dùng cụm từ (topic) làm bộ lọc kịch bản", () => {
    mount()

    expect(notebookRef.current.availableScripts).toEqual(
      expect.arrayContaining([
        { id: "odd", name: "Odd topic", count: 5 },
        { id: "even", name: "Even topic", count: 5 },
      ]),
    )
    act(() => notebookRef.current.setScriptFilter("odd"))
    expect(notebookRef.current.filteredWords.every((w) => w.scriptName === "Odd topic")).toBe(true)
    expect(notebookRef.current.filteredWords).toHaveLength(5)
  })

  it("đang tải khi Ngân hà đang tải", () => {
    state.galaxy = { status: "loading", words: [], clusters: [] }
    mount()

    expect(notebookRef.current.isFetching).toBe(true)
    expect(notebookRef.current.allWordsCount).toBe(0)
  })
})

describe("useVocabularyNotebook: sắp xếp và phân trang", () => {
  it("sắp xếp theo độ dài từ khi sortBy='length'", () => {
    state.galaxy.words = [
      galaxyWord(1, 1, { word: "cat" }),
      galaxyWord(2, 1, { word: "elephant" }),
      galaxyWord(3, 1, { word: "dog" }),
    ]
    mount()

    act(() => notebookRef.current.setSortBy("length"))

    expect(notebookRef.current.words.map((w) => w.word)).toEqual(["cat", "dog", "elephant"])
  })

  it("mới nhất theo lần ôn gần nhất", () => {
    mount()

    expect(notebookRef.current.words[0].word).toBe("word-10")
  })

  it("về trang 1 khi đổi ô tìm kiếm", () => {
    mount()

    act(() => notebookRef.current.setCurrentPage(2))
    expect(notebookRef.current.currentPage).toBe(2)

    act(() => notebookRef.current.setSearchQuery("word-1"))
    expect(notebookRef.current.currentPage).toBe(1)
  })
})
