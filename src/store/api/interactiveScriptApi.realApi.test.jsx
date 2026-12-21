// @vitest-environment happy-dom
/**
 * Sổ từ vựng với API thật (không dùng mock): fetch trả về đúng JSON mà backend
 * gửi cho GET /api/interactive-vocabulary (PagedResult<VocabularyDto>, camelCase),
 * rồi đi qua store, baseApi và useVocabularyNotebook như khi chạy thật.
 */
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "../index"
import { interactiveScriptApi } from "./interactiveScriptApi"
import { useVocabularyNotebook } from "@/features/interactive-script/hooks/useVocabularyNotebook"

vi.mock("@/shared/utils/healthCheck", () => ({
  checkIsServerHealthy: vi.fn(async () => true),
}))

vi.mock("@/shared/utils/networkStatus", () => ({
  isBrowserOffline: vi.fn(() => false),
}))

// One VocabularyDto as the backend serializes it.
const dto = (id, word, sourceLanguage) => ({
  id,
  scriptId: 7,
  word,
  meaning: `nghĩa ${id}`,
  exampleSentence: null,
  teacherNote: null,
  partOfSpeech: "noun",
  sourceLanguage,
  phonetic: null,
  audioUrl: null,
  relatedWords: [],
  createdAt: `2026-12-0${id}T08:00:00Z`,
  scriptName: "Ordering coffee",
})

// The saved notebook, split over pages the way the server pages it.
const API_PAGES = [
  [dto(1, "猫", "Chinese"), dto(2, "cat", "English")],
  [dto(3, "狗", "zh"), dto(4, "犬", "Japanese")],
  [dto(5, "old word", "")],
]
const TOTAL = API_PAGES.flat().length

const jsonResponse = (body) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })

const fetchMock = vi.fn(async (input) => {
  const url = new URL(typeof input === "string" ? input : input.url, "http://localhost")
  if (!url.pathname.endsWith("/interactive-vocabulary")) {
    return new Response("not found", { status: 404 })
  }
  const pageNumber = Number(url.searchParams.get("PageNumber") || 1)
  const pageSize = Number(url.searchParams.get("PageSize") || 10)
  return jsonResponse({
    items: API_PAGES[pageNumber - 1] ?? [],
    pagination: {
      currentPage: pageNumber,
      pageSize,
      totalPages: API_PAGES.length,
      totalCount: TOTAL,
      hasPreviousPage: pageNumber > 1,
      hasNextPage: pageNumber < API_PAGES.length,
    },
  })
})

const vocabularyRequests = () =>
  fetchMock.mock.calls
    .map(([input]) => new URL(typeof input === "string" ? input : input.url, "http://localhost"))
    .filter((url) => url.pathname.endsWith("/interactive-vocabulary"))

let warnSpy

beforeEach(() => {
  localStorage.clear()
  fetchMock.mockClear()
  vi.stubGlobal("fetch", fetchMock)
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
  store.dispatch(interactiveScriptApi.util.resetApiState())
})

afterEach(() => {
  vi.unstubAllGlobals()
  warnSpy.mockRestore()
})

const usedMock = () =>
  warnSpy.mock.calls.some(([message]) => String(message).includes("[vocabulary-notebook]"))

describe("Sổ từ vựng với dữ liệu từ API (không mock)", () => {
  it("lấy đủ mọi trang từ API và không dùng dữ liệu giả", async () => {
    const result = await store.dispatch(
      interactiveScriptApi.endpoints.getVocabularies.initiate(),
    )

    expect(result.error).toBeUndefined()
    expect(result.data.items.map((word) => word.id)).toEqual([1, 2, 3, 4, 5])
    expect(result.data.totalCount).toBe(TOTAL)
    expect(
      vocabularyRequests().map((url) => [
        url.searchParams.get("PageNumber"),
        url.searchParams.get("PageSize"),
      ]),
    ).toEqual([
      ["1", "100"],
      ["2", "100"],
      ["3", "100"],
    ])
    expect(usedMock()).toBe(false)
  })

  it("useVocabularyNotebook chỉ hiện từ của cộng đồng đang chọn", async () => {
    localStorage.setItem("communityLanguage", "zh")
    const latest = { current: null }
    const Probe = () => {
      const value = useVocabularyNotebook()
      useEffect(() => {
        latest.current = value
      })
      return null
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <Provider store={store}>
          <Probe />
        </Provider>,
      )
    })
    // Wait for the paged requests to resolve and the hook to re-render.
    for (let i = 0; i < 20 && latest.current?.isFetching !== false; i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }

    const ids = latest.current.allWords.map((word) => word.id).sort()
    // "Chinese" và "zh" thuộc cộng đồng zh; từ không rõ ngôn ngữ hiện ở mọi cộng đồng.
    expect(ids).toEqual([1, 3, 5])
    expect(latest.current.allWordsCount).toBe(3)
    expect(latest.current.otherCommunitiesCount).toBe(2)
    expect(usedMock()).toBe(false)

    act(() => root.unmount())
    container.remove()
  })
})
