// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  safeCalls: [],
  safeResult: null,
  hookCalls: [],
  hookResult: { url: null, isLoading: false, error: null },
}))

vi.mock("@/shared/utils/imageUtils", () => ({
  getSafeRasterImageUrl: (url, options) => {
    mocks.safeCalls.push({ url, options })
    return mocks.safeResult
  },
}))

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => {
    mocks.hookCalls.push(url)
    return mocks.hookResult
  },
}))

import ProtectedImage from "./ProtectedImage"

describe("ProtectedImage", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.safeCalls = []
    mocks.safeResult = null
    mocks.hookCalls = []
    mocks.hookResult = { url: null, isLoading: false, error: null }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders the authenticated hook result for a safe relative URL", () => {
    mocks.safeResult = "/api/media/recordings/42"
    mocks.hookResult = {
      url: "blob:https://app.test/1",
      isLoading: false,
      error: null,
    }

    act(() => {
      root.render(
        <ProtectedImage
          src="/api/media/recordings/42"
          alt="Lesson"
          className="rounded"
        />,
      )
    })

    expect(mocks.hookCalls).toEqual(["/api/media/recordings/42"])
    const img = container.querySelector("img")
    expect(img).not.toBeNull()
    expect(img.getAttribute("src")).toBe("blob:https://app.test/1")
    expect(img.getAttribute("alt")).toBe("Lesson")
    expect(img.className).toBe("rounded")
    expect(img.getAttribute("loading")).toBe("lazy")
  })

  it("renders the fallback and never an <img> for unsafe sources", () => {
    mocks.safeResult = null

    for (const unsafe of [
      "javascript:alert(1)",
      "//evil.example/api/media/42",
      "/\\evil.example/api/media/42",
    ]) {
      act(() => {
        root.render(
          <ProtectedImage
            src={unsafe}
            alt="Unsafe"
            fallback={<span data-testid="fallback">no image</span>}
          />,
        )
      })

      expect(container.querySelector("img")).toBeNull()
      expect(container.querySelector('[data-testid="fallback"]')).not.toBeNull()
      expect(mocks.safeCalls.at(-1).url).toBe(unsafe)
    }
  })

  it("renders nothing when the source is unsafe and no fallback is provided", () => {
    mocks.safeResult = null

    act(() => {
      root.render(<ProtectedImage src="javascript:alert(1)" alt="Unsafe" />)
    })

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toBe("")
  })

  it("forwards allowBlob to getSafeRasterImageUrl", () => {
    mocks.safeResult = "blob:https://app.test/1"
    mocks.hookResult = {
      url: "blob:https://app.test/1",
      isLoading: false,
      error: null,
    }

    act(() => {
      root.render(
        <ProtectedImage
          src="blob:https://app.test/1"
          alt="Preview"
          allowBlob
        />,
      )
    })

    expect(mocks.safeCalls).toEqual([
      { url: "blob:https://app.test/1", options: { allowBlob: true } },
    ])
  })

  it("calls onError once and swaps to the fallback when the image fails", () => {
    mocks.safeResult = "/api/media/recordings/42"
    mocks.hookResult = {
      url: "blob:https://app.test/1",
      isLoading: false,
      error: null,
    }
    const onError = vi.fn()

    act(() => {
      root.render(
        <ProtectedImage
          src="/api/media/recordings/42"
          alt="Lesson"
          onError={onError}
          fallback={<span data-testid="fallback">failed</span>}
        />,
      )
    })

    const img = container.querySelector("img")
    expect(img).not.toBeNull()

    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    act(() => {
      img.dispatchEvent(new Event("error"))
    })

    expect(onError).toHaveBeenCalledTimes(1)
    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector('[data-testid="fallback"]')).not.toBeNull()
  })

  it("renders the fallback when the authenticated fetch failed", () => {
    mocks.safeResult = "/api/media/recordings/42"
    mocks.hookResult = {
      url: null,
      isLoading: false,
      error: new Error("Failed to fetch media (403)"),
    }

    act(() => {
      root.render(
        <ProtectedImage
          src="/api/media/recordings/42"
          alt="Lesson"
          fallback={<span data-testid="fallback">unavailable</span>}
        />,
      )
    })

    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector('[data-testid="fallback"]')).not.toBeNull()
  })

  it("keeps an <img> without a src when the fetch failed and there is no fallback", () => {
    mocks.safeResult = "/api/media/recordings/42"
    mocks.hookResult = {
      url: null,
      isLoading: false,
      error: new Error("Failed to fetch media (403)"),
    }

    act(() => {
      root.render(<ProtectedImage src="/api/media/recordings/42" alt="Lesson" />)
    })

    const img = container.querySelector("img")
    expect(img).not.toBeNull()
    expect(img.hasAttribute("src")).toBe(false)
    expect(img.getAttribute("alt")).toBe("Lesson")
  })

  it("spreads extra img props", () => {
    mocks.safeResult = "https://cdn.example.com/a.png"
    mocks.hookResult = {
      url: "https://cdn.example.com/a.png",
      isLoading: false,
      error: null,
    }

    act(() => {
      root.render(
        <ProtectedImage
          src="https://cdn.example.com/a.png"
          alt="Avatar"
          data-testid="protected-image"
          width="64"
          height="64"
        />,
      )
    })

    const img = container.querySelector('[data-testid="protected-image"]')
    expect(img).not.toBeNull()
    expect(img.getAttribute("width")).toBe("64")
    expect(img.getAttribute("height")).toBe("64")
  })
})
