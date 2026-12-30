// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import RecordingPlayerModal from "./RecordingPlayerModal"
import { IMAGE_BASE_URL } from "@/shared/utils/imageUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  authCalls: [],
  keepMountedOnClose: false,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      recordings: {
        player: {
          defaultTitle: "Lecture Video",
          loadingVideo: "Loading video...",
          videoNotAvailable: "Video file is not available.",
          videoLoadError: "Unable to play this lecture video.",
          retry: "Retry",
          browserNotSupported: "Browser does not support video.",
          sessionBadge: "Session {{number}}",
          publishedBadge: "Published",
          draftBadge: "Unposted",
        },
      },
    },
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children, title }) =>
    open || mocks.keepMountedOnClose ? (
      <div role="dialog" aria-label={title} hidden={!open}>
        {children}
      </div>
    ) : null,
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetRecordingStreamUrlQuery: () => ({
    data: null,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => {
    mocks.authCalls.push(url)
    return {
      source: url,
      url,
      isLoading: false,
      error: null,
    }
  },
}))

let root = null

const mount = (recording) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <RecordingPlayerModal open onClose={vi.fn()} recording={recording} />,
    )
  })
  return container
}

beforeEach(() => {
  mocks.authCalls = []
  mocks.keepMountedOnClose = false
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("P3 Media URLs: RecordingPlayerModal", () => {
  it("normalizes relative storage keys via IMAGE_BASE_URL before rendering <video>", () => {
    const container = mount({
      id: 1,
      title: "Lesson 1",
      videoUrl: "recordings/sample-lesson.mp4",
      isPublished: true,
    })

    const video = container.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("src")).toBe(
      `${IMAGE_BASE_URL}/recordings/sample-lesson.mp4`,
    )
    expect(mocks.authCalls.at(-1)).toBe(
      `${IMAGE_BASE_URL}/recordings/sample-lesson.mp4`,
    )
  })

  it("blocks dangerous URLs and renders unavailable fallback without <video>", () => {
    for (const badUrl of [
      "javascript:alert(1)",
      "//evil.com/video.mp4",
      "/\\evil.com/video.mp4",
      "recordings/bad\t.mp4",
    ]) {
      const container = mount({
        id: 2,
        title: "Bad",
        videoUrl: badUrl,
        isPublished: false,
      })
      expect(container.querySelector("video")).toBeNull()
      expect(container.textContent).toContain("Video file is not available.")
      act(() => root.unmount())
      root = null
      document.body.innerHTML = ""
    }
  })

  it("renders localized error fallback with Retry when <video> fires error", () => {
    const container = mount({
      id: 3,
      title: "Broken local stream",
      videoUrl: "http://127.0.0.1:5199/intro.webm",
      isPublished: true,
    })

    const video = container.querySelector("video")
    expect(video).toBeTruthy()

    act(() => {
      video.dispatchEvent(new Event("error"))
    })

    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Unable to play this lecture video.")

    const retryBtn = Array.from(alert.querySelectorAll("button")).find(
      (b) => b.textContent.trim() === "Retry",
    )
    expect(retryBtn).toBeTruthy()

    act(() => {
      retryBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(container.querySelector("video")).toBeTruthy()
  })

  it("resets playback error state when closed and reopened with the same videoUrl without clicking Retry", () => {
    mocks.keepMountedOnClose = true
    const recording = {
      id: 4,
      title: "Reopenable stream",
      videoUrl: "http://127.0.0.1:5199/reopen.webm",
      isPublished: true,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <RecordingPlayerModal open={true} onClose={vi.fn()} recording={recording} />,
      )
    })

    const firstVideo = container.querySelector("video")
    expect(firstVideo).toBeTruthy()

    act(() => {
      firstVideo.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector("video")).toBeNull()
    expect(container.querySelector('[role="alert"]')).toBeTruthy()

    act(() => {
      root.render(
        <RecordingPlayerModal open={false} onClose={vi.fn()} recording={recording} />,
      )
    })

    act(() => {
      root.render(
        <RecordingPlayerModal open={true} onClose={vi.fn()} recording={recording} />,
      )
    })

    expect(container.querySelector('[role="alert"]')).toBeNull()
    const reopenedVideo = container.querySelector("video")
    expect(reopenedVideo).toBeTruthy()
    expect(reopenedVideo.getAttribute("src")).toBe("http://127.0.0.1:5199/reopen.webm")
  })

  it("resolves streamUrl and fileUrl fallbacks and renders stream-only <video controlsList=nodownload>", () => {
    const c1 = mount({
      id: 5,
      title: "Unposted streamUrl",
      streamUrl: "http://127.0.0.1:5199/stream.mp4",
      isPublished: false,
    })
    const v1 = c1.querySelector("video")
    expect(v1).toBeTruthy()
    expect(v1.getAttribute("src")).toBe("http://127.0.0.1:5199/stream.mp4")
    expect(v1.getAttribute("controlsList")).toBe("nodownload")
    expect(c1.textContent).toContain("Unposted")
    expect(c1.textContent).not.toContain("Lecture Hall")

    act(() => root.unmount())
    root = null
    document.body.innerHTML = ""

    const c2 = mount({
      id: 6,
      title: "Fallback fileUrl",
      fileUrl: "recordings/fallback.mp4",
      isPublished: true,
    })
    const v2 = c2.querySelector("video")
    expect(v2).toBeTruthy()
    expect(v2.getAttribute("src")).toBe(
      `${IMAGE_BASE_URL}/recordings/fallback.mp4`,
    )
    expect(v2.getAttribute("controlsList")).toBe("nodownload")
    expect(c2.textContent).toContain("Published")
  })
})
