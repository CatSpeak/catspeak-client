// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  streamResult: {
    data: null,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: null,
  },
  streamQueryCalls: [],
  refetch: vi.fn(),
  downloadTrigger: vi.fn(),
  anchorClicks: [],
  t: {
    recordings: {
      list: {
        untitledRecording: "Untitled recording {{date}}",
        sharedBadge: "Shared",
        shareExpiredBadge: "Share expired",
        fileUnavailable: "File unavailable",
      },
      actions: {
        play: "Play recording",
        playUnavailable: "File not available",
        download: "Download recording",
        downloadUnavailable: "File not available",
        downloadPreparing: "Preparing download…",
        downloadFailed: "Failed to download recording.",
        share: "Share recording",
        shareUnavailable: "Sharing not available",
        delete: "Delete recording",
      },
      player: {
        title: "Recording",
        loadingVideo: "Loading video...",
        videoNotAvailable: "Video file is not available.",
        videoLoadError: "Unable to play this recording.",
        retry: "Retry",
        browserNotSupported: "Browser does not support video.",
        meetingIdFallback: "Recording #{{id}}",
        urlExpiresInMinutes: "URL expires in {{minutes}} min",
        download: "Download",
      },
    },
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: mocks.t }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateTime: (value) => (value ? "2026-01-02 10:00" : ""),
  }),
}))

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => ({
    url: url || null,
    isLoading: false,
    error: null,
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div role="dialog">{children}</div> : null,
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetRecordingStreamUrlQuery: (recordingId, options) => {
    mocks.streamQueryCalls.push({ recordingId, options })
    return mocks.streamResult
  },
  useLazyGetRecordingDownloadUrlQuery: () => [mocks.downloadTrigger],
}))

import { IMAGE_BASE_URL } from "@/shared/utils/imageUtils"
import { useRecordingStreamUrl } from "./hooks/useRecordingStreamUrl"
import { triggerNativePresignedDownload } from "./utils/nativeDownload"
import RecordingCard from "./components/RecordingCard"
import RecordingPlayer from "./components/RecordingPlayer"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const originalCreateObjectURLDescriptor = Object.getOwnPropertyDescriptor(
  URL,
  "createObjectURL",
)

let root = null
let container = null
let capturedHookResult = null
let clickSpy = null
let fetchSpy = null
let createObjectURLSpy = null

const cleanup = () => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
  capturedHookResult = null
}

const mount = (element) => {
  cleanup()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return container
}

function HookHarness({ rawUrl, options, onCapture }) {
  const result = useRecordingStreamUrl(rawUrl, options)
  React.useEffect(() => {
    onCapture(result)
  })
  return null
}

const renderHook = (rawUrl, options) => {
  cleanup()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <HookHarness
        rawUrl={rawUrl}
        options={options}
        onCapture={(res) => {
          capturedHookResult = res
        }}
      />,
    )
  })
  return capturedHookResult
}

const clickAsync = async (element) => {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    )
    await Promise.resolve()
    await Promise.resolve()
  })
}

const makeRecording = (overrides = {}) => ({
  recordingId: 77,
  meetingId: "meet-77",
  title: "Lecture 01",
  status: "completed",
  fileUrl: "recordings/lecture-01.mp4",
  fileSizeBytes: 1048576,
  durationSeconds: 125,
  createdAt: "2026-01-02T03:04:05.000Z",
  isPublic: false,
  isShareActive: false,
  shareExpiresAt: null,
  ...overrides,
})

const setStreamSuccess = (
  expiresAtMs = Date.now() + 5 * 60 * 1000,
  url = "https://stream.example.com/recordings/55.mp4?sig=stream",
) => {
  mocks.streamResult = {
    data: { url, expiresAt: new Date(expiresAtMs).toISOString() },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: mocks.refetch,
  }
}

