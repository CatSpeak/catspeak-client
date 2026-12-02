// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      courses: {
        lectureHall: {
          curriculum: { openLink: "Open" },
          postDetail: { noTitle: "Untitled", back: "Back" },
          linkPage: { videoTitle: "Video", openInNewTab: "Open" },
        },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (value) => String(value) }),
}))

import LinkDetailView from "./LinkDetailView"

describe("LinkDetailView CS-21", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderWith = async (meta) => {
    await act(async () => {
      root.render(
        React.createElement(LinkDetailView, {
          itemData: { title: "Lesson", meta, description: "" },
          onBack: () => {},
        }),
      )
    })
  }

  it("never renders a javascript href or YouTube iframe from an unsafe link", async () => {
    await renderWith("javascript:alert('youtube.com/watch?v=abcdefghijk')")

    expect(container.querySelector('a[href^="javascript"]')).toBeNull()
    expect(container.querySelector("iframe")).toBeNull()
  })

  it("renders a safe external link without turning it into an embed", async () => {
    await renderWith("https://example.com/lesson")

    expect(container.querySelector("iframe")).toBeNull()
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"))
    expect(hrefs).toContain("https://example.com/lesson")
  })
})
