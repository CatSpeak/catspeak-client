// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CreateReelProvider, useCreateReelContext } from "./CreateReelContext"

const startTaskMock = vi.fn(() => "task-123")
const toastErrorMock = vi.fn()
const checkEligibilityUnwrapMock = vi.fn(() => Promise.resolve({ ok: true }))
const captureValidatedCoverFrameMock = vi.fn()
const extractFilmstripFramesMock = vi.fn(() => Promise.resolve([]))
const trimVideoFileMock = vi.fn()

vi.mock("react-hot-toast", () => ({
  default: {
    error: (...args) => toastErrorMock(...args),
    success: vi.fn(),
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      catSpeak: {
        reels: {
          titleRequiredError: "Vui lòng nhập tiêu đề.",
          createModal: {
            coverBlackFrameError: "Black frame rejected",
            coverRequiredError: "Cover required",
          },
        },
      },
    },
  }),
}))

vi.mock("@/store", () => ({
  store: {
    dispatch: vi.fn(),
  },
}))

vi.mock("@/store/api/reelsApi", () => ({
  reelsApi: { util: { invalidateTags: vi.fn() } },
  useCreateReelMutation: () => [vi.fn(), { isSuccess: false, error: null }],
  useSearchReelHashtagsQuery: () => ({ data: [], isFetching: false }),
  useSearchReelMentionsQuery: () => ({ data: [], isFetching: false }),
  useLazyCheckUploadEligibilityQuery: () => [
    () => ({ unwrap: checkEligibilityUnwrapMock }),
  ],
}))

vi.mock("@/shared/hooks/useGlobalTask.jsx", () => ({
  useGlobalTask: () => ({
    tasks: [],
    startTask: startTaskMock,
  }),
}))

vi.mock("../utils/videoProcessing", async () => {
  const actual = await vi.importActual("../utils/videoProcessing")
  return {
    ...actual,
    captureValidatedCoverFrame: (...args) => captureValidatedCoverFrameMock(...args),
    extractFilmstripFrames: (...args) => extractFilmstripFramesMock(...args),
    trimVideoFile: (...args) => trimVideoFileMock(...args),
  }
})

const ctxHolder = { current: null }
function ContextProbe({ onContext }) {
  const ctx = useCreateReelContext()
  React.useEffect(() => {
    onContext(ctx)
  }, [ctx, onContext])
  return null
}