beforeEach(() => {
  mocks.streamQueryCalls.length = 0
  mocks.anchorClicks.length = 0
  mocks.refetch.mockReset()
  mocks.downloadTrigger.mockReset()
  mocks.streamResult = {
    data: null,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: mocks.refetch,
  }

  clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function captureAnchorClick() {
      mocks.anchorClicks.push({
        href: this.getAttribute("href"),
        download: this.getAttribute("download"),
        rel: this.getAttribute("rel"),
      })
    })
  fetchSpy = vi.fn(() =>
    Promise.reject(new Error("fetch must not be called for downloads")),
  )
  vi.stubGlobal("fetch", fetchSpy)
  createObjectURLSpy = vi.fn(() => {
    throw new Error("URL.createObjectURL must not be called for downloads")
  })
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURLSpy,
  })
})

afterEach(() => {
  cleanup()
  clickSpy?.mockRestore()
  clickSpy = null
  vi.unstubAllGlobals()
  if (originalCreateObjectURLDescriptor) {
    Object.defineProperty(
      URL,
      "createObjectURL",
      originalCreateObjectURLDescriptor,
    )
  } else {
    delete URL.createObjectURL
  }
  vi.useRealTimers()
  document.body.innerHTML = ""
})

describe("useRecordingStreamUrl & nativeDownload", () => {
  it("returns url, expiresAt, and retry for livekit /stream paths", () => {
    const expiresAt = "2026-12-20T12:00:00.000Z"
    mocks.streamResult = {
      data: {
        url: "https://media.example.com/recordings/42.mp4?sig=abc",
        expiresAt,
      },
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: mocks.refetch,
    }

    const result = renderHook("/api/livekit/recordings/42/stream")

    expect(result.url).toBe(
      "https://media.example.com/recordings/42.mp4?sig=abc",
    )
    expect(result.expiresAt).toBe(expiresAt)
    expect(result.isLoading).toBe(false)
    expect(result.error).toBeNull()
    expect(typeof result.retry).toBe("function")
    expect(mocks.streamQueryCalls.at(-1)).toMatchObject({
      recordingId: "42",
      options: expect.objectContaining({ skip: false }),
    })

    act(() => {
      result.retry()
    })
    expect(mocks.refetch).toHaveBeenCalledTimes(1)
  })

  it("preserves the backwards-compatible result shape for legacy and disabled URLs", () => {
    const legacy = renderHook("recordings/legacy.mp4")
    expect(legacy.url).toBe(`${IMAGE_BASE_URL}/recordings/legacy.mp4`)
    expect(legacy.expiresAt).toBeNull()
    expect(legacy.isLoading).toBe(false)
    expect(legacy.error).toBeNull()
    expect(typeof legacy.retry).toBe("function")
    expect(mocks.streamQueryCalls.at(-1).options.skip).toBe(true)

    const disabled = renderHook("/api/livekit/recordings/42/stream", {
      enabled: false,
    })
    expect(disabled.url).toBeNull()
    expect(disabled.expiresAt).toBeNull()
    expect(disabled.isLoading).toBe(false)
    expect(disabled.error).toBeNull()
    expect(typeof disabled.retry).toBe("function")
    expect(mocks.streamQueryCalls.at(-1).options.skip).toBe(true)
  })

  it("triggers a native <a> download for valid http(s) URLs without fetch or Blob", () => {
    const ok = triggerNativePresignedDownload(
      "https://storage.example.com/recordings/42.mp4?X-Amz-Signature=abc",
      "  lesson-42.mp4  ",
    )

    expect(ok).toBe(true)
    expect(mocks.anchorClicks).toEqual([
      {
        href: "https://storage.example.com/recordings/42.mp4?X-Amz-Signature=abc",
        download: "lesson-42.mp4",
        rel: "noopener noreferrer",
      },
    ])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(createObjectURLSpy).not.toHaveBeenCalled()
    expect(document.querySelectorAll("a")).toHaveLength(0)
  })

  it("rejects dangerous or non-http(s) URLs without touching fetch, Blob, or the DOM", () => {
    const unsafeUrls = [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "\\\\evil.example.com/file.mp4",
      "\\evil.example.com/file.mp4",
      "//evil.example.com/file.mp4",
      "https://storage.example.com/file\t.mp4",
      "https://storage.example.com/file\n.mp4",
      "https://storage.example.com/file\u0000.mp4",
      "",
      "   ",
    ]

    for (const badUrl of unsafeUrls) {
      expect(triggerNativePresignedDownload(badUrl, "x.mp4")).toBe(false)
    }

    expect(mocks.anchorClicks).toHaveLength(0)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(createObjectURLSpy).not.toHaveBeenCalled()
    expect(document.querySelectorAll("a")).toHaveLength(0)
  })
})

