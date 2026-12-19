// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  triggerSearch: vi.fn(),
}))

vi.mock("@/store/api/mediaApi", () => ({
  useLazySearchMediaQuery: () => [harness.triggerSearch],
  useGetMediaStatusQuery: () => ({ data: { status: "stopped" } }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      // RC-12: `close` lives at the root of common.js, not under `t.common`.
      close: "Close",
      common: { close: "Legacy common close" },
      rooms: {
        videoCall: {
          watchTogether: {
            title: "Watch together",
            searchLabel: "Search",
            searchPlaceholder: "Search",
            searchButton: "Search",
            searching: "Searching",
            searchResults: "Results",
            loadMoreResults: "Load more",
            loadingMore: "Loading",
            noResults: "No results",
            searchError: "Search failed",
          },
        },
      },
    },
  }),
}))

import WatchTogetherPanel from "./WatchTogetherPanel"

const result = (videoId) => ({
  videoId,
  title: `Video ${videoId}`,
  channelTitle: "Channel",
  thumbnailUrl: "https://i.ytimg.com/vi/x/hqdefault.jpg",
  watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
  duration: "1:00",
  durationSeconds: 60,
})

const renderPanel = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <WatchTogetherPanel
        open
        onClose={vi.fn()}
        sessionId={10}
        isHost
        isStarting={false}
        isStopping={false}
        onStart={vi.fn()}
        onStop={vi.fn()}
        {...props}
      />,
    )
  })
  return { container, root }
}

const typeIntoInput = async (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

const submitForm = async (container) => {
  const form = container.querySelector("form")
  await act(async () => {
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    )
  })
}

let mounted = null

beforeEach(() => {
  harness.triggerSearch.mockReset()
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("WatchTogetherPanel search pagination", () => {
  it("pages with the last searched query even after the input is edited", async () => {
    const responses = [
      { items: [result("a")], nextPageToken: "next-1" },
      { items: [result("a"), result("b")], nextPageToken: null },
    ]
    harness.triggerSearch.mockImplementation(() => ({
      unwrap: () => Promise.resolve(responses.shift()),
    }))

    mounted = await renderPanel()
    const input = mounted.container.querySelector("input")

    await typeIntoInput(input, "first query")
    await submitForm(mounted.container)

    await typeIntoInput(input, "edited query")
    const loadMore = [...mounted.container.querySelectorAll("button")].find(
      (node) => node.textContent.includes("Load more"),
    )
    await act(async () => loadMore.click())

    expect(harness.triggerSearch).toHaveBeenCalledTimes(2)
    expect(harness.triggerSearch.mock.calls[0][0]).toMatchObject({
      q: "first query",
      pageToken: undefined,
    })
    expect(harness.triggerSearch.mock.calls[1][0]).toMatchObject({
      q: "first query",
      pageToken: "next-1",
    })

    const titles = [...mounted.container.querySelectorAll("button")]
      .map((node) => node.textContent.trim())
      .filter((text) => /Video [ab]/.test(text))
    expect(titles).toHaveLength(2)
    expect(mounted.container.textContent).toContain("Video a")
    expect(mounted.container.textContent).toContain("Video b")
  })
})

describe("WatchTogetherPanel drawer accessibility", () => {
  it("marks the drawer as a modal dialog and closes on Escape", async () => {
    const onClose = vi.fn()
    mounted = await renderPanel({ onClose })

    const dialog = mounted.container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute("aria-modal")).toBe("true")

    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      )
    })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("labels the close button from the root t.close key", async () => {
    mounted = await renderPanel()

    const dialog = mounted.container.querySelector('[role="dialog"]')
    const closeButton = dialog.querySelector('button[aria-label="Close"]')

    expect(closeButton).not.toBeNull()
    expect(closeButton.getAttribute("title")).toBe("Close")
    expect(mounted.container.innerHTML).not.toContain("Legacy common close")
  })
})
