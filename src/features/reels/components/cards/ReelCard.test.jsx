// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ReelCard from "./ReelCard"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTimeAgo: () => "just now" }),
}))

const reel = {
  id: 1,
  title: "Reel title",
  videoUrl: "https://cdn.example.com/reel.mp4",
  thumbnailUrl: "",
  views: 1,
  likes: 2,
  tags: [],
  author: { name: "Author", avatarUrl: "" },
}

describe("ReelCard media fallback", () => {
  it("renders a muted video frame preview when a thumbnail is missing", () => {
    const html = renderToStaticMarkup(<ReelCard reel={reel} onSelect={() => {}} />)

    expect(html).toContain("https://cdn.example.com/reel.mp4#t=0.1")
    expect(html).toContain("aspect-[3/4]")
    expect(html).toContain("muted")
  })

  it("falls back to the video preview when the thumbnail fails to load", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <ReelCard
          reel={{ ...reel, thumbnailUrl: "https://cdn.example.com/broken.jpg" }}
          onSelect={() => {}}
        />,
      )
    })

    const image = container.querySelector("img")
    expect(image).not.toBeNull()
    act(() => {
      image.dispatchEvent(new Event("error", { bubbles: true }))
    })

    expect(container.innerHTML).toContain("#t=0.1")

    act(() => root.unmount())
    container.remove()
  })
})
