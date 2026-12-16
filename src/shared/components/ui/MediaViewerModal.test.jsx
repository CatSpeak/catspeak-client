// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import MediaViewerModal from "./MediaViewerModal"

const mocks = vi.hoisted(() => ({
  authResult: { url: null, isLoading: false, error: null },
  lastAuthArg: null,
}))

vi.mock("@/shared/hooks/useScrollLock", () => ({ default: vi.fn() }))

vi.mock("@/shared/utils/authenticatedMedia", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useAuthenticatedMediaUrl: (url) => {
      mocks.lastAuthArg = url
      if (!url) return { url: null, isLoading: false, error: null }
      if (mocks.authResult.error) {
        return { url: null, isLoading: false, error: mocks.authResult.error }
      }
      return { url: mocks.authResult.url || url, isLoading: false, error: null }
    },
  }
})

describe("MediaViewerModal URL sanitization & fallback", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.authResult = { url: null, isLoading: false, error: null }
    mocks.lastAuthArg = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("blocks unsafe media URLs (javascript:, data:image/svg+xml, //evil, cross-origin blob) before rendering", () => {
    for (const bad of [
      "javascript:alert(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "//evil.example/x.png",
      "/\\evil.example/x.png",
      "blob:https://evil.example/123",
    ]) {
      act(() => {
        root.render(<MediaViewerModal media={bad} onClose={vi.fn()} />)
      })
      expect(document.body.querySelector("img")).toBeNull()
      expect(document.body.querySelector("video")).toBeNull()
    }
  })

  it("blocks unsafe video URLs too", () => {
    act(() => {
      root.render(
        <MediaViewerModal
          media={{ mediaUrl: "javascript:alert(1)", mediaType: "Video" }}
          onClose={vi.fn()}
        />,
      )
    })
    expect(document.body.querySelector("video")).toBeNull()
  })

  it("renders safe image, falls back to ImageOff UI on error, and resets when media changes", () => {
    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "https://cdn.example.com/a.png",
            fileName: "slide-1.png",
          }}
          onClose={vi.fn()}
        />,
      )
    })
    const img1 = document.body.querySelector("img")
    expect(img1).toBeTruthy()
    expect(img1.getAttribute("src")).toBe("https://cdn.example.com/a.png")

    act(() => {
      img1.dispatchEvent(new Event("error"))
    })
    expect(document.body.querySelector("img")).toBeNull()
    expect(document.body.textContent).toContain("slide-1.png")

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "https://cdn.example.com/b.png",
            fileName: "slide-2.png",
          }}
          onClose={vi.fn()}
        />,
      )
    })
    const img2 = document.body.querySelector("img")
    expect(img2).toBeTruthy()
    expect(img2.getAttribute("src")).toBe("https://cdn.example.com/b.png")
  })

  it("bypasses useAuthenticatedMediaUrl when skipAuthFetch is true (ISS-68 public post lightbox)", () => {
    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/Post/267/media/253",
            fileName: "news.jpg",
          }}
          skipAuthFetch
          onClose={vi.fn()}
        />,
      )
    })

    expect(mocks.lastAuthArg).toBeNull()
    const img = document.body.querySelector("img")
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toContain("/Post/267/media/253")
  })
})
