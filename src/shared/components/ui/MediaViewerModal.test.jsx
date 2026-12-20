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
      if (mocks.authResult.isLoading) {
        return { url: null, isLoading: true, error: null }
      }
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

  it("shows loading spinner and suppresses img while authenticated image is fetching", () => {
    mocks.authResult = { url: null, isLoading: true, error: null }

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/post/1/media/2",
            fileName: "att.jpeg",
          }}
          onClose={vi.fn()}
        />,
      )
    })

    expect(document.body.querySelector('[role="status"]')).toBeTruthy()
    expect(document.body.querySelector("img")).toBeNull()
    expect(document.body.querySelector("video")).toBeNull()
  })

  it("keeps loading spinner visible with hidden img until load event fires", () => {
    mocks.authResult = { url: "blob:http://localhost/abc", isLoading: false, error: null }

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/post/1/media/2",
            fileName: "att.jpeg",
          }}
          onClose={vi.fn()}
        />,
      )
    })

    const img = document.body.querySelector("img")
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toBe("blob:http://localhost/abc")
    expect(img.className).toContain("opacity-0")
    expect(document.body.querySelector('[role="status"]')).toBeTruthy()

    act(() => {
      img.dispatchEvent(new Event("load"))
    })

    expect(document.body.querySelector('[role="status"]')).toBeNull()
    expect(img.className).toContain("opacity-100")
  })

  it("shows loading spinner while protected video is fetching and mounts video once resolved", () => {
    mocks.authResult = { url: null, isLoading: true, error: null }

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/post/1/media/3",
            mediaType: "Video",
            fileName: "clip.mp4",
          }}
          onClose={vi.fn()}
        />,
      )
    })

    expect(document.body.querySelector('[role="status"]')).toBeTruthy()
    expect(document.body.querySelector("video")).toBeNull()

    mocks.authResult = { url: "blob:http://localhost/vid", isLoading: false, error: null }

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/post/1/media/3",
            mediaType: "Video",
            fileName: "clip.mp4",
          }}
          onClose={vi.fn()}
        />,
      )
    })

    expect(document.body.querySelector('[role="status"]')).toBeNull()
    const video = document.body.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("src")).toBe("blob:http://localhost/vid")
  })

  it("hides loading spinner and shows ImageOff fallback when auth media fetch errors", () => {
    mocks.authResult = {
      url: null,
      isLoading: false,
      error: new Error("Failed to fetch media (403)"),
    }

    act(() => {
      root.render(
        <MediaViewerModal
          media={{
            mediaUrl: "/api/post/1/media/4",
            fileName: "private.jpeg",
          }}
          onClose={vi.fn()}
        />,
      )
    })

    expect(document.body.querySelector('[role="status"]')).toBeNull()
    expect(document.body.querySelector("img")).toBeNull()
    expect(document.body.textContent).toContain("private.jpeg")
  })
})
