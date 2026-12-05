// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      chat: {
        seenBy: "Seen by {{name}}",
        seenByMultiple: "Seen by {{names}}",
        sent: "Sent",
      },
    },
  }),
}))

import ChatBubbleReadStatus from "./ChatBubbleReadStatus"

describe("ChatBubbleReadStatus avatar fallback (C9a-05)", () => {
  let container
  let root

  const renderStatus = (readers) => {
    act(() => {
      root.render(
        <ChatBubbleReadStatus
          readers={readers}
          isOwn
          isLastMessageInChat
        />,
      )
    })
  }

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("renders a high-contrast initial when the reader has no avatar", () => {
    renderStatus([{ id: 1, name: "An", avatar: "" }])

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("A")
    expect(container.querySelector('[title="Seen by An"]')).toBeTruthy()

    const fallback = container.querySelector('[title="Seen by An"] > div')
    expect(fallback.className).toContain("!bg-")
    expect(fallback.className).toContain("!text-")
  })

  it("renders a high-contrast initial for a blank avatar URL", () => {
    renderStatus([{ id: 2, name: "Bình", avatar: "   " }])

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("B")
  })

  it("uses avatarUrl from realtime reader payloads", () => {
    renderStatus([
      {
        accountId: 3,
        name: "Chi",
        avatarUrl: "https://cdn.example.com/chi.png",
      },
    ])

    const img = container.querySelector("img")
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/chi.png")
  })

  it("falls back to initials when the avatar image fails to load", () => {
    renderStatus([
      {
        id: 4,
        name: "Dung",
        avatar: "https://cdn.example.com/dung.png",
      },
    ])

    const img = container.querySelector("img")
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/dung.png")

    act(() => {
      img.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("D")
    expect(container.querySelector('[title="Seen by Dung"]')).toBeTruthy()
  })

  it("rejects an unsafe avatar URL and keeps the initials fallback", () => {
    renderStatus([
      { id: 5, name: "Em", avatar: "javascript:alert(1)" },
    ])

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("E")
  })

  it("shows the extra-reader count", () => {
    renderStatus(
      Array.from({ length: 6 }, (_, index) => ({
        id: index + 1,
        name: "Reader " + (index + 1),
      })),
    )

    expect(container.textContent).toContain("+2")
  })
})