describe("RecordingCard", () => {
  it("displays the trimmed title when set and a readable fallback when blank", () => {
    let c = mount(
      <RecordingCard
        recording={makeRecording({ title: "  Lesson One  " })}
        t={mocks.t}
      />,
    )
    expect(c.textContent).toContain("Lesson One")
    expect(c.querySelector('[title="Lesson One"]')?.textContent).toBe(
      "Lesson One",
    )

    c = mount(
      <RecordingCard
        recording={makeRecording({ title: "   " })}
        t={mocks.t}
      />,
    )
    expect(c.textContent).toContain("Untitled recording 2026-01-02 10:00")
    expect(c.querySelector('[title="meet-77"]')?.textContent).toBe(
      "Untitled recording 2026-01-02 10:00",
    )
  })

  it("shows the active-share badge and the expired-share badge appropriately", () => {
    let c = mount(
      <RecordingCard
        recording={makeRecording({
          isPublic: true,
          isShareActive: true,
        })}
        t={mocks.t}
      />,
    )
    expect(c.textContent).toContain("Shared")
    expect(c.textContent).not.toContain("Share expired")

    c = mount(
      <RecordingCard
        recording={makeRecording({
          isPublic: true,
          isShareActive: false,
          shareExpiresAt: new Date(Date.now() - 60_000).toISOString(),
        })}
        t={mocks.t}
      />,
    )
    expect(c.textContent).toContain("Share expired")
    expect(c.textContent).not.toContain("Shared")

    c = mount(
      <RecordingCard
        recording={makeRecording({
          isPublic: true,
          isShareActive: false,
          shareExpiresAt: new Date(Date.now() + 60_000).toISOString(),
        })}
        t={mocks.t}
      />,
    )
    expect(c.textContent).not.toContain("Shared")
    expect(c.textContent).not.toContain("Share expired")
  })

  it("downloads via the download-url query and native anchor without fetch/Blob", async () => {
    mocks.downloadTrigger.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          url: "https://cdn.example.com/recordings/77.mp4?X-Amz-Signature=sig",
          fileName: "lesson-77.mp4",
        }),
    })
    const recording = makeRecording()
    const c = mount(<RecordingCard recording={recording} t={mocks.t} />)

    const downloadBtn = c.querySelector('button[aria-label="Download recording"]')
    expect(downloadBtn).toBeTruthy()
    expect(downloadBtn.disabled).toBe(false)

    await clickAsync(downloadBtn)

    expect(mocks.downloadTrigger).toHaveBeenCalledTimes(1)
    expect(mocks.downloadTrigger).toHaveBeenCalledWith(77)
    expect(mocks.anchorClicks).toEqual([
      {
        href: "https://cdn.example.com/recordings/77.mp4?X-Amz-Signature=sig",
        download: "lesson-77.mp4",
        rel: "noopener noreferrer",
      },
    ])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(createObjectURLSpy).not.toHaveBeenCalled()
  })

  it("disables Play, Download, and Share when the file is unavailable", async () => {
    const onPlay = vi.fn()
    const onShare = vi.fn()
    const c = mount(
      <RecordingCard
        recording={makeRecording({ fileUrl: null, fileSizeBytes: 0 })}
        onPlay={onPlay}
        onShare={onShare}
        t={mocks.t}
      />,
    )

    const unavailableButtons = c.querySelectorAll(
      'button[aria-label="File not available"]',
    )
    expect(unavailableButtons).toHaveLength(2)
    unavailableButtons.forEach((btn) => expect(btn.disabled).toBe(true))

    const shareBtn = c.querySelector(
      'button[aria-label="Sharing not available"]',
    )
    expect(shareBtn).toBeTruthy()
    expect(shareBtn.disabled).toBe(true)

    const deleteBtn = c.querySelector('button[aria-label="Delete recording"]')
    expect(deleteBtn).toBeTruthy()
    expect(deleteBtn.disabled).toBe(false)

    await clickAsync(shareBtn)
    expect(onShare).not.toHaveBeenCalled()
    expect(onPlay).not.toHaveBeenCalled()
  })

  it("calls onShare(recording) when Share is clicked", async () => {
    const recording = makeRecording()
    const onShare = vi.fn()
    const c = mount(
      <RecordingCard
        recording={recording}
        onShare={onShare}
        t={mocks.t}
      />,
    )

    const shareBtn = c.querySelector('button[aria-label="Share recording"]')
    expect(shareBtn).toBeTruthy()
    expect(shareBtn.disabled).toBe(false)

    await clickAsync(shareBtn)

    expect(onShare).toHaveBeenCalledTimes(1)
    expect(onShare).toHaveBeenCalledWith(recording)
  })
})

