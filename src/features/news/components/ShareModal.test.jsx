// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ShareModal from "./ShareModal"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: { news: { newsDetail: { share: "Share", copy: "Copy" } } },
  }),
}))

// Render the modal body inline so the test does not depend on portals/framer.
vi.mock("@/shared/components/ui/Modal", async () => {
  const ReactModule = await vi.importActual("react")
  return {
    default: ({ open, children, footer }) =>
      open
        ? ReactModule.createElement("div", { "data-testid": "modal" }, children, footer)
        : null,
  }
})

const SHARE_URL = "https://catspeak.edu.vn/vi/cat-speak/news/hello?ver=123"

const preview = {
  title: "Hello CatSpeak",
  description: "A short description of the shared article.",
  imageUrl: "https://cdn.example.com/preview.jpg",
  domain: "catspeak.edu.vn",
}

describe("ShareModal", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
    vi.restoreAllMocks()
  })

  const render = (props) => {
    act(() => {
      root.render(
        <ShareModal
          open
          onClose={() => {}}
          shareUrl={SHARE_URL}
          {...props}
        />,
      )
    })
  }

  it("renders the link preview card with image, title, description and domain", () => {
    render({ preview })

    expect(container.textContent).toContain("Hello CatSpeak")
    expect(container.textContent).toContain(
      "A short description of the shared article.",
    )
    expect(container.textContent).toContain("catspeak.edu.vn")

    const image = container.querySelector("img")
    expect(image).toBeTruthy()
    expect(image.getAttribute("src")).toBe(preview.imageUrl)
    expect(image.getAttribute("loading")).toBe("lazy")
  })

  it("renders the read-only share URL input", () => {
    render({ preview })

    const input = container.querySelector("#share-url")
    expect(input).toBeTruthy()
    expect(input.value).toBe(SHARE_URL)
    expect(input.readOnly).toBe(true)
  })

  it("falls back to /og/news.jpg when the preview image fails to load", () => {
    render({ preview })

    const image = container.querySelector("img")
    act(() => {
      image.dispatchEvent(new Event("error", { bubbles: true }))
    })

    expect(container.querySelector("img").getAttribute("src")).toBe(
      "/og/news.jpg",
    )
  })

  it("opens a validated Facebook share URL in a new tab", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null)
    render({ preview })

    const facebookButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent.includes("Facebook"))
    expect(facebookButton).toBeTruthy()

    act(() => {
      facebookButton.click()
    })

    expect(openSpy).toHaveBeenCalledTimes(1)
    const [targetUrl, target, features] = openSpy.mock.calls[0]
    expect(targetUrl).toContain("https://www.facebook.com/sharer/sharer.php?u=")
    expect(targetUrl).toContain(encodeURIComponent(SHARE_URL))
    expect(target).toBe("_blank")
    expect(features).toBe("noopener,noreferrer")
  })

  it("opens a validated Zalo share URL in a new tab", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null)
    render({ preview })

    const zaloButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.includes("Zalo"),
    )
    expect(zaloButton).toBeTruthy()

    act(() => {
      zaloButton.click()
    })

    expect(openSpy).toHaveBeenCalledTimes(1)
    expect(openSpy.mock.calls[0][0]).toContain("https://zalo.me/share?u=")
    expect(openSpy.mock.calls[0][2]).toBe("noopener,noreferrer")
  })

  it("still renders the URL controls when no preview is provided", () => {
    render({ preview: null })

    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector("#share-url").value).toBe(SHARE_URL)
  })
})
