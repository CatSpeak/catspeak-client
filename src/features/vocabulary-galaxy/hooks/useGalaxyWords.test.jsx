// @vitest-environment happy-dom
/**
 * Ngân hà chia theo cộng đồng: mỗi cộng đồng chỉ gọi đúng nguồn của nó.
 * Dùng store và baseApi thật, fetch trả về đúng shape của API.
 */
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import { baseApi } from "@/store/api/baseApi"
import { useGalaxyWords } from "./useGalaxyWords"

vi.mock("@/shared/utils/healthCheck", () => ({
  checkIsServerHealthy: vi.fn(async () => true),
}))

vi.mock("@/shared/utils/networkStatus", () => ({
  isBrowserOffline: vi.fn(() => false),
}))

// Kho Word Atlas bật, API gọn BE-05 tắt (giống mặc định khi chạy dev).
vi.mock("@/shared/config/featureFlags", () => ({
  FEATURES: { galaxySystemVocab: true, galaxyApi: false },
}))

const jsonResponse = (body) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })

// Trạng thái học của user (PostgreSQL); đặt false để giả lập API trạng thái lỗi.
let vocabStateOk = true

const fetchMock = vi.fn(async (input) => {
  const url = new URL(
    typeof input === "string" ? input : input.url,
    "http://localhost",
  )
  if (url.pathname.endsWith("/v1/system-vocabulary")) {
    return jsonResponse({
      items: [
        { id: 1, word: "apple", reading: "/ˈæp.əl/", level: "A1", topic: "food" },
        { id: 2, word: "travel", level: "A2", topic: "travel" },
      ],
      totalCount: 2,
      limit: 200,
      nextCursor: null,
      hasMore: false,
    })
  }
  if (url.pathname.endsWith("/vocabulary-state/all")) {
    if (!vocabStateOk) return new Response("boom", { status: 500 })
    return jsonResponse({
      items: [{ sourceWordKey: "1", state: 1, stability: 0.4, reps: 1 }],
      totalCount: 1,
      take: 500,
      skip: 0,
      hasMore: false,
    })
  }
  if (url.pathname.endsWith("/v1/flashcards/decks")) {
    return jsonResponse([
      { id: "food", name: "Ẩm thực", category: "topic", total_cards: 1 },
    ])
  }
  if (url.pathname.endsWith("/v1/flashcards/decks/food/cards")) {
    return jsonResponse({
      items: [{ card_id: 9, word: "米饭", pinyin: "mǐfàn", meaning_vi: "cơm" }],
      next_cursor: null,
    })
  }
  return new Response("not found", { status: 404 })
})

const requestedPaths = () =>
  fetchMock.mock.calls.map(([input]) => {
    const url = new URL(
      typeof input === "string" ? input : input.url,
      "http://localhost",
    )
    return `${url.pathname}${url.search}`
  })

beforeEach(() => {
  vocabStateOk = true
  fetchMock.mockClear()
  vi.stubGlobal("fetch", fetchMock)
  store.dispatch(baseApi.util.resetApiState())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const renderGalaxy = async (community) => {
  const latest = { current: null }
  const Probe = () => {
    const value = useGalaxyWords({ community })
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
  for (let i = 0; i < 30 && latest.current?.status === "loading"; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
    })
  }
  act(() => root.unmount())
  container.remove()
  return latest.current
}

describe("useGalaxyWords chia theo cộng đồng", () => {
  it("cộng đồng en: chỉ đọc kho Word Atlas, có lang=en", async () => {
    const result = await renderGalaxy("en")

    expect(result.status).toBe("ready")
    expect(result.words.map((w) => w.word)).toEqual(["apple", "travel"])
    const paths = requestedPaths()
    expect(paths.some((p) => p.includes("/v1/system-vocabulary") && p.includes("lang=en"))).toBe(true)
    expect(paths.some((p) => p.includes("/v1/flashcards"))).toBe(false)
  })

  it("cộng đồng en: ghép trạng thái học từ vocabulary-state theo slug", async () => {
    const result = await renderGalaxy("en")

    expect(result.words.map((w) => w.aState)).toEqual([1, 0])
    expect(
      requestedPaths().some((p) => p.includes("/vocabulary-state/all") && p.includes("source=system")),
    ).toBe(true)
  })

  it("cộng đồng en: API trạng thái lỗi thì vẫn hiện Galaxy, mọi từ Chưa học", async () => {
    vocabStateOk = false
    const result = await renderGalaxy("en")

    expect(result.status).toBe("ready")
    expect(result.words.map((w) => w.aState)).toEqual([0, 0])
  })

  it("cộng đồng zh: chỉ đọc thẻ Gia sư AI, không lấy Word Atlas tiếng Anh", async () => {
    const result = await renderGalaxy("zh")

    expect(result.status).toBe("ready")
    expect(result.words.map((w) => w.word)).toEqual(["米饭"])
    expect(requestedPaths().some((p) => p.includes("/v1/system-vocabulary"))).toBe(false)
    expect(requestedPaths().some((p) => p.includes("/vocabulary-state"))).toBe(false)
  })

  it.each(["ja", "vi"])("cộng đồng %s: chưa có nguồn, không gọi API", async (community) => {
    const result = await renderGalaxy(community)

    expect(result.status).toBe("unsupported")
    expect(result.words).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