describe("RecordingPlayer", () => {
  const playerRecording = (overrides = {}) =>
    makeRecording({
      recordingId: 55,
      meetingId: "meet-55",
      fileUrl: "/api/livekit/recordings/55/stream",
      ...overrides,
    })

  it("renders <video preload=metadata> and dynamic expiry text from expiresAt", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-12-20T10:00:00.000Z"))
    setStreamSuccess(new Date("2026-12-20T10:05:00.000Z").getTime())

    const c = mount(
      <RecordingPlayer
        open
        onClose={vi.fn()}
        recording={playerRecording()}
        t={mocks.t}
      />,
    )

    const video = c.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("preload")).toBe("metadata")
    expect(video.getAttribute("src")).toBe(
      "https://stream.example.com/recordings/55.mp4?sig=stream",
    )
    expect(video.hasAttribute("controls")).toBe(true)
    expect(c.textContent).toContain("URL expires in 5 min")
  })

  it("auto-refreshes once on the first video error and shows an error state with manual Retry on the second", async () => {
    setStreamSuccess()
    const c = mount(
      <RecordingPlayer
        open
        onClose={vi.fn()}
        recording={playerRecording()}
        t={mocks.t}
      />,
    )

    let video = c.querySelector("video")
    expect(video).toBeTruthy()

    act(() => {
      video.dispatchEvent(new Event("error"))
    })
    expect(mocks.refetch).toHaveBeenCalledTimes(1)
    expect(c.querySelector('[role="alert"]')).toBeNull()
    video = c.querySelector("video")
    expect(video).toBeTruthy()

    act(() => {
      video.dispatchEvent(new Event("error"))
    })
    expect(mocks.refetch).toHaveBeenCalledTimes(1)
    const alert = c.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Unable to play this recording.")
    expect(c.querySelector("video")).toBeNull()

    const retryBtn = Array.from(alert.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Retry",
    )
    expect(retryBtn).toBeTruthy()

    await clickAsync(retryBtn)
    expect(mocks.refetch).toHaveBeenCalledTimes(2)
    expect(c.querySelector('[role="alert"]')).toBeNull()
    expect(c.querySelector("video")).toBeTruthy()
  })

  it("triggers native download-url download from the footer Download button", async () => {
    setStreamSuccess()
    mocks.downloadTrigger.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          url: "https://cdn.example.com/recordings/55.mp4?X-Amz-Signature=dl",
          fileName: "recording-55.mp4",
        }),
    })
    const c = mount(
      <RecordingPlayer
        open
        onClose={vi.fn()}
        recording={playerRecording()}
        t={mocks.t}
      />,
    )

    const downloadBtn = Array.from(c.querySelectorAll("button")).find((btn) =>
      btn.textContent.includes("Download"),
    )
    expect(downloadBtn).toBeTruthy()

    await clickAsync(downloadBtn)

    expect(mocks.downloadTrigger).toHaveBeenCalledTimes(1)
    expect(mocks.downloadTrigger).toHaveBeenCalledWith(55)
    expect(mocks.anchorClicks).toEqual([
      {
        href: "https://cdn.example.com/recordings/55.mp4?X-Amz-Signature=dl",
        download: "recording-55.mp4",
        rel: "noopener noreferrer",
      },
    ])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(createObjectURLSpy).not.toHaveBeenCalled()
  })
})