function mountProvider(onClose = vi.fn()) {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const handleContext = (ctx) => {
    ctxHolder.current = ctx
  }

  act(() => {
    root.render(
      <CreateReelProvider open={true} onClose={onClose} challenge={null}>
        <ContextProbe onContext={handleContext} />
      </CreateReelProvider>,
    )
  })

  return {
    onClose,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

describe("CreateReelContext synchronization, trimming, and race condition protection", () => {
  beforeEach(() => {
    ctxHolder.current = null
    startTaskMock.mockClear()
    toastErrorMock.mockClear()
    checkEligibilityUnwrapMock.mockClear()
    captureValidatedCoverFrameMock.mockReset()
    extractFilmstripFramesMock.mockClear()
    trimVideoFileMock.mockReset()
  })

  it("waits for slow cover extraction when user clicks Post immediately after selecting video", async () => {
    let resolveSlowCover
    captureValidatedCoverFrameMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSlowCover = resolve
        }),
    )

    const { unmount } = mountProvider()
    const videoFile = new File([new Uint8Array(1024)], "immediate.mp4", {
      type: "video/mp4",
    })

    act(() => {
      ctxHolder.current.handleVideoSelect(videoFile)
      ctxHolder.current.setTitle("Immediate Submit Reel")
    })

    // Click Post IMMEDIATELY while cover extraction is still pending
    let submitResolved = false
    let submitPromise
    act(() => {
      submitPromise = ctxHolder.current.handleSubmit().then(() => {
        submitResolved = true
      })
    })

    expect(startTaskMock).not.toHaveBeenCalled()
    expect(submitResolved).toBe(false)

    // Now resolve the slow cover capture
    const validCoverFile = new File([new Uint8Array([1, 2, 3])], "cover.jpg", {
      type: "image/jpeg",
    })
    await act(async () => {
      resolveSlowCover({
        file: validCoverFile,
        capturedTime: 0.5,
        width: 608,
        height: 1080,
        videoWidth: 1080,
        videoHeight: 1920,
        duration: 8.0,
      })
      await submitPromise
    })

    expect(startTaskMock).toHaveBeenCalledTimes(1)
    const uploadedFormData = startTaskMock.mock.calls[0][0].data
    expect(uploadedFormData.get("VideoFile")).toBe(videoFile)
    expect(uploadedFormData.get("CoverFile")).toBe(validCoverFile)

    unmount()
  })

  it("discards stale cover and metadata when user switches videos rapidly before posting", async () => {
    const pendingResolvers = []
    captureValidatedCoverFrameMock.mockImplementation(
      ({ signal }) =>
        new Promise((resolve, reject) => {
          pendingResolvers.push({ resolve, reject, signal })
        }),
    )

    const revokeSpy = vi.spyOn(URL, "revokeObjectURL")
    const { unmount } = mountProvider()

    const videoA = new File([new Uint8Array(512)], "videoA.mp4", { type: "video/mp4" })
    const videoB = new File([new Uint8Array(512)], "videoB.mp4", { type: "video/mp4" })

    act(() => {
      ctxHolder.current.handleVideoSelect(videoA)
    })
    const urlA = ctxHolder.current.videoPreviewUrl

    act(() => {
      ctxHolder.current.handleVideoSelect(videoB)
      ctxHolder.current.setTitle("Final Video B")
    })
    const urlB = ctxHolder.current.videoPreviewUrl

    // Video A's signal was aborted and its object URL was revoked
    expect(pendingResolvers[0].signal.aborted).toBe(true)
    expect(revokeSpy).toHaveBeenCalledWith(urlA)

    const coverA = new File([new Uint8Array([9])], "stale-cover-A.jpg", {
      type: "image/jpeg",
    })
    const coverB = new File([new Uint8Array([7, 8])], "fresh-cover-B.jpg", {
      type: "image/jpeg",
    })

    await act(async () => {
      // Even if Video A resolves late, it must be ignored
      pendingResolvers[0].resolve({
        file: coverA,
        capturedTime: 0.1,
        width: 640,
        height: 360,
        videoWidth: 640,
        videoHeight: 360,
        duration: 4.0,
      })
      pendingResolvers[1].resolve({
        file: coverB,
        capturedTime: 0.5,
        width: 1080,
        height: 1080,
        videoWidth: 1080,
        videoHeight: 1080,
        duration: 12.0,
      })
    })

    // Crucial regression test: updating coverPreviewUrl MUST NOT revoke active videoPreviewUrl!
    expect(revokeSpy).not.toHaveBeenCalledWith(urlB)
    expect(ctxHolder.current.coverFile).toBe(coverB)
    expect(ctxHolder.current.videoDuration).toBe(12.0)

    await act(async () => {
      await ctxHolder.current.handleSubmit()
    })

    expect(startTaskMock).toHaveBeenCalledTimes(1)
    const formData = startTaskMock.mock.calls[0][0].data
    expect(formData.get("VideoFile")).toBe(videoB)
    expect(formData.get("CoverFile")).toBe(coverB)

    revokeSpy.mockRestore()
    unmount()
  })

  it("applies continuous trim adjustments and uploads the actually trimmed video file", async () => {
    const cover1 = new File([new Uint8Array([1, 2])], "cover-initial.jpg", {
      type: "image/jpeg",
    })
    const coverTrimmed = new File([new Uint8Array([3, 4])], "cover-trimmed.jpg", {
      type: "image/jpeg",
    })
    const trimmedOutput = new File(
      [new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])],
      "source-trimmed.mp4",
      { type: "video/mp4" },
    )

    captureValidatedCoverFrameMock
      .mockResolvedValueOnce({
        file: cover1,
        capturedTime: 0.5,
        width: 1080,
        height: 608,
        videoWidth: 1920,
        videoHeight: 1080,
        duration: 20.0,
      })
      .mockResolvedValueOnce({
        file: coverTrimmed,
        capturedTime: 4.0,
        width: 1080,
        height: 608,
        videoWidth: 1920,
        videoHeight: 1080,
        duration: 20.0,
      })

    trimVideoFileMock.mockResolvedValueOnce(trimmedOutput)

    const { unmount } = mountProvider()
    const rawVideo = new File([new Uint8Array(2048)], "source.mp4", {
      type: "video/mp4",
    })

    await act(async () => {
      ctxHolder.current.handleVideoSelect(rawVideo)
    })

    // User drags trim handles multiple times continuously
    act(() => {
      ctxHolder.current.handleTrimStartChange(1.5)
      ctxHolder.current.handleTrimEndChange(14.0)
      ctxHolder.current.handleTrimStartChange(4.0)
      ctxHolder.current.handleTrimEndChange(9.5)
      ctxHolder.current.setTitle("Trimmed 16:9 Reel")
    })

    await act(async () => {
      ctxHolder.current.handleTrimCommit()
    })

    expect(ctxHolder.current.trimStart).toBe(4.0)
    expect(ctxHolder.current.trimEnd).toBe(9.5)
    expect(ctxHolder.current.isTrimmed).toBe(true)

    await act(async () => {
      await ctxHolder.current.handleSubmit()
    })

    expect(trimVideoFileMock).toHaveBeenCalledTimes(1)
    expect(trimVideoFileMock.mock.calls[0][1]).toMatchObject({
      startTime: 4.0,
      endTime: 9.5,
      totalDuration: 20.0,
    })

    expect(startTaskMock).toHaveBeenCalledTimes(1)
    const formData = startTaskMock.mock.calls[0][0].data
    expect(formData.get("VideoFile")).toBe(trimmedOutput)
    expect(formData.get("CoverFile")).toBe(coverTrimmed)

    unmount()
  })

  it("blocks upload when all video frames are black instead of uploading a black or empty cover", async () => {
    const blackErr = new Error("Selected video frame is completely black.")
    blackErr.code = "BLACK_FRAME"
    captureValidatedCoverFrameMock.mockRejectedValue(blackErr)

    const { unmount } = mountProvider()
    const blackVideo = new File([new Uint8Array(512)], "all-black.mp4", {
      type: "video/mp4",
    })

    await act(async () => {
      ctxHolder.current.handleVideoSelect(blackVideo)
      ctxHolder.current.setTitle("Black Video")
    })

    await act(async () => {
      await ctxHolder.current.handleSubmit()
    })

    expect(startTaskMock).not.toHaveBeenCalled()
    expect(ctxHolder.current.coverFile).toBeNull()
    expect(ctxHolder.current.generalError).toBe("Black frame rejected")

    unmount()
  })

  it("shows a toast error notification alongside field error when submitting without a title", async () => {
    const cover = new File([new Uint8Array([1, 2])], "cover.jpg", {
      type: "image/jpeg",
    })
    captureValidatedCoverFrameMock.mockResolvedValue({
      file: cover,
      capturedTime: 0.5,
      width: 640,
      height: 360,
      videoWidth: 640,
      videoHeight: 360,
      duration: 5.0,
    })

    const { unmount } = mountProvider()
    const video = new File([new Uint8Array(512)], "video.mp4", {
      type: "video/mp4",
    })

    await act(async () => {
      ctxHolder.current.handleVideoSelect(video)
    })

    await act(async () => {
      await ctxHolder.current.handleSubmit()
    })

    expect(startTaskMock).not.toHaveBeenCalled()
    expect(toastErrorMock).toHaveBeenCalledWith("Vui lòng nhập tiêu đề.")
    expect(ctxHolder.current.validationErrors.title).toBe("Vui lòng nhập tiêu đề.")

    unmount()
  })

  it("preserves uploaded custom cover image when toggling back and forth between Extract Frame and Custom Image tabs", async () => {
    const frameCover = new File([new Uint8Array([1, 2, 3])], "frame-cover.jpg", {
      type: "image/jpeg",
    })
    captureValidatedCoverFrameMock.mockResolvedValue({
      file: frameCover,
      capturedTime: 0.5,
      width: 640,
      height: 360,
      videoWidth: 640,
      videoHeight: 360,
      duration: 6.0,
    })

    const revokeSpy = vi.spyOn(URL, "revokeObjectURL")
    const { unmount } = mountProvider()
    const video = new File([new Uint8Array(512)], "video.mp4", {
      type: "video/mp4",
    })
    const customCover = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "my-custom-cover.png",
      { type: "image/png" },
    )

    await act(async () => {
      ctxHolder.current.handleVideoSelect(video)
      ctxHolder.current.setTitle("Custom Cover Persistence")
    })

    const initialFrameUrl = ctxHolder.current.coverPreviewUrl
    expect(ctxHolder.current.coverFile).toBe(frameCover)

    // Switch to "custom" tab and upload a custom cover image
    act(() => {
      ctxHolder.current.handleCoverTypeChange("custom")
    })
    expect(ctxHolder.current.coverType).toBe("custom")
    expect(ctxHolder.current.coverFile).toBeNull()
    expect(ctxHolder.current.coverPreviewUrl).toBe("")

    act(() => {
      ctxHolder.current.handleCoverSelect(customCover)
    })
    const uploadedCustomUrl = ctxHolder.current.coverPreviewUrl
    expect(ctxHolder.current.coverFile).toBe(customCover)
    expect(uploadedCustomUrl).toBeTruthy()

    // Toggle back and forth: Custom -> Frame -> Custom -> Frame -> Custom
    act(() => {
      ctxHolder.current.handleCoverTypeChange("frame")
    })
    expect(ctxHolder.current.coverType).toBe("frame")
    expect(ctxHolder.current.coverFile).toBe(frameCover)
    expect(ctxHolder.current.coverPreviewUrl).toBe(initialFrameUrl)
    // Custom cover URL must NOT have been revoked!
    expect(revokeSpy).not.toHaveBeenCalledWith(uploadedCustomUrl)

    act(() => {
      ctxHolder.current.handleCoverTypeChange("custom")
    })
    expect(ctxHolder.current.coverType).toBe("custom")
    expect(ctxHolder.current.coverFile).toBe(customCover)
    expect(ctxHolder.current.coverPreviewUrl).toBe(uploadedCustomUrl)

    act(() => {
      ctxHolder.current.handleCoverTypeChange("frame")
    })
    act(() => {
      ctxHolder.current.handleCoverTypeChange("custom")
    })
    expect(ctxHolder.current.coverFile).toBe(customCover)
    expect(ctxHolder.current.coverPreviewUrl).toBe(uploadedCustomUrl)

    // Posting while on "custom" tab uploads the preserved custom cover
    await act(async () => {
      await ctxHolder.current.handleSubmit()
    })
    expect(startTaskMock).toHaveBeenCalledTimes(1)
    const formData = startTaskMock.mock.calls[0][0].data
    expect(formData.get("CoverFile")).toBe(customCover)

    revokeSpy.mockRestore()
    unmount()
  })

  it("clears only the custom cover and stays on Custom Image tab when Remove Image is clicked", async () => {
    const frameCover = new File([new Uint8Array([1, 2])], "frame-cover.jpg", {
      type: "image/jpeg",
    })
    captureValidatedCoverFrameMock.mockResolvedValue({
      file: frameCover,
      capturedTime: 0.5,
      width: 640,
      height: 360,
      videoWidth: 640,
      videoHeight: 360,
      duration: 6.0,
    })

    const revokeSpy = vi.spyOn(URL, "revokeObjectURL")
    const { unmount } = mountProvider()
    const video = new File([new Uint8Array(512)], "video.mp4", {
      type: "video/mp4",
    })
    const customCover = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "removable-cover.png",
      { type: "image/png" },
    )

    await act(async () => {
      ctxHolder.current.handleVideoSelect(video)
    })

    act(() => {
      ctxHolder.current.handleCoverSelect(customCover)
    })
    const customUrl = ctxHolder.current.coverPreviewUrl
    expect(ctxHolder.current.coverType).toBe("custom")
    expect(ctxHolder.current.coverFile).toBe(customCover)

    // Explicitly click Remove Image
    act(() => {
      ctxHolder.current.handleRemoveCustomCover()
    })
    expect(ctxHolder.current.coverType).toBe("custom")
    expect(ctxHolder.current.coverFile).toBeNull()
    expect(ctxHolder.current.coverPreviewUrl).toBe("")
    expect(revokeSpy).toHaveBeenCalledWith(customUrl)

    // Switching back to "frame" still has the extracted frame intact
    act(() => {
      ctxHolder.current.handleCoverTypeChange("frame")
    })
    expect(ctxHolder.current.coverFile).toBe(frameCover)

    revokeSpy.mockRestore()
    unmount()
  })
})
