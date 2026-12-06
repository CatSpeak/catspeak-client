// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ReactReduxContext } from "react-redux"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import useSharePost from "./useSharePost"

const mocks = vi.hoisted(() => ({
  sharePost: vi.fn(),
}))

vi.mock("@/store/api/social/postsApi", () => ({
  useSharePostMutation: () => [mocks.sharePost, { isLoading: false }],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: {} }),
}))

let latest
const Probe = () => {
  // Test harness only: expose the hook result to the test body.
  // eslint-disable-next-line react-hooks/globals
  latest = useSharePost()
  return null
}

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      React.createElement(MemoryRouter, null, React.createElement(Probe)),
    )
  })
  return { container, root }
}

const basePost = {
  postId: 101,
  slug: "hello-world",
  title: "Hello world",
  excerpt: "<p>Xin chào <strong>CatSpeak</strong> &amp; friends</p>",
  languageCommunity: "Vietnamese",
  media: [{ mediaType: "Image", mediaUrl: "/api/Post/101/media/1" }],
}

describe("useSharePost", () => {
  let root
  let container

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.sharePost.mockReset()
    Object.defineProperty(navigator, "share", {
      configurable: true,
      writable: true,
      value: undefined,
    })
    ;({ container, root } = mount())
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("builds the canonical /{lang}/cat-speak/news/{slug} URL with a version param", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(mocks.sharePost).toHaveBeenCalledWith(101)
    expect(latest.shareUrl).toContain("/vi/cat-speak/news/hello-world")
    expect(latest.shareUrl).toContain("ver=")
    expect(latest.shareUrl).not.toContain("/global-news")
    expect(latest.shareUrl).not.toContain("/workspace/profile")
    expect(latest.isShareModalOpen).toBe(true)
  })

  it("builds the share preview from the post object", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(latest.sharePreview).toMatchObject({
      title: "Hello world",
      domain: window.location.hostname,
    })
    expect(latest.sharePreview.description).toBe(
      "Xin chào CatSpeak & friends",
    )
    expect(latest.sharePreview.imageUrl).toContain("/media/1")
  })

  it("normalizes the server shareLink returned by the mutation", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: "/share/abc123" }),
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(latest.shareUrl).toContain("/share/abc123")
    expect(latest.shareUrl).toContain("ver=")
  })

  it("still opens the modal with the canonical URL when sharePost rejects", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.reject(new Error("network down")),
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(latest.shareUrl).toContain("/vi/cat-speak/news/hello-world")
    expect(latest.isShareModalOpen).toBe(true)
    expect(latest.sharePreview.title).toBe("Hello world")
  })

  it("accepts a bare postId and uses the active language prefix", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })

    await act(async () => {
      await latest.handleShare(null, 202)
    })

    expect(mocks.sharePost).toHaveBeenCalledWith(202)
    expect(latest.shareUrl).toContain("/en/cat-speak/news/202")
    expect(latest.sharePreview).toMatchObject({
      title: "CatSpeak",
      imageUrl: "/og/thumbnail-en.jpg",
    })
  })

  it("maps the backend language enum id to a URL prefix", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })

    await act(async () => {
      await latest.handleShare(null, { ...basePost, languageCommunity: 3 })
    })

    expect(latest.shareUrl).toContain("/ja/cat-speak/news/hello-world")
  })

  it("uses navigator.share when available instead of opening the modal", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })
    const shareSpy = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "share", {
      configurable: true,
      writable: true,
      value: shareSpy,
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(shareSpy).toHaveBeenCalledTimes(1)
    expect(shareSpy.mock.calls[0][0]).toMatchObject({
      title: "Hello world",
      url: expect.stringContaining("/vi/cat-speak/news/hello-world"),
    })
    expect(latest.isShareModalOpen).toBe(false)
  })

  it("ignores a dismissed native share sheet", async () => {
    mocks.sharePost.mockReturnValue({
      unwrap: () => Promise.resolve({ shareLink: null }),
    })
    const abort = new Error("dismissed")
    abort.name = "AbortError"
    Object.defineProperty(navigator, "share", {
      configurable: true,
      writable: true,
      value: vi.fn().mockRejectedValue(abort),
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(latest.isShareModalOpen).toBe(false)
  })

  it("skips share tracking mutation for unauthenticated guests and opens modal directly", async () => {
    const guestContainer = document.createElement("div")
    document.body.appendChild(guestContainer)
    const guestRoot = createRoot(guestContainer)
    const mockStore = {
      getState: () => ({ auth: { token: null } }),
      subscribe: () => () => {},
      dispatch: () => {},
    }

    act(() => {
      guestRoot.render(
        React.createElement(
          ReactReduxContext.Provider,
          { value: { store: mockStore } },
          React.createElement(MemoryRouter, null, React.createElement(Probe)),
        ),
      )
    })

    await act(async () => {
      await latest.handleShare(null, basePost)
    })

    expect(mocks.sharePost).not.toHaveBeenCalled()
    expect(latest.isShareModalOpen).toBe(true)
    expect(latest.shareUrl).toContain("/vi/cat-speak/news/hello-world")
    expect(latest.sharePreview).toMatchObject({
      title: "Hello world",
      description: "Xin chào CatSpeak & friends",
    })

    act(() => guestRoot.unmount())
    guestContainer.remove()
  })
})
